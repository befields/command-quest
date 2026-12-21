// The level runner: walk the path, meet an enemy, type against the clock, throw a glowing hit for
// each good token, finish with Enter.
// A miss (wrong command or timeout) stops the clock on a card that says what happened and why, with
// the syntax pattern, and the same enemy tries again. A second miss on the same challenge shows the
// standard answers and restarts the level with other file names and a new enemy order (a sudo shield
// saves the level once instead). Every challenge missed comes back at the end of the level, under new
// names; a comeback has no second try. Level 2 of Worlds 2-5 ends with two review enemies from earlier
// worlds, and the Expert final asks ten goals from all five worlds on Expert timers.
// Power-ups: coffee (+3 s), Tab completion, man page, sudo shield.
import { Shell } from '../shell/shell.ts';
import { judge, tokenHit, exitNote, type Verdict } from '../shell/judge.ts';
import { roughTokens } from '../shell/parse.ts';
import { isValidOption } from '../shell/options.ts';
import { roundSeconds, type Challenge, type Enemy, type Level, type PowerKind, type WorldDef } from './types.ts';
import { WORLDS } from './worlds.ts';
import { variantLevel, variantCount, stateBefore, shownAnswers, rng, type Rng } from './variant.ts';
import { newRun, teachBlocks, type RunLog } from './teach.ts';
import { officialLogo } from '../brand.ts';
import type { World } from '../render/world.ts';
import type { Audio } from '../audio/audio.ts';
import { Terminal } from '../ui/terminal.ts';
import { h, clear, rich } from '../ui/dom.ts';
import type { Settings, Progress } from '../store.ts';
import { worldOpen, addLearned, loadLearned } from '../store.ts';
import { GUIDE, guideFor } from './guide.ts';

const PATTERN_OF = new Map(WORLDS.flatMap((w) => w.levels.flatMap((l) => l.enemies.flatMap((e) => e.rounds.flat().map((c) => [c.id, c.pattern] as const)))));
const patternOf = (id: string) => PATTERN_OF.get(id);

export type Phase = 'idle' | 'intro' | 'walk' | 'spawn' | 'combat' | 'guide' | 'between' | 'kill' | 'missed' | 'dead' | 'done' | 'world' | 'review';
/** One enemy on the path. A comeback, review or final enemy brings its own starting state. */
export interface Encounter { enemy: Enemy; start?: () => Shell; tag?: 'comeback' | 'review' | 'final'; w?: string }
/** A missed challenge waiting to come back: where it is from, so it can be rebuilt under other names. */
interface Pending { src: Level; id: string; w: string }
type Inv = Record<PowerKind, number>;
const EMPTY_INV: Inv = { coffee: 0, tab: 0, man: 0, sudo: 0 };
const POW: Record<PowerKind, { icon: string; label: string; key: string; help: string }> = {
  coffee: { icon: '☕', label: 'Coffee', key: 'Alt+C', help: 'Coffee: +3 seconds on the clock.' },
  tab: { icon: '⇥', label: 'Tab', key: 'Tab', help: 'Tab completion: press Tab to finish the command name.' },
  man: { icon: '📖', label: 'man', key: 'Alt+M', help: 'man page: shows the syntax pattern for this enemy.' },
  sudo: { icon: '🛡', label: 'sudo', key: 'auto', help: 'sudo shield: when you miss the same enemy twice, it saves the level once.' },
};

export interface GameHooks {
  settings: () => Settings;
  progress: () => Progress;
  saveProgress: (p: Progress) => void;
  toTitle: () => void;
  openPause: () => void;
  /** switch the island, music and title to another world */
  setWorld: (i: number) => void;
  fast: boolean;
  /** fixed random seed (tests: #seed=N) */
  seed?: number;
}

export class Game {
  phase: Phase = 'idle';
  worldIdx = 0;
  levelIdx = 0;
  level: Level = WORLDS[0].levels[0];
  shell!: Shell;
  enemyIdx = 0;
  roundIdx = 0;
  chIdx = 0;
  timeLeft = 0;
  timeTotal = 1;
  inv: Inv = { ...EMPTY_INV };
  private carried: Inv = { ...EMPTY_INV };
  misses = 0;
  deaths = 0;
  private levelStart = 0;
  private lastTick = 99;
  private hitTokens = new Set<string>();
  paused = false;
  lastVerdict: Verdict | null = null;
  readonly root: HTMLDivElement;
  readonly term = new Terminal({ timer: true });
  private hud: HTMLDivElement;
  private where = h('div', { class: 'where panel' });
  private invEl = h('div', { class: 'inv' });
  private combat: HTMLDivElement;
  private layer = h('div', {});
  private toastEl: HTMLDivElement | null = null;
  private toastTimer = 0;
  private timers: number[] = [];
  /** the level as written, and the enemies of this attempt (variant, review, comebacks) */
  private base: Level = WORLDS[0].levels[0];
  plan: Encounter[] = [];
  /** attempts at this level since it was reached (0 = as written) */
  attempt = 0;
  /** misses per challenge id in this attempt */
  private tries = new Map<string, number>();
  private pending: Pending[] = [];
  final = false;
  run: RunLog = newRun();
  private random: Rng;

  private world: World;
  private audio: Audio;
  private hooks: GameHooks;

  constructor(world: World, audio: Audio, hooks: GameHooks) {
    this.world = world; this.audio = audio; this.hooks = hooks;
    this.hud = h('div', { class: 'hud' }, this.where, h('div', { class: 'row', style: 'gap:6px;align-items:flex-start;justify-content:flex-end' }, this.invEl,
      h('button', { class: 'pow', 'aria-label': 'Pause (Esc)', title: 'Pause (Esc)', onclick: () => this.hooks.openPause() }, '⏸', h('small', {}, 'Esc'))));
    this.combat = h('div', { class: 'combat' }, this.term.el);
    this.root = h('div', { class: 'game', style: 'position:absolute;inset:0;pointer-events:none' }, this.hud, this.combat, this.layer);
    this.hud.style.pointerEvents = 'none';
    this.term.input.addEventListener('keydown', (e) => this.onKey(e));
    this.term.input.addEventListener('input', (e) => this.onInput(e as InputEvent));
    world.onPickup = (k) => this.pickup(k);
    this.random = rng(hooks.seed ?? ((Date.now() ^ (performance.now() * 1000)) >>> 0));
  }

  /** Easy timers and hints; never in the Expert final. */
  get easy() { return this.hooks.settings().mode === 'easy' && !this.final; }
  get wdef(): WorldDef { return WORLDS[this.worldIdx]; }
  get encounter(): Encounter { return this.plan[this.enemyIdx]; }
  get enemy() { return this.encounter.enemy; }
  get round(): Challenge[] { return this.enemy.rounds[this.roundIdx]; }
  get challenge(): Challenge { return this.round[this.chIdx]; }
  private later(ms: number, f: () => void) { const id = window.setTimeout(f, this.hooks.fast ? Math.min(ms, 160) : ms); this.timers.push(id); }
  private cancelTimers() { for (const t of this.timers) clearTimeout(t); this.timers = []; }

  // ------------------------------------------------------------------ levels
  /** Start level i of world w (the world stays the same when w is left out). A retry gets other names and order. */
  startLevel(i: number, opts: { fresh?: boolean; retry?: boolean; world?: number } = {}) {
    if (opts.world !== undefined && opts.world !== this.worldIdx) { this.worldIdx = opts.world; this.hooks.setWorld(opts.world); }
    this.final = false;
    if (opts.fresh) { this.carried = { ...EMPTY_INV }; this.misses = 0; this.deaths = 0; this.run = newRun(); }
    this.attempt = opts.retry ? this.attempt + 1 : 0;
    this.base = this.wdef.levels[i];
    // a retry never goes back to the names as written: it cycles through the other variants
    const count = variantCount(this.base);
    const level = this.attempt ? variantLevel(this.base, count > 1 ? 1 + ((this.attempt - 1) % (count - 1)) : 0, this.random) : this.base;
    const plan: Encounter[] = level.enemies.map((enemy) => ({ enemy }));
    if (i === 1 && this.worldIdx > 0) plan.push(...this.reviewEncounters(2));
    this.begin(i, level, plan, opts.retry ?? false);
  }

  /** The Expert final: ten goals from all five worlds, two each, on Expert timers. */
  startFinal(opts: { retry?: boolean } = {}) {
    if (!opts.retry) { this.carried = { ...EMPTY_INV }; this.misses = 0; this.deaths = 0; this.run = newRun(); }
    this.final = true;
    this.attempt = opts.retry ? this.attempt + 1 : 0;
    const plan: Encounter[] = [];
    for (const w of WORLDS) plan.push(...this.pick(WORLDS.filter((x) => x === w), 2, 3, 'final'));
    const level: Level = { id: 'final', name: 'The Expert Final', subtitle: 'Ten goals from all five worlds, on Expert timers, with no hints', seconds: 6.5, fs: {}, cwd: '/home/op', enemies: plan.map((e) => e.enemy), pickups: [{ before: 3, kind: 'coffee' }, { before: 6, kind: 'sudo' }] };
    this.base = level;
    this.begin(3, level, plan, opts.retry ?? false);
  }

  /** n random challenges (tier at least minTier) from these worlds, each with its own starting state. */
  private pick(worlds: WorldDef[], n: number, minTier: number, tag: 'review' | 'final'): Encounter[] {
    const pool: { w: WorldDef; L: Level; id: string }[] = [];
    for (const w of worlds) for (const L of w.levels) for (const e of L.enemies) for (const r of e.rounds) for (const c of r) if (c.tier >= minTier) pool.push({ w, L, id: c.id });
    const out: Encounter[] = [];
    const usedWorlds = new Set<string>();
    while (out.length < n && pool.length) {
      // prefer a world not used yet, so a review mixes worlds
      const fresh = pool.filter((p) => !usedWorlds.has(p.w.id));
      const from = fresh.length ? fresh : pool;
      const it = from[Math.floor(this.random() * from.length)];
      pool.splice(pool.indexOf(it), 1);
      usedWorlds.add(it.w.id);
      const lv = variantLevel(it.L, Math.floor(this.random() * variantCount(it.L)));
      const st = stateBefore(lv, it.id);
      const label = tag === 'review' ? `Review from World ${it.w.n}, ${it.w.name}.` : `From World ${it.w.n}, ${it.w.name}.`;
      out.push({ enemy: { kind: st.enemy.kind, name: st.enemy.name, blurb: label, rounds: [[st.challenge]] }, start: () => st.shell.clone(), tag, w: it.w.id });
      this.sources.set(st.challenge.id, it.L);
    }
    return out;
  }
  /** Where review and final challenges come from (for their comebacks). */
  private sources = new Map<string, Level>();
  private reviewEncounters(n: number) { return this.pick(WORLDS.slice(0, this.worldIdx), n, 2, 'review'); }

  private begin(i: number, level: Level, plan: Encounter[], retry: boolean) {
    this.cancelTimers();
    this.closeLayer();
    this.levelIdx = i; this.level = level; this.plan = plan;
    this.tries = new Map(); this.pending = [];
    this.shell = Shell.fromSpec(level.fs, level.cwd, level.system);
    this.enemyIdx = 0; this.roundIdx = 0; this.chIdx = 0;
    this.inv = { ...this.carried };
    this.world.removeEnemy(); this.world.fx.clear();
    this.world.placeHero(this.world.levelStartU(i));
    const n = level.enemies.length;
    this.world.setPickups(level.pickups.map((p) => ({ u: this.world.pickupU(i, p.before, n), kind: p.kind })));
    this.world.setMode('walk');
    document.getElementById('stage')?.classList.remove('dead');
    this.audio.setIntensity(0);
    this.lowerTerminal();
    this.term.clearOut();
    this.renderHud();
    this.levelStart = performance.now();
    this.phase = 'intro';
    const L = level;
    const showLearn = !retry && (this.final || i === 0);
    const kicker = this.final ? 'Expert final · all five worlds' : `World ${this.wdef.n} · ${this.wdef.name} · ${L.boss ? 'Boss' : `Level ${i + 1}`}`;
    const extra = plan.length - L.enemies.length;
    const card = h('div', { class: 'card panel intro' },
      h('div', { class: 'kicker' }, kicker),
      h('h2', {}, L.name), h('p', { class: 'muted' }, L.subtitle),
      showLearn ? h('div', { class: 'learn', id: 'ez-intro-learn' }, h('b', {}, this.final ? 'This checks that you can:' : 'In this world you\'ll learn to:'),
        h('ul', {}, ...(this.final ? ['recall the right command and flags for a goal, with no hints', 'do it in any of the five worlds, from files to services'] : this.wdef.learn).map((t) => h('li', {}, t)))) : null,
      h('p', {}, retry ? 'Back at the start of the level, with other names and a new order: read each goal again.' : `${plan.length === 1 ? 'One enemy' : `${plan.length} enemies`}${extra > 0 ? ` (the last ${extra} from earlier worlds)` : ''} · ${roundSeconds(L, 1, this.easy)} s per command${this.easy ? ' (Easy)' : ' (Expert)'}`),
      h('div', { class: 'row', style: 'justify-content:center;margin-top:0.8em' }, h('button', { class: 'btn primary', onclick: () => this.go() }, 'Go ', h('span', { class: 'kbd' }, 'Enter'))));
    this.showLayer(card, !showLearn);
    // the card moves on by itself after a moment, except when it lists what you'll learn (in #fast=1
    // test runs it always waits for Enter, so checks never race it)
    if (!this.hooks.fast && !showLearn) this.later(retry ? 1800 : 2600, () => { if (this.phase === 'intro') this.go(); });
  }

  private go() {
    if (this.phase !== 'intro') return;
    this.closeLayer();
    this.walkToNext();
  }

  private walkToNext() {
    this.phase = 'walk';
    this.world.setMode('walk');
    this.audio.setIntensity(0);
    this.world.walkTo(this.posFor(this.enemyIdx), () => this.spawn());
    this.renderHud();
  }

  /** Where the hero meets enemy i: the level's own enemies are spread along its stretch; review and
   *  comeback enemies stand a little further on each. */
  private posFor(i: number) {
    const n = this.level.enemies.length;
    if (i < n) return this.world.encounterU(this.levelIdx, i, n);
    const last = this.world.encounterU(this.levelIdx, n - 1, n), end = this.world.encounterU(this.levelIdx, 0, 1) + 0.025;
    return Math.min(end, last + (end - last) * (1 - 0.6 ** (i - n + 1)));
  }

  private spawn() {
    this.phase = 'spawn';
    this.audio.play('spawn');
    this.world.spawnEnemy(this.enemy.kind, this.world.heroU, () => this.beginCombat());
  }

  private beginCombat() {
    this.phase = 'combat';
    this.world.setMode('combat');
    this.audio.setIntensity(1);
    this.roundIdx = 0;
    const st = this.encounter.start;
    if (st) this.shell = st();
    this.startRound();
    if (this.phase !== 'combat') return; // the field guide is up; it raises the terminal when it goes
    this.combat.classList.add('up');
    this.later(60, () => { if (this.phase === 'combat') this.term.focus(); });
  }

  private startRound() {
    this.chIdx = 0;
    this.timeTotal = roundSeconds(this.level, this.round, this.easy);
    this.timeLeft = this.timeTotal;
    this.lastTick = 99;
    this.showChallenge();
  }

  private showChallenge() {
    const c = this.challenge;
    const tag = this.encounter.tag;
    const step = this.round.length > 1 ? `Command ${this.chIdx + 1} of ${this.round.length}${this.enemy.rounds.length > 1 ? ` · Round ${this.roundIdx + 1} of ${this.enemy.rounds.length}` : ''}`
      : tag === 'comeback' ? 'Comeback: no second try' : tag === 'review' ? 'Review' : `Enemy ${this.enemyIdx + 1} of ${this.plan.length}`;
    // Easy's faint pattern only helps with typing a shown command (tier 1); from tier 2 on you recall it
    this.term.setChallenge(c, this.enemy.name, this.enemy.blurb, step, this.easy && c.tier === 1 && !tag);
    if (this.tries.get(c.id) && tag !== 'comeback') this.term.showHelp(c);
    this.term.setPs1(this.shell.promptPath(), this.shell.hostname());
    this.term.setTime(this.timeLeft, this.timeTotal);
    this.hitTokens.clear();
    this.renderHud();
    if (this.needsGuide(c)) this.openGuide(c);
  }

  /** Easy only, on a goal's first meeting: a form not beaten before (ever, or in this run) and not shown yet in this run.
   *  Never on "Type:" prompts (the command is on screen), comebacks, review rounds or the Expert final (those check recall). */
  private needsGuide(c: Challenge): boolean {
    if (!this.easy || this.final || this.encounter.tag || c.tier < 2 || !GUIDE[c.pattern] || this.run.guided.has(c.pattern)) return false;
    if ([...this.run.kills.keys()].some((id) => patternOf(id) === c.pattern)) return false;
    return !Object.keys(loadLearned()).some((id) => patternOf(id) === c.pattern);
  }

  /** The field guide card: the goal, then its form among related ones. The clock waits; Enter hides it. */
  private openGuide(c: Challenge) {
    this.phase = 'guide';
    this.run.guided.add(c.pattern);
    this.lowerTerminal();
    const lines = guideFor(c, this.level, this.wdef, this.random);
    const card = h('div', { class: 'card panel', role: 'dialog', 'aria-labelledby': 'ez-guide-h', id: 'ez-guide' },
      h('div', { class: 'kicker' }, 'Field guide · the clock waits'),
      h('h2', { id: 'ez-guide-h' }, rich(c.prompt.replace(/^bash:\s*/, '').replace(/^dnf:\s*/, ''))),
      h('p', { class: 'muted' }, 'One of these does it. Read them, pick it, then type it from memory: the guide goes away. Fill the <…> parts in from the goal.'),
      h('dl', { class: 'guide' }, ...lines.flatMap(([form, what]) => [h('dt', {}, h('code', {}, form)), h('dd', {}, what)])),
      h('div', { class: 'row', style: 'margin-top:1em' }, h('button', { class: 'btn primary', id: 'ez-guide-go', onclick: () => this.closeGuide() }, 'Got it ', h('span', { class: 'kbd' }, 'Enter'))));
    this.showLayer(card, false);
    (card.querySelector('#ez-guide-go') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  }

  closeGuide() {
    if (this.phase !== 'guide') return;
    this.closeLayer();
    this.phase = 'combat';
    this.combat.classList.add('up');
    this.later(60, () => { if (this.phase === 'combat') this.term.focus(); });
  }

  private lowerTerminal() { this.combat.classList.remove('up'); this.term.input.blur(); }

  // ------------------------------------------------------------------ typing
  private onInput(e: InputEvent) {
    if (this.phase !== 'combat') return;
    this.audio.play('key');
    if (e.data === ' ') this.checkTokens(this.term.value, false);
  }

  /** Throw a glowing hit for each good token that has not been thrown yet. */
  private checkTokens(line: string, includeLast: boolean) {
    const toks = roughTokens(line);
    const c = this.challenge;
    toks.forEach((t, i) => {
      if (!includeLast && t.end >= line.length && !/\s$/.test(line)) return;
      if (!includeLast && i === toks.length - 1 && !/\s$/.test(line)) return;
      const key = `${t.start}:${t.text}`;
      if (this.hitTokens.has(key)) return;
      this.hitTokens.add(key);
      if (!tokenHit(this.shell, c.commands, line.slice(0, t.end))) return;
      let cmd = '';
      for (let j = i; j >= 0; j--) if (toks[j].afterOp) { cmd = toks[j].text; break; }
      const kind = t.afterOp ? 'command' : t.text.startsWith('-') && isValidOption(cmd, t.text) ? 'option' : 'path';
      this.world.cast(kind, () => this.audio.play('hit'));
    });
  }

  private onKey(e: KeyboardEvent) {
    // Esc, Alt+C and Alt+M are handled once, by the window listener (onGlobalKey)
    if (this.phase !== 'combat' || this.paused) {
      // Outside a fight the terminal does nothing with Enter. A fresh Enter goes on to the
      // window listener (Retry, Next level) in case focus was left here; a held-down repeat does not.
      // Tab is left alone, so keyboard players can move to the buttons.
      if (e.key === 'Enter') e.preventDefault();
      if (e.key === 'Enter' && e.repeat) e.stopPropagation();
      return;
    }
    // Tab completes the command name; Shift+Tab is never caught, so focus can always leave the terminal
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); this.useTab(); return; }
    // stopPropagation: the same Enter must not reach the window listener (it would press Retry on the death card)
    if (e.key === 'Enter' && !e.altKey) { e.preventDefault(); e.stopPropagation(); this.submit(this.term.value); }
  }

  submit(line: string) {
    if (this.phase !== 'combat') return;
    const c = this.challenge;
    const v = judge(this.shell, c.answers[0], c.goal, line);
    this.lastVerdict = v;
    this.term.echo(line, v.result.lines);
    if (v.win) {
      this.learned(c, line);
      this.checkTokens(`${line} `, true);
      this.shell = v.expected;
      this.term.setPs1(this.shell.promptPath(), this.shell.hostname());
      this.term.set('');
      this.audio.play('hit');
      const lastOfRound = this.chIdx === this.round.length - 1;
      const lastRound = this.roundIdx === this.enemy.rounds.length - 1;
      if (!lastOfRound) {
        this.world.cast('option');
        this.toast(h('span', {}, h('b', {}, '✓ '), rich(c.explain)), 2000);
        this.chIdx++; this.showChallenge();
        return;
      }
      if (!lastRound) {
        this.phase = 'between';
        this.world.cast('finish', () => this.audio.play('finish'));
        this.toast(h('span', {}, h('b', {}, `✓ Round ${this.roundIdx + 1} cleared. `), rich(c.explain)), 2400);
        this.later(1100, () => { if (this.phase !== 'between') return; this.phase = 'combat'; this.roundIdx++; this.startRound(); this.term.focus(); });
        return;
      }
      this.phase = 'kill';
      // the next walk starts only after the finishing hit landed and the enemy popped
      this.world.cast('finish', () => {
        this.audio.play('finish');
        this.world.killEnemy(() => this.later(1500, () => this.afterKill()));
      });
      this.lowerTerminal();
      this.toast(h('span', {}, h('b', {}, exitNote(v.result.code)), rich(c.explain)), 3200);
      return;
    }
    this.miss(v.reason, v);
  }

  /** Note a beaten challenge in the run and in the persistent "what you've learned" log. */
  private learned(c: Challenge, line: string) {
    const w = this.encounter.w ?? this.wdef.id;
    this.run.kills.set(c.id, { id: c.id, w, prompt: c.prompt, answer: line, explain: c.explain, commands: c.commands });
    addLearned(c.id, w, line, c.explain);
  }

  private miss(reason: string, v: Verdict | null) {
    this.misses++;
    this.audio.play('miss');
    this.term.shake();
    const c = this.challenge;
    const typed = v ? this.term.last : '';
    const w = this.encounter.w ?? this.wdef.id;
    const prev = this.run.misses.get(c.id);
    // the latest miss of this goal, so the typed command, the reason and the right answer use the same file names
    this.run.misses.set(c.id, { id: c.id, w, prompt: c.prompt, typed, reason, right: c.answers[0], explain: c.explain, commands: c.commands, count: (prev?.count ?? 0) + 1 });
    // it comes back at the end of the level, under other names
    if (!this.pending.some((p) => p.id === c.id)) this.pending.push({ src: this.sources.get(c.id) ?? this.base, id: c.id, w });
    const n = (this.tries.get(c.id) ?? 0) + 1;
    this.tries.set(c.id, n);
    if (n === 1) { this.missCard(reason, v, false); return; }
    if (this.inv.sudo > 0) { this.inv.sudo--; this.audio.play('shield'); this.renderHud(); this.missCard(reason, v, true); return; }
    this.die(reason, v);
  }

  /** The card after a miss: what happened and why, the pattern, and the same enemy again. The clock is stopped. */
  private missCard(reason: string, v: Verdict | null, shield: boolean) {
    this.phase = 'missed';
    this.audio.setIntensity(0);
    this.lowerTerminal();
    const c = this.challenge;
    const typed = v ? v.result : null;
    const card = h('div', { class: 'card panel', role: 'alertdialog', 'aria-labelledby': 'ez-miss-h', id: 'ez-misscard' },
      h('h2', { class: 'deathhead', id: 'ez-miss-h' }, shield ? '🛡 The sudo shield caught it' : v ? (v.result.code ? `Not yet: exit status ${v.result.code}` : 'It ran, but missed the goal') : 'Time ran out'),
      h('p', { class: 'why' }, h('b', {}, 'What happened: '), reason),
      h('p', { class: 'muted' }, 'The goal: ', rich(c.prompt.replace(/^Type:\s*(.*)$/, 'type `$1`').replace(/^bash:\s*/, ''))),
      typed ? h('div', { class: 'termbox', 'aria-label': 'What you typed and what it printed' }, h('div', { class: 'cmd' }, `$ ${this.term.last}`), ...typed.lines.slice(0, 8).map((l) => h('div', { class: l.err ? 'err' : '' }, l.text || ' '))) : null,
      h('p', { class: 'manline' }, `Pattern: ${c.pattern}`),
      ...c.man.map((m) => h('p', { class: 'manline' }, `man: ${m}`)),
      h('p', {}, shield ? 'It saved the level: try this one once more. It also comes back at the end of the level.' : 'Read the pattern, then try the same enemy again. The clock starts over. It also comes back at the end of the level.'),
      h('div', { class: 'row', style: 'margin-top:1em' },
        h('button', { class: 'btn primary', id: 'ez-again', onclick: () => this.again() }, 'Try again ', h('span', { class: 'kbd' }, 'Enter')),
        h('button', { class: 'btn', onclick: () => this.endRun() }, 'End run')));
    this.showLayer(card, false);
    (card.querySelector('#ez-again') as HTMLButtonElement | null)?.focus();
  }

  /** Back to the same challenge after a miss card, with a full clock and the same files. */
  again() {
    if (this.phase !== 'missed') return;
    this.closeLayer();
    this.phase = 'combat';
    this.world.setMode('combat');
    this.audio.setIntensity(1);
    this.timeLeft = this.timeTotal;
    this.lastTick = 99;
    this.showChallenge();
    this.combat.classList.add('up');
    this.later(60, () => { if (this.phase === 'combat') this.term.focus(); });
  }

  private die(reason: string, v: Verdict | null) {
    this.phase = 'dead';
    this.deaths++;
    this.audio.play('death');
    this.audio.setIntensity(0);
    this.world.hero.fall();
    document.getElementById('stage')?.classList.add('dead');
    this.lowerTerminal();
    const c = this.challenge;
    const typed = v ? v.result : null;
    const card = h('div', { class: 'card panel', role: 'alertdialog', 'aria-labelledby': 'ez-dead-h' },
      h('h2', { class: 'deathhead', id: 'ez-dead-h' }, v ? (v.result.code ? `Exit status ${v.result.code}` : 'It ran, but missed the goal') : 'Time ran out'),
      h('p', { class: 'why' }, `${this.enemy.name} got you. ${reason}`),
      h('p', { class: 'muted' }, 'The goal: ', rich(c.prompt.replace(/^Type:\s*(.*)$/, 'type `$1`').replace(/^bash:\s*/, ''))),
      typed ? h('div', { class: 'termbox', 'aria-label': 'What you typed and what it printed' }, h('div', { class: 'cmd' }, `$ ${this.term.last}`), ...typed.lines.slice(0, 8).map((l) => h('div', { class: l.err ? 'err' : '' }, l.text || ' '))) : null,
      h('p', { style: 'margin-top:0.8em' }, h('b', {}, 'Right answers:')),
      h('ul', { class: 'answers' }, ...shownAnswers(c).map((a) => h('li', {}, h('code', {}, a)))),
      h('p', {}, h('b', {}, 'Why: '), rich(c.explain)),
      h('p', { class: 'manline' }, `Pattern: ${c.pattern}`),
      ...c.man.map((m) => h('p', { class: 'manline' }, `man: ${m}`)),
      h('p', { class: 'muted' }, this.final ? 'The final starts again with ten new goals.' : 'The level starts again with other file names and a new order, so read each goal.'),
      h('div', { class: 'row', style: 'margin-top:1em' },
        h('button', { class: 'btn primary', id: 'ez-retry', onclick: () => this.retry() }, this.final ? 'Try the final again ' : 'Try the level again ', h('span', { class: 'kbd' }, 'Enter')),
        h('button', { class: 'btn', onclick: () => this.endRun() }, 'End run')));
    this.showLayer(card, false);
    (card.querySelector('#ez-retry') as HTMLButtonElement | null)?.focus();
  }

  retry() { if (this.phase === 'dead') { if (this.final) this.startFinal({ retry: true }); else this.startLevel(this.levelIdx, { retry: true }); } }

  /** Each missed challenge, rebuilt under other names from where it was asked. */
  private comebacks(): Encounter[] {
    const out = this.pending.map((p): Encounter => {
      const k = variantCount(p.src) > 1 ? 1 + ((this.attempt + Math.floor(this.random() * 7)) % (variantCount(p.src) - 1)) : 0;
      const st = stateBefore(variantLevel(p.src, k), p.id);
      return { enemy: { kind: st.enemy.kind, name: `${st.enemy.name} is back`, blurb: 'You missed this earlier. Same skill, maybe other names.', rounds: [[st.challenge]] }, start: () => st.shell.clone(), tag: 'comeback', w: p.w };
    });
    this.pending = [];
    return out;
  }

  /** End the run: the teaching card, then the title. */
  endRun() {
    if (!this.run.kills.size && !this.run.misses.size) { this.hooks.toTitle(); return; }
    this.cancelTimers();
    this.phase = 'review';
    this.lowerTerminal();
    this.world.removeEnemy();
    document.getElementById('stage')?.classList.remove('dead');
    const card = h('div', { class: 'card panel wide', role: 'dialog', 'aria-labelledby': 'ez-review-h', id: 'ez-review' },
      h('h2', { id: 'ez-review-h' }, 'Run review'),
      h('p', { class: 'muted' }, `${this.run.kills.size} command${this.run.kills.size === 1 ? '' : 's'} beaten · ${this.run.misses.size} missed. Everything you beat is kept in What you've learned on the title screen.`),
      ...teachBlocks(this.run, { world: this.final ? null : this.wdef }),
      h('div', { class: 'row', style: 'margin-top:1em' }, h('button', { class: 'btn primary', id: 'ez-review-title', onclick: () => this.hooks.toTitle() }, 'Back to the title ', h('span', { class: 'kbd' }, 'Enter'))));
    this.showLayer(card, false);
    (card.querySelector('#ez-review-title') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  }

  private afterKill() {
    this.world.setMode('walk');
    this.audio.setIntensity(0);
    this.enemyIdx++;
    if (this.enemyIdx >= this.plan.length && this.pending.length) {
      this.plan.push(...this.comebacks());
      this.toast(h('span', {}, h('b', {}, '↺ Comeback. '), 'What you missed comes back now, under other names. No second try this time.'), 3600);
    }
    if (this.enemyIdx < this.plan.length) this.walkToNext();
    else this.levelDone();
  }

  private levelDone() {
    this.phase = 'done';
    this.audio.play('level');
    this.carried = { ...this.inv };
    const secs = (performance.now() - this.levelStart) / 1000;
    if (this.final) { this.finalDone(secs); return; }
    const p = this.hooks.progress();
    const mode = this.hooks.settings().mode;
    const wp = p.worlds[this.wdef.id];
    const lastIdx = this.wdef.levels.length - 1;
    wp.unlocked[mode] = Math.max(wp.unlocked[mode], Math.min(lastIdx, this.levelIdx + 1));
    const key = `${this.level.id}:${mode}`;
    const best = p.best[key];
    if (!best || secs < best) p.best[key] = Math.round(secs * 10) / 10;
    const last = this.levelIdx === lastIdx;
    if (last) wp.done[mode] = true;
    this.hooks.saveProgress(p);
    if (last) { this.worldDone(secs); return; }
    const next = this.wdef.levels[this.levelIdx + 1];
    const card = h('div', { class: 'card panel', role: 'dialog', 'aria-labelledby': 'ez-done-h' },
      h('h2', { id: 'ez-done-h' }, `${this.level.name}: clear`),
      h('div', { class: 'stats' }, h('div', {}, h('b', {}, `${secs.toFixed(1)} s`), 'time'), h('div', {}, h('b', {}, String(this.misses)), 'misses so far'), h('div', {}, h('b', {}, this.easy ? 'Easy' : 'Expert'), 'mode')),
      h('p', {}, `Next: ${next.name}. ${next.subtitle}.`),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', id: 'ez-next', onclick: () => this.startLevel(this.levelIdx + 1) }, 'Next level ', h('span', { class: 'kbd' }, 'Enter')), h('button', { class: 'btn', onclick: () => this.endRun() }, 'End run')));
    this.showLayer(card, false);
    (card.querySelector('#ez-next') as HTMLButtonElement | null)?.focus();
  }

  private worldDone(secs: number) {
    this.phase = 'world';
    this.world.setMode('walk');
    const W = this.wdef;
    const next = WORLDS[this.worldIdx + 1];
    const mode = this.hooks.settings().mode;
    const allDone = WORLDS.every((w) => this.hooks.progress().worlds[w.id]?.done[mode]);
    const nextOpen = next && worldOpen(this.hooks.progress(), this.worldIdx + 1, mode);
    const card = h('div', { class: 'card panel wide', role: 'dialog', 'aria-labelledby': 'ez-world-h' },
      officialLogo('rhlogo-card'),
      h('div', { class: 'kicker mono', style: 'color:var(--accent);font-weight:750' }, '$ echo $?'),
      h('h2', { id: 'ez-world-h' }, W.clear.title),
      h('p', {}, W.clear.text),
      h('div', { class: 'stats' }, h('div', {}, h('b', {}, `${secs.toFixed(1)} s`), 'boss time'), h('div', {}, h('b', {}, String(this.misses)), 'misses'), h('div', {}, h('b', {}, String(this.deaths)), 'restarts')),
      next
        ? h('p', {}, h('b', {}, `World ${next.n} is open: ${next.name}. `), `${next.tagline} (${next.skill})`)
        : h('p', {}, h('b', {}, allDone ? `All ${WORLDS.length} worlds clear in ${this.easy ? 'Easy' : 'Expert'}. ` : 'That was the last world. '), allDone ? (this.easy ? 'You know your way around a Linux shell. Ready for Expert mode? Shorter timers, no syntax hints.' : 'Expert, every world. You are the Operator.') : 'Go back for any world you skipped from the title screen.'),
      ...teachBlocks(this.run, { world: W, cheat: true }),
      h('div', { class: 'row' },
        next ? null : h('button', { class: 'btn primary', id: 'ez-final', onclick: () => this.startFinal() }, 'Take the Expert final ', h('span', { class: 'kbd' }, 'Enter')),
        nextOpen ? h('button', { class: 'btn primary', id: 'ez-nextworld', onclick: () => this.startLevel(0, { fresh: true, world: this.worldIdx + 1 }) }, `On to ${next.name} `, h('span', { class: 'kbd' }, 'Enter')) : null,
        h('button', { class: 'btn', id: 'ez-title', onclick: () => this.hooks.toTitle() }, 'Back to the title')));
    this.showLayer(card, false);
    this.run = newRun();
    ((card.querySelector('#ez-nextworld') ?? card.querySelector('#ez-final') ?? card.querySelector('#ez-title')) as HTMLButtonElement | null)?.focus({ preventScroll: true });
  }

  private finalDone(secs: number) {
    this.phase = 'world';
    this.world.setMode('walk');
    const p = this.hooks.progress();
    const best = p.best.final;
    if (!best || secs < best) p.best.final = Math.round(secs * 10) / 10;
    this.hooks.saveProgress(p);
    const firstTry = this.plan.filter((e) => e.tag === 'final' && !this.tries.get(e.enemy.rounds[0][0].id)).length;
    const card = h('div', { class: 'card panel wide', role: 'dialog', 'aria-labelledby': 'ez-final-h', id: 'ez-finalcard' },
      officialLogo('rhlogo-card'),
      h('div', { class: 'kicker mono', style: 'color:var(--accent);font-weight:750' }, '$ echo $?'),
      h('h2', { id: 'ez-final-h' }, '0. The Expert final is done.'),
      h('div', { class: 'stats' }, h('div', {}, h('b', {}, `${firstTry} of 10`), 'first try'), h('div', {}, h('b', {}, `${secs.toFixed(1)} s`), 'time'), h('div', {}, h('b', {}, String(this.deaths)), 'restarts')),
      ...teachBlocks(this.run, { world: null }),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', id: 'ez-title', onclick: () => this.hooks.toTitle() }, 'Back to the title ', h('span', { class: 'kbd' }, 'Enter'))));
    this.showLayer(card, false);
    this.run = newRun();
    (card.querySelector('#ez-title') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------ power-ups
  private pickup(k: PowerKind) {
    this.inv[k]++;
    this.audio.play('pickup');
    this.toast(h('span', {}, h('b', {}, `${POW[k].icon} `), POW[k].help), 2600);
    this.renderHud();
  }

  usePower(k: PowerKind) {
    if (this.phase !== 'combat' || this.inv[k] <= 0) return;
    if (k === 'coffee') { this.inv.coffee--; this.timeLeft += 3; this.timeTotal = Math.max(this.timeTotal, this.timeLeft); this.audio.play('coffee'); this.toast(h('span', {}, h('b', {}, '☕ +3 s. '), 'Sip and type.'), 1500); }
    if (k === 'man') { this.inv.man--; this.term.showHelp(this.challenge); this.audio.play('pickup'); }
    this.renderHud();
    this.term.focus();
  }

  useTab() {
    if (this.phase !== 'combat') return;
    const v = this.term.value;
    const first = v.trimStart().split(/\s+/)[0] ?? '';
    const onFirst = !/\s/.test(v.trimStart());
    if (!onFirst) { this.term.shake(); return; }
    const cmd = this.challenge.commands.find((x) => x.startsWith(first)) ?? (first ? undefined : this.challenge.commands[0]);
    if (!cmd || cmd === first) { if (cmd === first) { this.term.set(`${cmd} `); this.checkTokens(this.term.value, false); } return; }
    if (this.inv.tab <= 0) { this.toast(h('span', {}, 'No Tab charges left. Pick up a ', h('b', {}, '⇥ Tab key'), ' on the path.'), 1800); return; }
    this.inv.tab--;
    this.term.set(`${cmd} `);
    this.audio.play('tab');
    this.checkTokens(this.term.value, false);
    this.renderHud();
  }

  // ------------------------------------------------------------------ frame
  update(dt: number) {
    if (this.phase !== 'combat' || this.paused) return;
    this.timeLeft -= dt;
    const whole = Math.ceil(this.timeLeft);
    if (whole <= 3 && whole < this.lastTick && whole > 0) { this.audio.play('tick'); this.lastTick = whole; }
    this.term.setTime(this.timeLeft, this.timeTotal);
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.miss('Time ran out before you pressed Enter.', null); }
  }

  /** Global keys when the terminal is not focused. */
  onGlobalKey(e: KeyboardEvent): boolean {
    if (this.phase === 'combat' && !this.paused && e.altKey && (e.code === 'KeyC' || e.code === 'KeyM')) {
      e.preventDefault(); this.usePower(e.code === 'KeyC' ? 'coffee' : 'man'); return true;
    }
    if (e.key === 'Enter') {
      if (this.phase === 'intro') { e.preventDefault(); this.go(); return true; }
      if (this.phase === 'dead' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); this.retry(); return true; }
      if (this.phase === 'missed' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); this.again(); return true; }
      if (this.phase === 'guide' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); this.closeGuide(); return true; }
      if (this.phase === 'review' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); this.hooks.toTitle(); return true; }
      if (this.phase === 'done' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); this.startLevel(this.levelIdx + 1); return true; }
      if (this.phase === 'world' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        const nx = this.worldIdx + 1;
        if (this.final) this.hooks.toTitle();
        else if (nx < WORLDS.length && worldOpen(this.hooks.progress(), nx, this.hooks.settings().mode)) this.startLevel(0, { fresh: true, world: nx });
        else if (nx === WORLDS.length) this.startFinal();
        else this.hooks.toTitle();
        return true;
      }
    }
    if (this.phase === 'combat' && document.activeElement !== this.term.input && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) this.term.focus();
    return false;
  }

  setPaused(on: boolean) {
    this.paused = on;
    if (!on && this.phase === 'combat') this.term.focus();
  }

  stop() { this.cancelTimers(); this.phase = 'idle'; this.lowerTerminal(); this.closeLayer(); this.world.removeEnemy(); this.world.setPickups([]); document.getElementById('stage')?.classList.remove('dead'); }

  // ------------------------------------------------------------------ HUD and layers
  renderHud() {
    clear(this.where);
    const L = this.level;
    const n = this.plan.length || L.enemies.length;
    const dots = h('div', { class: 'dots', 'aria-label': `Enemy ${Math.min(this.enemyIdx + 1, n)} of ${n}` });
    for (let i = 0; i < n; i++) dots.append(h('i', { class: `${i < this.enemyIdx ? 'done' : i === this.enemyIdx ? 'now' : ''}${this.plan[i]?.tag ? ' extra' : ''}` }));
    this.where.append(h('b', {}, this.final ? L.name : `${L.boss ? 'Boss' : `Level ${this.levelIdx + 1}`}: ${L.name}`), h('small', {}, `${this.easy ? 'Easy' : 'Expert'} · ${this.shell?.promptPath() ?? '~'}`), dots);
    clear(this.invEl);
    for (const k of ['coffee', 'tab', 'man', 'sudo'] as PowerKind[]) {
      const n = this.inv[k];
      const usable = k === 'coffee' || k === 'man';
      const b = h('button', { class: `pow${k === 'sudo' && n > 0 ? ' on' : ''}`, 'aria-label': `${POW[k].label}: ${n}. ${POW[k].help} Key: ${POW[k].key}`, title: `${POW[k].help} (${POW[k].key})`, disabled: n === 0 || !usable, onclick: () => this.usePower(k) },
        POW[k].icon, h('small', {}, POW[k].key === 'auto' ? 'auto' : POW[k].key), n > 0 ? h('span', { class: 'n' }, String(n)) : null);
      if (k === 'tab' || k === 'sudo') { b.disabled = n === 0; b.onclick = k === 'tab' ? () => { this.useTab(); this.term.focus(); } : null; }
      this.invEl.append(b);
    }
  }

  private toast(content: Node, ms: number) {
    this.toastEl?.remove();
    const t = h('div', { class: 'toast panel ok', role: 'status' }, content);
    this.root.append(t); this.toastEl = t;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { t.remove(); if (this.toastEl === t) this.toastEl = null; }, this.hooks.fast ? Math.min(ms, 900) : ms);
  }
  get toastText() { return this.toastEl?.textContent ?? ''; }

  private showLayer(card: HTMLElement, light: boolean) {
    clear(this.layer);
    const s = h('div', { class: 'scrim', style: light ? 'background:transparent' : '' }, card);
    this.layer.append(s);
    this.layer.style.pointerEvents = 'auto';
  }
  private closeLayer() { clear(this.layer); }
  get layerText() { return this.layer.textContent ?? ''; }
}

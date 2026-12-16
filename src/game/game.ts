// The level runner: walk the path, meet an enemy, type against the clock, throw a glowing hit for
// each good token, finish with Enter. A wrong command or a timeout restarts the level (unless a
// sudo shield absorbs it). Power-ups: coffee (+3 s), Tab completion, man page, sudo shield.
import { Shell } from '../shell/shell.ts';
import { judge, tokenHit, type Verdict } from '../shell/judge.ts';
import { roughTokens } from '../shell/parse.ts';
import { isValidOption } from '../shell/options.ts';
import { roundSeconds, type Challenge, type Level, type PowerKind, type WorldDef } from './types.ts';
import { WORLDS } from './worlds.ts';
import { officialLogo } from '../brand.ts';
import type { World } from '../render/world.ts';
import type { Audio } from '../audio/audio.ts';
import { Terminal } from '../ui/terminal.ts';
import { h, clear, rich } from '../ui/dom.ts';
import type { Settings, Progress } from '../store.ts';
import { worldOpen } from '../store.ts';

export type Phase = 'idle' | 'intro' | 'walk' | 'spawn' | 'combat' | 'between' | 'kill' | 'dead' | 'done' | 'world';
type Inv = Record<PowerKind, number>;
const EMPTY_INV: Inv = { coffee: 0, tab: 0, man: 0, sudo: 0 };
const POW: Record<PowerKind, { icon: string; label: string; key: string; help: string }> = {
  coffee: { icon: '☕', label: 'Coffee', key: 'Alt+C', help: 'Coffee: +3 seconds on the clock.' },
  tab: { icon: '⇥', label: 'Tab', key: 'Tab', help: 'Tab completion: press Tab to finish the command name.' },
  man: { icon: '📖', label: 'man', key: 'Alt+M', help: 'man page: shows the syntax pattern for this enemy.' },
  sudo: { icon: '🛡', label: 'sudo', key: 'auto', help: 'sudo shield: absorbs one miss automatically.' },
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
  }

  get easy() { return this.hooks.settings().mode === 'easy'; }
  get wdef(): WorldDef { return WORLDS[this.worldIdx]; }
  get enemy() { return this.level.enemies[this.enemyIdx]; }
  get round(): Challenge[] { return this.enemy.rounds[this.roundIdx]; }
  get challenge(): Challenge { return this.round[this.chIdx]; }
  private later(ms: number, f: () => void) { const id = window.setTimeout(f, this.hooks.fast ? Math.min(ms, 160) : ms); this.timers.push(id); }
  private cancelTimers() { for (const t of this.timers) clearTimeout(t); this.timers = []; }

  // ------------------------------------------------------------------ levels
  /** Start level i of world w (the world stays the same when w is left out). */
  startLevel(i: number, opts: { fresh?: boolean; retry?: boolean; world?: number } = {}) {
    if (opts.world !== undefined && opts.world !== this.worldIdx) { this.worldIdx = opts.world; this.hooks.setWorld(opts.world); }
    this.cancelTimers();
    this.closeLayer();
    if (opts.fresh) { this.carried = { ...EMPTY_INV }; this.misses = 0; this.deaths = 0; }
    this.levelIdx = i; this.level = this.wdef.levels[i];
    this.shell = Shell.fromSpec(this.level.fs, this.level.cwd, this.level.system);
    this.enemyIdx = 0; this.roundIdx = 0; this.chIdx = 0;
    this.inv = { ...this.carried };
    this.world.removeEnemy(); this.world.fx.clear();
    this.world.placeHero(this.world.levelStartU(i));
    const n = this.level.enemies.length;
    this.world.setPickups(this.level.pickups.map((p) => ({ u: this.world.pickupU(i, p.before, n), kind: p.kind })));
    this.world.setMode('walk');
    document.getElementById('stage')?.classList.remove('dead');
    this.audio.setIntensity(0);
    this.lowerTerminal();
    this.term.clearOut();
    this.renderHud();
    this.levelStart = performance.now();
    this.phase = 'intro';
    const L = this.level;
    const card = h('div', { class: 'card panel intro' },
      h('div', { class: 'kicker' }, `World ${this.wdef.n} · ${this.wdef.name} · ${L.boss ? 'Boss' : `Level ${i + 1}`}`),
      h('h2', {}, L.name), h('p', { class: 'muted' }, L.subtitle),
      h('p', {}, opts.retry ? 'Back at the start of the level. You have got this.' : `${L.enemies.length === 1 ? 'One enemy' : `${L.enemies.length} enemies`} · ${roundSeconds(L, 1, this.easy)} s per command${this.easy ? ' (Easy)' : ' (Expert)'}`),
      h('div', { class: 'row', style: 'justify-content:center;margin-top:0.8em' }, h('button', { class: 'btn primary', onclick: () => this.go() }, 'Go ', h('span', { class: 'kbd' }, 'Enter'))));
    this.showLayer(card, true);
    // the card moves on by itself after a moment (in #fast=1 test runs it waits for Enter, so checks never race it)
    if (!this.hooks.fast) this.later(opts.retry ? 1400 : 2600, () => { if (this.phase === 'intro') this.go(); });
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
    const n = this.level.enemies.length;
    this.world.walkTo(this.world.encounterU(this.levelIdx, this.enemyIdx, n), () => this.spawn());
    this.renderHud();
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
    this.startRound();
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
    const step = this.round.length > 1 ? `Command ${this.chIdx + 1} of ${this.round.length}${this.enemy.rounds.length > 1 ? ` · Round ${this.roundIdx + 1} of ${this.enemy.rounds.length}` : ''}` : `Enemy ${this.enemyIdx + 1} of ${this.level.enemies.length}`;
    this.term.setChallenge(c, this.enemy.name, this.enemy.blurb, step, this.easy);
    this.term.setPs1(this.shell.promptPath(), this.shell.hostname());
    this.term.setTime(this.timeLeft, this.timeTotal);
    this.hitTokens.clear();
    this.renderHud();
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
      // Outside a fight the terminal does nothing with Enter or Tab. A fresh Enter goes on to the
      // window listener (Retry, Next level) in case focus was left here; a held-down repeat does not.
      if (e.key === 'Tab' || e.key === 'Enter') e.preventDefault();
      if (e.key === 'Tab' || (e.key === 'Enter' && e.repeat)) e.stopPropagation();
      return;
    }
    if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); this.useTab(); return; }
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
      this.toast(h('span', {}, h('b', {}, '✓ Exit 0. '), rich(c.explain)), 3200);
      return;
    }
    this.miss(v.reason, v);
  }

  private miss(reason: string, v: Verdict | null) {
    this.misses++;
    this.audio.play('miss');
    this.term.shake();
    if (this.inv.sudo > 0) {
      this.inv.sudo--;
      this.audio.play('shield');
      if (!v) this.timeLeft = Math.max(this.timeLeft, this.timeTotal * 0.5);
      this.toast(h('span', {}, h('b', {}, '🛡 sudo shield absorbed the miss. '), reason), 3200);
      this.term.set('');
      this.renderHud();
      return;
    }
    this.die(reason, v);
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
      h('p', {}, `${this.enemy.name} got you. ${reason}`),
      h('p', { class: 'muted' }, 'The goal: ', rich(c.prompt.replace(/^Type:\s*(.*)$/, 'type `$1`').replace(/^bash:\s*/, ''))),
      typed ? h('div', { class: 'termbox', 'aria-label': 'What you typed and what it printed' }, h('div', { class: 'cmd' }, `$ ${this.term.last}`), ...typed.lines.slice(0, 8).map((l) => h('div', { class: l.err ? 'err' : '' }, l.text || ' '))) : null,
      h('p', { style: 'margin-top:0.8em' }, h('b', {}, 'Accepted answers include:')),
      h('ul', { class: 'answers' }, ...c.answers.map((a) => h('li', {}, h('code', {}, a)))),
      h('p', { class: 'manline' }, `Pattern: ${c.pattern}`),
      ...c.man.map((m) => h('p', { class: 'manline' }, `man: ${m}`)),
      h('div', { class: 'row', style: 'margin-top:1em' },
        h('button', { class: 'btn primary', id: 'ez-retry', onclick: () => this.retry() }, 'Try the level again ', h('span', { class: 'kbd' }, 'Enter')),
        h('button', { class: 'btn', onclick: () => this.hooks.toTitle() }, 'Title')));
    this.showLayer(card, false);
    (card.querySelector('#ez-retry') as HTMLButtonElement | null)?.focus();
  }

  retry() { if (this.phase === 'dead') this.startLevel(this.levelIdx, { retry: true }); }

  private afterKill() {
    this.world.setMode('walk');
    this.audio.setIntensity(0);
    this.enemyIdx++;
    if (this.enemyIdx < this.level.enemies.length) this.walkToNext();
    else this.levelDone();
  }

  private levelDone() {
    this.phase = 'done';
    this.audio.play('level');
    this.carried = { ...this.inv };
    const secs = (performance.now() - this.levelStart) / 1000;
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
      h('div', { class: 'row' }, h('button', { class: 'btn primary', id: 'ez-next', onclick: () => this.startLevel(this.levelIdx + 1) }, 'Next level ', h('span', { class: 'kbd' }, 'Enter')), h('button', { class: 'btn', onclick: () => this.hooks.toTitle() }, 'Title')));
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
    const card = h('div', { class: 'card panel', role: 'dialog', 'aria-labelledby': 'ez-world-h' },
      officialLogo('rhlogo-card'),
      h('div', { class: 'kicker mono', style: 'color:var(--accent);font-weight:750' }, '$ echo $?'),
      h('h2', { id: 'ez-world-h' }, W.clear.title),
      h('p', {}, W.clear.text),
      h('div', { class: 'stats' }, h('div', {}, h('b', {}, `${secs.toFixed(1)} s`), 'boss time'), h('div', {}, h('b', {}, String(this.misses)), 'misses'), h('div', {}, h('b', {}, String(this.deaths)), 'restarts')),
      next
        ? h('p', {}, h('b', {}, `World ${next.n} is open: ${next.name}. `), `${next.tagline} (${next.skill})`)
        : h('p', {}, h('b', {}, allDone ? `All ${WORLDS.length} worlds clear in ${this.easy ? 'Easy' : 'Expert'}. ` : 'That was the last world. '), allDone ? (this.easy ? 'You know your way around a Linux shell. Ready for Expert mode? Shorter timers, no syntax hints.' : 'Expert, every world. You are the Operator.') : 'Go back for any world you skipped from the title screen.'),
      h('div', { class: 'row' },
        nextOpen ? h('button', { class: 'btn primary', id: 'ez-nextworld', onclick: () => this.startLevel(0, { fresh: true, world: this.worldIdx + 1 }) }, `On to ${next.name} `, h('span', { class: 'kbd' }, 'Enter')) : null,
        h('button', { class: nextOpen ? 'btn' : 'btn primary', id: 'ez-title', onclick: () => this.hooks.toTitle() }, 'Back to the title ', nextOpen ? null : h('span', { class: 'kbd' }, 'Enter'))));
    this.showLayer(card, false);
    ((card.querySelector('#ez-nextworld') ?? card.querySelector('#ez-title')) as HTMLButtonElement | null)?.focus();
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
      if (this.phase === 'done' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); this.startLevel(this.levelIdx + 1); return true; }
      if (this.phase === 'world' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        const nx = this.worldIdx + 1;
        if (nx < WORLDS.length && worldOpen(this.hooks.progress(), nx, this.hooks.settings().mode)) this.startLevel(0, { fresh: true, world: nx }); else this.hooks.toTitle();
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
    const dots = h('div', { class: 'dots', 'aria-label': `Enemy ${Math.min(this.enemyIdx + 1, L.enemies.length)} of ${L.enemies.length}` });
    L.enemies.forEach((_, i) => dots.append(h('i', { class: i < this.enemyIdx ? 'done' : i === this.enemyIdx ? 'now' : '' })));
    this.where.append(h('b', {}, `${L.boss ? 'Boss' : `Level ${this.levelIdx + 1}`}: ${L.name}`), h('small', {}, `${this.easy ? 'Easy' : 'Expert'} · ${this.shell?.promptPath() ?? '~'}`), dots);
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

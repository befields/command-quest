// Title, settings, pause, how to play, and the Practice room (no timer).
import { h, clear, rich } from './dom.ts';
import { officialLogo, TRADEMARK, RED_HAT } from '../brand.ts';
import { Terminal } from './terminal.ts';
import { WORLD1, allChallenges, roundSeconds, type Challenge } from '../game/world1.ts';
import { Shell } from '../shell/shell.ts';
import { judge } from '../shell/judge.ts';
import type { Settings, Progress, Mode } from '../store.ts';

// ------------------------------------------------------------------ title
export function titleScreen(o: { settings: Settings; progress: Progress; onPlay: (level: number) => void; onPractice: () => void; onSettings: () => void; onHelp: () => void; onMode: (m: Mode) => void }): HTMLElement {
  const mode = o.settings.mode;
  const unlocked = o.progress.unlocked[mode];
  const help = h('p', { class: 'modehelp', id: 'ez-modehelp' }, mode === 'easy'
    ? `Easy: ${roundSeconds(WORLD1.levels[0], 1, true)} s per command to start, and the syntax pattern shows faintly behind your typing.`
    : `Expert: ${roundSeconds(WORLD1.levels[0], 1, false)} s per command, shrinking to 4 s. No hints unless you use a man page.`);
  const pill = h('div', { class: 'modepill', role: 'group', 'aria-label': 'Mode' },
    h('button', { 'aria-pressed': String(mode === 'easy'), onclick: () => o.onMode('easy') }, 'Easy'),
    h('button', { 'aria-pressed': String(mode === 'expert'), onclick: () => o.onMode('expert') }, 'Expert'));
  const levels = h('div', { class: 'levels' }, ...WORLD1.levels.map((L, i) => h('button', { class: 'btn', disabled: i > unlocked, 'aria-label': `${L.boss ? 'Boss' : `Level ${i + 1}`}: ${L.name}${i > unlocked ? ' (locked)' : ''}`, onclick: () => o.onPlay(i) },
    L.name, h('small', {}, `${L.boss ? 'Boss' : `Level ${i + 1}`}${o.progress.best[`${L.id}:${mode}`] ? ` · best ${o.progress.best[`${L.id}:${mode}`]} s` : i > unlocked ? ' · locked' : ''}`))));
  const card = h('div', { class: 'card panel' },
    officialLogo('rhlogo-title'),
    h('h1', { class: 'logo', 'aria-label': 'Command Quest' }, h('span', { class: 'w1' }, 'command'), h('span', { class: 'z' }, 'quest'), h('span', { class: 'cursor', 'aria-hidden': 'true' })),
    h('p', { class: 'tagline' }, 'A typing adventure on the command line. World 1: Shell Street.'),
    h('div', { class: 'row', style: 'justify-content:center' }, pill), help,
    h('button', { class: 'btn primary', id: 'ez-play', style: 'width:100%;font-size:1.15em', onclick: () => o.onPlay(Math.min(unlocked, 3) === 3 && o.progress.worldDone[mode] ? 0 : Math.min(unlocked, 3)) },
      unlocked > 0 && !o.progress.worldDone[mode] ? `Continue: ${WORLD1.levels[unlocked].name}` : 'Play Shell Street', h('span', { class: 'kbd' }, 'Enter')),
    levels,
    h('div', { class: 'row', style: 'justify-content:center' },
      h('button', { class: 'btn', id: 'ez-practice', onclick: o.onPractice }, 'Practice room'),
      h('button', { class: 'btn', onclick: o.onHelp }, 'How to play'),
      h('button', { class: 'btn', id: 'ez-settings', onclick: o.onSettings }, 'Settings')),
    h('p', { class: 'muted', style: 'font-size:0.8em;margin-top:1em' }, 'Works offline. Nothing you type leaves this page.'),
    RED_HAT ? h('p', { class: 'muted trademark' }, TRADEMARK) : null);
  return h('div', { class: 'title' }, card);
}

// ------------------------------------------------------------------ modal helpers
export function modal(title: string, body: Node[], onClose: () => void, closeLabel = 'Done'): HTMLElement {
  const id = `ez-m-${Math.random().toString(36).slice(2, 7)}`;
  const btn = h('button', { class: 'btn primary', onclick: onClose }, closeLabel);
  const card = h('div', { class: 'card panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id }, h('h2', { id }, title), ...body, h('div', { class: 'row', style: 'margin-top:1em' }, btn));
  const s = h('div', { class: 'scrim modal' }, card);
  s.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } });
  queueMicrotask(() => btn.focus());
  return s;
}

export function settingsBody(s: Settings, change: (s: Settings) => void): Node[] {
  const sw = (key: 'lowGraphics', label: string, desc: string) => {
    const b = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(s[key]), id: `ez-${key}`, 'aria-labelledby': `ez-${key}-l` });
    b.addEventListener('click', () => { s[key] = !s[key]; b.setAttribute('aria-checked', String(s[key])); change(s); });
    return h('div', { class: 'setting' }, h('label', { id: `ez-${key}-l`, for: `ez-${key}` }, label, h('span', { class: 'desc' }, desc)), b);
  };
  const seg = <T extends string>(label: string, desc: string, opts: [T, string][], get: () => T, set: (v: T) => void) => {
    const g = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    const render = () => { clear(g); for (const [v, l] of opts) g.append(h('button', { 'aria-pressed': String(get() === v), onclick: () => { set(v); change(s); render(); } }, l)); };
    render();
    return h('div', { class: 'setting' }, h('label', {}, label, h('span', { class: 'desc' }, desc)), g);
  };
  const range = (key: 'music' | 'sound', label: string) => {
    const r = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(s[key] * 100)), id: `ez-${key}`, 'aria-label': label });
    r.addEventListener('input', () => { s[key] = Number(r.value) / 100; change(s); });
    return h('div', { class: 'setting' }, h('label', { for: `ez-${key}` }, label), r);
  };
  return [
    seg('Mode', 'Easy: longer timer and a faint syntax pattern. Expert: short timer, no hints.', [['easy', 'Easy'], ['expert', 'Expert']], () => s.mode, (v) => { s.mode = v; }),
    sw('lowGraphics', 'Low graphics', 'Turns off the tilt-shift blur, shadows and bloom. Faster on older machines.'),
    seg('Theme', 'Light is a late afternoon; dark is dusk with the lamps on.', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], () => s.theme, (v) => { s.theme = v; }),
    range('music', 'Music volume'),
    range('sound', 'Sound volume'),
  ];
}

export function helpBody(): Node[] {
  const p = (t: string) => h('p', {}, rich(t));
  return [
    p('Walk Shell Street. When an enemy steps out, read the prompt and type a command into the terminal before the clock runs out.'),
    p('Each good word you type (a command, an option, a file that exists) throws a glowing hit. Press `Enter` to run it: if it does the job, the enemy is done.'),
    p('Your command really runs, in a tiny pretend Linux. So `ls -a`, `ls -la` and `ls --all` all show hidden files. Any command that gets the job done wins.'),
    p('A wrong command or a timeout sends you back to the start of the level, never the start of the game. You will see the accepted answers and the man page line.'),
    p('Power-ups on the path: ☕ coffee (+3 s, `Alt+C`), ⇥ Tab (finishes the command name, `Tab`), 📖 man page (shows the syntax, `Alt+M`), 🛡 sudo shield (absorbs one miss by itself).'),
    p('Prompts get harder: first "Type: `pwd`", then "bash: list files", then a goal to work out, and a taste of chaining commands with `&&`.'),
    p('`Esc` pauses. The Practice room has no timer and a free shell to try anything.'),
  ];
}

// ------------------------------------------------------------------ practice room
export class Practice {
  readonly el: HTMLDivElement;
  private term = new Terminal({ timer: false });
  private list = h('div', { class: 'plist panel', role: 'navigation', 'aria-label': 'Practice challenges' });
  private title = h('h2', {});
  private note = h('div', { class: 'help note', 'aria-live': 'polite' });
  private items = allChallenges();
  private current = -1; // -1 = free shell
  private shell!: Shell;
  private buttons: HTMLButtonElement[] = [];

  private onExit: () => void;
  private settings: () => Settings;
  private sfx: (n: 'hit' | 'miss' | 'finish' | 'key') => void;

  constructor(onExit: () => void, settings: () => Settings, sfx: (n: 'hit' | 'miss' | 'finish' | 'key') => void) {
    this.onExit = onExit; this.settings = settings; this.sfx = sfx;
    this.term.el.prepend(h('div', { class: 'ptop' }, this.title, h('button', { class: 'btn small', onclick: () => this.onExit() }, 'Leave ', h('span', { class: 'kbd' }, 'Esc'))));
    this.term.el.insertBefore(this.note, this.term.el.querySelector('.out'));
    const free = h('button', { onclick: () => this.select(-1) }, 'Free shell', h('small', {}, 'type anything'));
    this.buttons.push(free);
    this.list.append(h('h3', {}, 'Sandbox'), free);
    let lastLevel = '';
    this.items.forEach((it, i) => {
      if (it.level.id !== lastLevel) { this.list.append(h('h3', {}, it.level.name)); lastLevel = it.level.id; }
      const b = h('button', { onclick: () => this.select(i) }, it.c.prompt.replace(/^Type:\s*/, 'Type ').replace(/^bash:\s*/, ''), h('small', {}, it.c.commands.join(' ')));
      this.buttons.push(b); this.list.append(b);
    });
    this.el = h('div', { class: 'practice' }, this.list, h('div', { class: 'pmain' }, this.term.el));
    this.term.input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.onExit(); }
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); this.run(this.term.value); }
      if (e.key === 'Tab') e.preventDefault();
    });
    this.term.input.addEventListener('input', () => this.sfx('key'));
    this.select(0);
  }

  focus() { this.term.focus(); }

  /** State before challenge i: the level's start, with the reference answers before it applied. */
  private stateFor(i: number): Shell {
    const it = this.items[i];
    let s = Shell.fromSpec(it.level.fs, it.level.cwd);
    for (const prev of this.items) {
      if (prev === it) break;
      if (prev.level !== it.level) continue;
      s = judge(s, prev.c.answers[0], prev.c.goal, prev.c.answers[0]).expected;
    }
    return s;
  }

  select(i: number) {
    this.current = i;
    this.buttons.forEach((b, k) => b.setAttribute('aria-current', String(k === i + 1)));
    this.term.clearOut();
    if (i < 0) {
      this.shell = Shell.fromSpec(WORLD1.levels[0].fs, WORLD1.levels[0].cwd);
      this.title.textContent = 'Free shell';
      this.term.setChallenge({ id: 'free', tier: 1, prompt: '', answers: ['true'], goal: { output: 'none' }, pattern: '', explain: '', man: [], commands: [] }, 'Free shell', 'Nothing here can hurt you.', 'No timer', false, 'Try anything: `ls -la`, `cd docs`, `cat notes.txt`, `mkdir`, `cp`, `mv`, `rm`…');
      this.note.textContent = 'A fresh copy of Shell Street\'s files. Pick a challenge on the left any time.';
    } else {
      const it = this.items[i];
      this.shell = this.stateFor(i);
      this.title.textContent = `${it.level.name} · ${this.items[i].c.commands.join(', ')}`;
      this.term.setChallenge(it.c, it.level.enemies[it.enemy].name, it.level.enemies[it.enemy].blurb, 'No timer', this.settings().mode === 'easy');
      this.note.textContent = '';
    }
    this.term.setPs1(this.shell.promptPath());
    this.term.focus();
  }

  run(line: string) {
    if (this.current < 0) {
      const r = this.shell.run(line);
      if (this.shell.cleared) this.term.clearOut(); else this.term.echo(line, r.lines);
      this.term.set(''); this.term.setPs1(this.shell.promptPath());
      this.sfx(r.code === 0 ? 'hit' : 'miss');
      return;
    }
    const c: Challenge = this.items[this.current].c;
    const v = judge(this.shell, c.answers[0], c.goal, line);
    this.term.echo(line, v.result.lines);
    clear(this.note);
    if (v.win) {
      this.sfx('finish');
      this.note.append(h('b', {}, '✓ Exit 0. '), rich(c.explain), ' ');
      const next = h('button', { class: 'btn small', onclick: () => this.select(Math.min(this.items.length - 1, this.current + 1)) }, 'Next');
      this.note.append(next);
      this.term.set('');
      next.focus();
    } else {
      this.sfx('miss');
      this.note.append(h('b', {}, '✗ '), v.reason, h('br'), 'Accepted answers include: ', c.answers.slice(0, 3).join('   '), h('br'), `man: ${c.man.join(' · ')}`);
      this.term.shake();
    }
  }
}

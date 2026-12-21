// The terminal line at the bottom of the screen: prompt, timer, recent output and the input, with
// the syntax pattern shown faintly behind the typing in Easy mode.
import { h, clear, rich } from './dom.ts';
import type { Challenge } from '../game/world1.ts';
import type { Line } from '../shell/shell.ts';

const TIER_LABEL = ['', 'Type it', 'Bash request', 'Goal', 'Combo'];

export class Terminal {
  readonly el: HTMLDivElement;
  readonly input: HTMLInputElement;
  private foe = h('span', { class: 'foe' });
  private tier = h('span', { class: 'tier' });
  private step = h('span', { class: 'step' });
  private prompt = h('div', { class: 'prompt', id: 'ez-prompt', 'aria-live': 'polite' });
  private help = h('div', { class: 'help' });
  private bar = h('i');
  private timer = h('div', { class: 'timer', role: 'progressbar', 'aria-label': 'Time left', 'aria-valuemin': '0', 'aria-valuemax': '100' }, this.bar);
  private timerText = h('div', { class: 'timertext' });
  private out = h('div', { class: 'out', 'aria-live': 'polite' });
  private ghost = h('div', { class: 'ghost', 'aria-hidden': 'true' });
  private ps1 = h('span', { class: 'ps1' });
  private pattern = '';
  ghostOn = false;
  private history: string[] = [];
  private hIdx = 0;

  constructor(opts: { timer: boolean }) {
    this.input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Command', 'aria-describedby': 'ez-prompt', enterkeyhint: 'go', id: 'ez-input' });
    this.input.setAttribute('autocorrect', 'off');
    this.el = h('div', { class: 'term' },
      h('div', { class: 'term-head' }, this.foe, this.tier, this.step),
      this.prompt, this.help,
      opts.timer ? this.timer : null, opts.timer ? this.timerText : null,
      this.out,
      h('div', { class: 'line' }, this.ps1, h('div', { class: 'field' }, this.ghost, this.input)),
    );
    this.input.addEventListener('input', () => this.renderGhost());
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && this.history.length) { e.preventDefault(); this.hIdx = Math.max(0, this.hIdx - 1); this.set(this.history[this.hIdx] ?? ''); }
      if (e.key === 'ArrowDown' && this.history.length) { e.preventDefault(); this.hIdx = Math.min(this.history.length, this.hIdx + 1); this.set(this.history[this.hIdx] ?? ''); }
    });
    this.setPs1('~');
  }

  setPs1(path: string, host = this.host) { this.host = host; clear(this.ps1); this.ps1.append(h('span', { class: 'host' }, `op@${host}`), `:${path}$`); }
  /** the machine name in the prompt (each world's /etc/hostname) */
  host = 'shell-street';

  setChallenge(c: Challenge, foe: string, blurb: string, step: string, ghost: boolean, freeText?: string) {
    clear(this.foe); this.foe.append(foe, h('small', {}, blurb));
    this.tier.textContent = freeText ? 'Sandbox' : `Tier ${c.tier} · ${TIER_LABEL[c.tier]}`;
    this.step.textContent = step;
    clear(this.prompt);
    if (freeText) this.prompt.append(rich(freeText));
    else if (c.tier === 1) { this.prompt.append('Type: ', h('code', {}, c.prompt.replace(/^Type:\s*/, ''))); }
    else if (c.tier === 2) { this.prompt.append(h('span', { class: 'bash' }, 'bash: '), c.prompt.replace(/^bash:\s*/, '')); }
    else this.prompt.append(rich(c.prompt));
    this.pattern = c.pattern; this.ghostOn = ghost;
    this.showHelp(null);
    this.set('');
  }

  /** The man page power-up (or Practice "hint"): the pattern and the man line, shown once. */
  showHelp(c: Challenge | null) {
    clear(this.help);
    if (!c) { this.help.hidden = true; return; }
    this.help.hidden = false;
    this.help.append('man: ', h('b', {}, c.pattern), `   ${c.man.join(' · ')}`);
  }

  set(v: string) { this.input.value = v; this.renderGhost(); }
  get value() { return this.input.value; }
  focus() { this.input.focus({ preventScroll: true }); }

  /** Ghost: the remaining pattern words after what has been typed. */
  renderGhost() {
    clear(this.ghost);
    if (!this.ghostOn || !this.pattern) return;
    const typed = this.input.value;
    const typedWords = typed.trim() === '' ? 0 : typed.trim().split(/\s+/).length;
    const pw = this.pattern.split(' ');
    const inWord = typed.length > 0 && !/\s$/.test(typed);
    const rest = pw.slice(typedWords).join(' ');
    if (!typed) { this.ghost.append(this.pattern); return; }
    const cur = pw[typedWords - 1] ?? '';
    const curWord = typed.trim().split(/\s+/).pop() ?? '';
    const tail = inWord && !cur.startsWith('<') && cur.startsWith(curWord) ? cur.slice(curWord.length) : '';
    if (!rest && !tail) return;
    this.ghost.append(h('span', { class: 'typed' }, typed), `${tail}${inWord && rest ? ' ' : ''}${rest}`);
  }

  setTime(left: number, total: number) {
    const pct = Math.max(0, Math.min(100, (left / total) * 100));
    this.bar.style.width = `${pct}%`;
    this.timer.setAttribute('aria-valuenow', String(Math.round(pct)));
    this.timer.classList.toggle('low', left < 3);
    this.timerText.textContent = '';
    this.timerText.append(h('span', {}, `${Math.max(0, left).toFixed(1)} s`), h('span', {}, 'Enter to run · Tab for completion · Shift+Tab leaves'));
  }

  echo(cmd: string, lines: Line[]) {
    this.history.push(cmd); this.hIdx = this.history.length;
    this.out.append(h('div', { class: 'cmd' }, `$ ${cmd}`));
    for (const l of lines.slice(0, 12)) this.out.append(h('div', { class: l.err ? 'err' : '' }, l.text || ' '));
    while (this.out.childElementCount > 40) this.out.firstChild?.remove();
  }
  clearOut() { clear(this.out); }
  /** The last command run. */
  get last() { return this.history[this.history.length - 1] ?? ''; }

  shake() { this.el.classList.remove('shake'); void this.el.offsetWidth; this.el.classList.add('shake'); }
}

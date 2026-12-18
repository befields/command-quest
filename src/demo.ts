// Attract mode: left on the title screen for 20 s with no input, the game plays itself. A scripted
// player (main.ts) types real answers at a human pace, judged by the real shell, then the game goes
// back to the title and the idle clock starts again.
// Any key, click, tap or gamepad button ends the demo at once and goes back to the title; that input
// does nothing else. With prefers-reduced-motion the demo never starts by itself.
// ?demo=1 starts it after about 2 s on the title and loops it (for the arcade site to record or embed);
// &label=0 hides the DEMO label. While it runs nothing is saved (store.ts storageLock) and it is silent.
import { h } from './ui/dom.ts';
import { storageLock } from './store.ts';

const IDLE_MS = 20000;
const LOOP_MS = 2000;
const STOP = Symbol('demo stopped');

export interface AttractHooks {
  /** the title screen is up, with no dialog open */
  onTitle: () => boolean;
  /** copy what the demo will touch, mute, and start a level */
  begin: () => void;
  /** the scripted player; uses run.wait and run.until so an input stops it at once */
  script: (run: DemoRun) => Promise<void>;
  /** put everything back as it was and show the title */
  end: () => void;
}

export class DemoRun {
  private ctl: Attract;
  private id: number;
  constructor(ctl: Attract, id: number) { this.ctl = ctl; this.id = id; }
  get live() { return this.ctl.on && this.ctl.run === this.id; }
  async wait(ms: number) { await new Promise((r) => setTimeout(r, ms)); if (!this.live) throw STOP; }
  /** wait until test() is true (gives up quietly after ms) */
  async until(test: () => boolean, ms = 20000) { const t0 = performance.now(); while (!test()) { if (performance.now() - t0 > ms) throw STOP; await this.wait(80); } }
}

export class Attract {
  on = false;
  run = 0;
  /** ?demo=1: loop the demo, and never save anything on this page */
  readonly url: boolean;
  loop: boolean;
  private label: boolean;
  private lastInput = Date.now();
  private titleAt = Date.now();
  private swallowKey: string | null = null;
  private swallowPointer = false;
  private swallowUntil = 0;
  private padDown = false;
  private polling = false;
  private tag: HTMLDivElement;

  private hooks: AttractHooks;
  private reduced: () => boolean;
  /** the 20 s idle demo (checks that sit on the title turn it off with #attract=0) */
  private idle: boolean;

  constructor(hooks: AttractHooks, reduced: () => boolean, query = new URLSearchParams(location.search), idle = true) {
    this.hooks = hooks; this.reduced = reduced; this.idle = idle;
    this.url = query.get('demo') === '1';
    this.loop = this.url;
    this.label = query.get('label') !== '0';
    if (this.url) storageLock.on = true;
    this.tag = h('div', { class: 'demo-tag panel', role: 'status', hidden: true }, 'DEMO · press any key');
    document.body.append(this.tag);
    for (const t of ['keydown', 'keyup', 'pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'click', 'contextmenu', 'wheel', 'pointermove'] as const) {
      window.addEventListener(t, (e) => this.input(e), { capture: true, passive: false });
    }
    window.setInterval(() => this.tick(), 250);
    // poll the gamepad only while one is connected (polling every frame costs time on slow machines)
    window.addEventListener('gamepadconnected', () => { if (!this.polling) { this.polling = true; requestAnimationFrame(() => this.pollPad()); } });
  }

  /** Tests: pretend nobody has touched anything for ms. */
  idleFor(ms: number) { this.lastInput = this.titleAt = Date.now() - ms; }

  /** Call whenever the title screen is shown: the idle clock starts from here. */
  titleShown() { this.titleAt = Date.now(); }

  private tick() {
    if (this.on || !this.hooks.onTitle() || document.hidden) return;
    const quiet = Date.now() - Math.max(this.lastInput, this.titleAt);
    if (this.loop ? quiet >= LOOP_MS : quiet >= IDLE_MS && this.idle && !this.reduced()) void this.start();
  }

  async start() {
    if (this.on) return;
    this.on = true; storageLock.on = true;
    const id = ++this.run;
    document.documentElement.dataset.demo = 'on';
    this.tag.hidden = !this.label;
    try {
      this.hooks.begin();
      await this.hooks.script(new DemoRun(this, id));
    } catch (e) { if (e !== STOP) throw e; }
    if (this.run === id) this.stop();
  }

  stop() {
    if (!this.on) return;
    this.on = false; this.run++;
    this.tag.hidden = true;
    delete document.documentElement.dataset.demo;
    this.hooks.end();
    if (!this.url) storageLock.on = false;
  }

  private input(e: Event) {
    if (!e.isTrusted) return; // the scripted player's own events
    const t = e.type;
    this.lastInput = Date.now();
    if (t === 'pointermove' || t === 'wheel') return; // moving the mouse only resets the idle clock
    const first = t === 'keydown' || t === 'pointerdown' || t === 'mousedown' || t === 'touchstart';
    if (first && !(e as KeyboardEvent).repeat) this.loop = false; // someone is here: stop looping
    let swallow = false;
    if (this.on && first) {
      this.stop(); swallow = true;
      if (t === 'keydown') this.swallowKey = (e as KeyboardEvent).key; else this.swallowPointer = true;
    } else if (t === 'keydown' || t === 'keyup') {
      if (this.swallowKey !== null && this.swallowKey === (e as KeyboardEvent).key) { swallow = true; if (t === 'keyup') this.swallowKey = null; }
    } else if (this.swallowPointer || Date.now() < this.swallowUntil) {
      swallow = true;
      if (t === 'pointerup' || t === 'mouseup' || t === 'touchend') { this.swallowPointer = false; this.swallowUntil = Date.now() + 80; }
    }
    if (swallow) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); }
  }

  private pollPad() {
    let down = false, any = false;
    try { for (const p of navigator.getGamepads?.() ?? []) if (p) { any = true; if (p.buttons.some((b) => b.pressed)) down = true; } } catch { /* blocked by a permissions policy */ }
    if (down) { this.lastInput = Date.now(); if (!this.padDown) { this.loop = false; if (this.on) this.stop(); } }
    this.padDown = down;
    if (any) requestAnimationFrame(() => this.pollPad()); else { this.polling = false; this.padDown = false; }
  }
}

/** A believable typing pace: 60 to 150 ms a key, a little longer after a space or a slash. */
export function keyDelay(ch: string, rand: () => number = Math.random) {
  return 60 + rand() * 90 + (ch === ' ' ? 90 : ch === '/' ? 40 : 0);
}

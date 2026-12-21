// Command Quest: entry point. Screens: title → game (levels) | practice; settings, help and pause as modals.
// Hash options for checks: #fast=1 (quick walks and cards), #theme=light|dark, #q=low, #attract=0 (no idle demo).
import './ui/style.css';
import { applyEdition } from './brand.ts';
import { Stage } from './render/stage.ts';
import { World } from './render/world.ts';
import { Audio } from './audio/audio.ts';
import { Game } from './game/game.ts';
import { titleScreen, modal, settingsBody, helpBody, learnedBody, Practice } from './ui/screens.ts';
import { h, clear } from './ui/dom.ts';
import { loadSettings, saveSettings, loadProgress, saveProgress, worldOpen, WORLD_IDS, type Settings } from './store.ts';
import { Attract, keyDelay, type DemoRun } from './demo.ts';
import { WORLDS } from './game/worlds.ts';

const hash = new URLSearchParams(location.hash.slice(1));
const FAST = hash.get('fast') === '1';
const settings: Settings = loadSettings();
if (hash.get('q') === 'low') settings.lowGraphics = true;
if (hash.get('theme') === 'light' || hash.get('theme') === 'dark') settings.theme = hash.get('theme') as 'light' | 'dark';
let progress = loadProgress();
// #world=N (tests): open worlds 1..N and pick N
const hashWorld = Number(hash.get('world'));
if (hashWorld >= 1 && hashWorld <= WORLDS.length) {
  for (let i = 0; i < hashWorld - 1; i++) { progress.worlds[WORLD_IDS[i]].done.easy = true; progress.worlds[WORLD_IDS[i]].done.expert = true; }
  progress.current = WORLD_IDS[hashWorld - 1];
}
applyEdition();
const media = window.matchMedia('(prefers-color-scheme: dark)');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLDivElement;
const stage = new Stage(canvas, settings.lowGraphics);
const world = new World(stage);
world.reducedMotion = reduced.matches;
world.fx.reduced = reduced.matches;
stage.setView(world);
if (FAST) world.walkSpeed = 22;
const audio = new Audio();
/** the world picked on the title (and being played) */
let worldIdx = Math.max(0, WORLD_IDS.indexOf(progress.current));
if (!worldOpen(progress, worldIdx, settings.mode)) worldIdx = 0;
function setWorld(i: number) {
  worldIdx = i;
  progress.current = WORLD_IDS[i]; saveProgress(progress);
  world.setWorld(WORLD_IDS[i]);
  audio.setWorld(WORLD_IDS[i]);
}
setWorld(worldIdx);

type Screen = 'title' | 'game' | 'practice';
let screen: Screen = 'title';
let modalEl: HTMLElement | null = null;
let practice: Practice | null = null;

function isDark() { return settings.theme === 'dark' || (settings.theme === 'auto' && media.matches); }
function applySettings() {
  document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';
  world.setTheme(isDark());
  stage.setLow(settings.lowGraphics);
  audio.setVolumes(settings.music, settings.sound);
}
media.addEventListener('change', applySettings);
applySettings();

const game = new Game(world, audio, {
  settings: () => settings,
  progress: () => progress,
  saveProgress: (p) => { progress = p; saveProgress(p); },
  toTitle: () => showTitle(),
  openPause: () => openPause(),
  setWorld: (i) => setWorld(i),
  fast: FAST,
  seed: hash.get('seed') ? Number(hash.get('seed')) : undefined,
});

const screenEl = h('div', { style: 'position:absolute;inset:0;pointer-events:none' });
ui.append(screenEl);
const setScreen = (el: HTMLElement | null) => { clear(screenEl); if (el) { el.style.pointerEvents = 'auto'; screenEl.append(el); } };

function showTitle() {
  attract?.titleShown();
  closeModal();
  game.stop(); practice = null;
  screen = 'title';
  world.setMode('title');
  world.placeHero(world.levelStartU(0));
  game.root.remove();
  if (!worldOpen(progress, worldIdx, settings.mode)) setWorld(0);
  const t = titleScreen({
    settings, progress, world: worldIdx,
    onWorld: (i) => { setWorld(i); showTitle(); (document.getElementById(`ez-world-${i + 1}`) as HTMLElement | null)?.focus(); },
    onPlay: (i) => startGame(i),
    onFinal: () => startFinal(),
    onLearned: () => openModal(modal("What you've learned", learnedBody(), closeModal)),
    onPractice: () => showPractice(),
    onSettings: () => openSettings(),
    onHelp: () => openModal(modal('How to play', helpBody(), closeModal)),
    onMode: (m) => { settings.mode = m; saveSettings(settings); showTitle(); (document.querySelector('.modepill [aria-pressed="true"]') as HTMLElement | null)?.focus(); },
  });
  setScreen(t);
  if (!document.querySelector('.modepill :focus, .worlds :focus')) (t.querySelector('#ez-play') as HTMLElement | null)?.focus({ preventScroll: true });
}

function startGame(level: number) {
  audio.start();
  closeModal();
  setScreen(null);
  screen = 'game';
  ui.append(game.root);
  game.startLevel(level, { fresh: true, world: worldIdx });
}

function startFinal() {
  audio.start();
  closeModal();
  setScreen(null);
  screen = 'game';
  ui.append(game.root);
  game.startFinal();
}

function showPractice() {
  audio.start();
  closeModal();
  game.stop(); game.root.remove();
  screen = 'practice';
  world.setMode('practice');
  practice = new Practice(() => showTitle(), () => settings, (n) => audio.play(n), worldIdx);
  setScreen(practice.el);
  practice.focus();
}

function openModal(el: HTMLElement) { closeModal(); modalEl = el; ui.append(el); }
function closeModal() { modalEl?.remove(); modalEl = null; }

function openSettings(back?: () => void) {
  openModal(modal('Settings', settingsBody(settings, (s) => { Object.assign(settings, s); saveSettings(settings); applySettings(); }), () => { closeModal(); if (back) back(); else if (screen === 'title') showTitle(); }));
}

function openPause() {
  if (screen !== 'game' || modalEl) return;
  game.setPaused(true); stage.paused = true;
  const resume = () => { closeModal(); stage.paused = false; game.setPaused(false); };
  const body = [
    h('p', {}, 'The clock is stopped.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => { closeModal(); stage.paused = false; game.setPaused(false); if (game.final) game.startFinal({ retry: true }); else game.startLevel(game.levelIdx, { retry: true }); } }, game.final ? 'Restart the final' : 'Restart level'),
      h('button', { class: 'btn', onclick: () => openModal(modal('How to play', helpBody(), () => openPause2(), 'Back')) }, 'How to play'),
      h('button', { class: 'btn', onclick: () => openModal(modal("What you've learned", learnedBody(), () => openPause2(), 'Back')) }, "What you've learned"),
      h('button', { class: 'btn', onclick: () => openSettings(() => openPause2()) }, 'Settings'),
      h('button', { class: 'btn', id: 'ez-quit', onclick: () => { closeModal(); stage.paused = false; game.setPaused(false); game.endRun(); } }, 'Quit to title')),
  ];
  const openPause2 = () => { closeModal(); openPause(); };
  openModal(modal('Paused', body, resume, 'Resume'));
  game.setPaused(true); stage.paused = true;
}

// global keys
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Shift' && e.key !== 'Alt' && e.key !== 'Control') audio.start();
  if (modalEl) {
    if (e.key === 'Escape') { e.preventDefault(); (modalEl.querySelector('.card > .row:last-child .btn.primary') as HTMLButtonElement | null)?.click(); }
    return;
  }
  if (screen === 'game') {
    if (e.key === 'Escape') { e.preventDefault(); openPause(); return; }
    game.onGlobalKey(e);
  } else if (screen === 'title') {
    if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); (document.getElementById('ez-play') as HTMLButtonElement | null)?.click(); }
  } else if (screen === 'practice' && e.key === 'Escape') showTitle();
});
window.addEventListener('pointerdown', () => audio.start(), { once: false });
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'game' && game.phase === 'combat') openPause(); });

// ------------------------------------------------------------------ attract mode (see demo.ts)
// The scripted player: World 1, Folder Row, on Expert timers. It reads each goal, then types the
// standard answer (the first one the judge accepts) at a human pace and presses Enter.
let demoSaved: { settings: string; progress: string; world: number } | null = null;
async function demoScript(run: DemoRun) {
  const t0 = performance.now();
  let kills = 0, last = '';
  await run.wait(2200);
  if (game.phase === 'intro') (game.root.querySelector('.scrim .btn.primary') as HTMLButtonElement | null)?.click();
  while (kills < 5 && performance.now() - t0 < 42000) {
    await run.until(() => (game.phase === 'combat' && !!document.querySelector('.combat.up')) || game.phase === 'done' || game.phase === 'world', 60000); // a slow machine walks slowly
    if (game.phase !== 'combat') break;
    const key = `${game.enemyIdx}:${game.roundIdx}:${game.chIdx}`;
    if (key === last) { await run.wait(120); continue; }
    last = key;
    await run.wait(550 + Math.random() * 350); // read the goal
    const answer = game.challenge.answers[0];
    game.term.set('');
    for (const ch of answer) {
      game.term.input.value += ch;
      game.term.input.dispatchEvent(new InputEvent('input', { data: ch, inputType: 'insertText' }));
      await run.wait(keyDelay(ch));
    }
    await run.wait(260);
    game.submit(game.term.value);
    if ((game.phase as string) === 'kill') { kills++; await run.until(() => game.phase !== 'kill', 8000); }
  }
  await run.wait(1800);
}
const attract = new Attract({
  onTitle: () => screen === 'title' && !modalEl,
  begin: () => {
    demoSaved = { settings: JSON.stringify(settings), progress: JSON.stringify(progress), world: worldIdx };
    settings.mode = 'expert';
    audio.setVolumes(0, 0); // silent
    closeModal(); setScreen(null);
    screen = 'game';
    ui.append(game.root);
    game.startLevel(1, { fresh: true, world: 0 });
  },
  script: demoScript,
  end: () => {
    if (demoSaved) {
      Object.assign(settings, JSON.parse(demoSaved.settings)); progress = JSON.parse(demoSaved.progress);
      worldIdx = demoSaved.world; world.setWorld(WORLD_IDS[worldIdx]); audio.setWorld(WORLD_IDS[worldIdx]); // as it was, without saving
      demoSaved = null;
    }
    applySettings();
    showTitle();
  },
}, () => reduced.matches, undefined, hash.get('attract') !== '0');

stage.onFrame = (dt) => { if (!stage.paused) game.update(dt * stage.timeScale); };
showTitle();

// Test hook (read-only views plus a few helpers for the automated checks). Only for automated browsers
// (navigator.webdriver): players can't use it to read answers or add time.
declare global { interface Window { __ez: unknown } }
if (navigator.webdriver) window.__ez = {
  get frames() { return stage.frames; },
  get screen() { return screen; },
  get phase() { return game.phase; },
  get level() { return game.levelIdx; },
  get world() { return worldIdx + 1; },
  get island() { return world.worldId; },
  get enemy() { return game.enemyIdx; },
  get round() { return game.roundIdx; },
  get step() { return game.chIdx; },
  get timeLeft() { return game.timeLeft; },
  get timeTotal() { return game.timeTotal; },
  get inv() { return { ...game.inv }; },
  get mode() { return settings.mode; },
  get demo() { return { on: attract.on, run: attract.run, loop: attract.loop }; },
  demoIdle(ms: number) { attract.idleFor(ms); },
  get audio() { return audio.running; },
  get quality() { return stage.quality; },
  get settled() { return world.settled && !!document.querySelector('.combat.up') && getComputedStyle(document.querySelector('.combat')!).transform === 'matrix(1, 0, 0, 1, 0, 0)'; },
  get theme() { return document.documentElement.dataset.theme; },
  get edition() { return document.documentElement.dataset.edition; },
  get cwd() { return game.shell?.cwd; },
  get toast() { return game.toastText; },
  get layer() { return game.layerText; },
  get tag() { return game.phase === 'idle' || !game.plan.length ? null : game.encounter?.tag ?? null; },
  get plan() { return game.plan.length; },
  get attempt() { return game.attempt; },
  get final() { return game.final; },
  get help() { return (document.querySelector('.combat .help') as HTMLElement | null)?.textContent ?? ''; },
  get ghost() { return (document.querySelector('.combat .ghost') as HTMLElement | null)?.textContent ?? ''; },
  challenge() { const c = game.phase === 'combat' || game.phase === 'between' ? game.challenge : null; return c && { id: c.id, prompt: c.prompt, answers: [...c.answers], pattern: c.pattern }; },
  setTimeLeft(s: number) { game.timeLeft = s; },
  give(k: 'coffee' | 'tab' | 'man' | 'sudo', n = 1) { game.inv[k] += n; game.renderHud(); },
};

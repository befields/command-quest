// Settings and progress, kept in localStorage (never sent anywhere).

export type Mode = 'easy' | 'expert';
export type Theme = 'auto' | 'light' | 'dark';

export interface Settings {
  mode: Mode;
  lowGraphics: boolean;
  theme: Theme;
  music: number; // 0..1
  sound: number; // 0..1
}

export interface WorldProgress {
  /** Highest level index unlocked, per mode. */
  unlocked: Record<Mode, number>;
  /** Boss beaten, per mode. */
  done: Record<Mode, boolean>;
}

export interface Progress {
  /** per world id (w1 … w5) */
  worlds: Record<string, WorldProgress>;
  /** Best clear time in seconds per level id and mode. */
  best: Record<string, number>;
  /** The world picked on the title screen. */
  current: string;
}

export const WORLD_IDS = ['w1', 'w2', 'w3', 'w4', 'w5'];

const KEY_SETTINGS = 'command-quest.settings';
const KEY_PROGRESS = 'command-quest.progress';
export const MODE_KEY = 'command-quest.mode';

const DEFAULTS: Settings = { mode: 'easy', lowGraphics: false, theme: 'auto', music: 0.6, sound: 0.8 };

/** A saved object, or {} for anything else (missing, corrupt, or a hand-edited null, array or number). */
function read<T>(key: string): Partial<T> {
  try {
    const v = localStorage.getItem(key);
    const o: unknown = v ? JSON.parse(v) : {};
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Partial<T>) : {};
  } catch { return {}; }
}
/** On while the attract demo runs (and on a ?demo=1 page): nothing is saved. */
export const storageLock = { on: false };
function write(key: string, v: unknown) { if (storageLock.on) return; try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } }

export function loadSettings(): Settings {
  const s = { ...DEFAULTS, ...read<Settings>(KEY_SETTINGS) };
  // Expert is stored on its own key too, so it survives a settings reset.
  try { const m = localStorage.getItem(MODE_KEY); if (m === 'easy' || m === 'expert') s.mode = m; } catch { /* none */ }
  if (s.mode !== 'easy' && s.mode !== 'expert') s.mode = 'easy';
  if (!['auto', 'light', 'dark'].includes(s.theme)) s.theme = 'auto';
  s.music = clamp01(s.music); s.sound = clamp01(s.sound);
  s.lowGraphics = s.lowGraphics === true;
  return s;
}
export function saveSettings(s: Settings) {
  write(KEY_SETTINGS, s);
  if (storageLock.on) return;
  try { localStorage.setItem(MODE_KEY, s.mode); } catch { /* none */ }
}

export function loadProgress(): Progress {
  const p = read<Progress & { unlocked?: Record<Mode, number>; worldDone?: Record<Mode, boolean> }>(KEY_PROGRESS);
  const worlds: Record<string, WorldProgress> = {};
  for (const id of WORLD_IDS) {
    // progress saved before there were five worlds belongs to World 1
    const w = (p.worlds && typeof p.worlds === 'object' ? p.worlds[id] : undefined) ?? (id === 'w1' && p.unlocked ? { unlocked: p.unlocked, done: p.worldDone ?? { easy: false, expert: false } } : undefined);
    worlds[id] = { unlocked: { easy: num(w?.unlocked?.easy), expert: num(w?.unlocked?.expert) }, done: { easy: !!w?.done?.easy, expert: !!w?.done?.expert } };
  }
  return {
    worlds,
    best: typeof p.best === 'object' && p.best ? Object.fromEntries(Object.entries(p.best).filter(([, v]) => typeof v === 'number' && isFinite(v) && v > 0)) : {},
    current: typeof p.current === 'string' && WORLD_IDS.includes(p.current) ? p.current : 'w1',
  };
}
/** Is world i (0-based) open in this mode? World 1 always is; the rest after the one before is cleared. */
export function worldOpen(p: Progress, i: number, mode: Mode): boolean { return i === 0 || !!p.worlds[WORLD_IDS[i - 1]]?.done[mode]; }
export function saveProgress(p: Progress) { write(KEY_PROGRESS, p); }

const clamp01 = (n: unknown) => (typeof n === 'number' && isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.6);
const num = (n: unknown) => (typeof n === 'number' && isFinite(n) ? Math.max(0, Math.min(3, Math.floor(n))) : 0);

// ------------------------------------------------------------------ what you've learned
/** Every command you have beaten an enemy with: the form you typed and the line that explains it. */
export interface LearnedEntry { w: string; form: string; text: string; n: number }
const KEY_LEARNED = 'command-quest.learned';
export function loadLearned(): Record<string, LearnedEntry> {
  const raw = read<Record<string, LearnedEntry>>(KEY_LEARNED);
  const out: Record<string, LearnedEntry> = {};
  for (const [id, e] of Object.entries(raw)) if (e && typeof e.form === 'string' && typeof e.text === 'string' && typeof e.w === 'string') out[id] = { w: e.w, form: e.form.slice(0, 200), text: e.text.slice(0, 400), n: num1(e.n) };
  return out;
}
export function addLearned(id: string, w: string, form: string, text: string) {
  const all = loadLearned();
  all[id] = { w, form, text, n: (all[id]?.n ?? 0) + 1 };
  write(KEY_LEARNED, all);
}
const num1 = (n: unknown) => (typeof n === 'number' && isFinite(n) ? Math.max(1, Math.floor(n)) : 1);

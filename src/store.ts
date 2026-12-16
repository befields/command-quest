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

export interface Progress {
  /** Highest level index unlocked, per mode. */
  unlocked: Record<Mode, number>;
  /** Best clear time in seconds per level id and mode. */
  best: Record<string, number>;
  worldDone: Record<Mode, boolean>;
}

const KEY_SETTINGS = 'command-quest.settings';
const KEY_PROGRESS = 'command-quest.progress';
export const MODE_KEY = 'command-quest.mode';

const DEFAULTS: Settings = { mode: 'easy', lowGraphics: false, theme: 'auto', music: 0.6, sound: 0.8 };

function read<T>(key: string): Partial<T> {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as Partial<T>) : {}; } catch { return {}; }
}
function write(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } }

export function loadSettings(): Settings {
  const s = { ...DEFAULTS, ...read<Settings>(KEY_SETTINGS) };
  // Expert is stored on its own key too, so it survives a settings reset.
  try { const m = localStorage.getItem(MODE_KEY); if (m === 'easy' || m === 'expert') s.mode = m; } catch { /* none */ }
  if (s.mode !== 'easy' && s.mode !== 'expert') s.mode = 'easy';
  if (!['auto', 'light', 'dark'].includes(s.theme)) s.theme = 'auto';
  s.music = clamp01(s.music); s.sound = clamp01(s.sound);
  return s;
}
export function saveSettings(s: Settings) {
  write(KEY_SETTINGS, s);
  try { localStorage.setItem(MODE_KEY, s.mode); } catch { /* none */ }
}

export function loadProgress(): Progress {
  const p = read<Progress>(KEY_PROGRESS);
  return {
    unlocked: { easy: num(p.unlocked?.easy), expert: num(p.unlocked?.expert) },
    best: typeof p.best === 'object' && p.best ? Object.fromEntries(Object.entries(p.best).filter(([, v]) => typeof v === 'number')) : {},
    worldDone: { easy: !!p.worldDone?.easy, expert: !!p.worldDone?.expert },
  };
}
export function saveProgress(p: Progress) { write(KEY_PROGRESS, p); }

const clamp01 = (n: unknown) => (typeof n === 'number' && isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.6);
const num = (n: unknown) => (typeof n === 'number' && isFinite(n) ? Math.max(0, Math.min(3, Math.floor(n))) : 0);

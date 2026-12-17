// Retries that test understanding, not memory: a level played again gets other file names (its
// `vary` table) and swaps independent enemies around (its `shuffle` groups). Variant 0 with no shuffle
// is the level exactly as written, so a first attempt is always the same.
// Also: the state a challenge is asked in (for comebacks, review rounds and the Expert final), and a
// small seeded random generator so tests can fix the order with #seed=N.
import { Shell } from '../shell/shell.ts';
import { judge } from '../shell/judge.ts';
import type { FsSpec } from '../shell/fs.ts';
import type { Challenge, Enemy, Level } from './types.ts';

export type Rng = () => number;
/** mulberry32: a tiny seeded generator. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A name as a grep pattern: backslashes and dots escaped. */
const escapeDots = (s: string) => s.replace(/[\\.]/g, '\\$&');
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A function that swaps every name in the table for its alternative number k (whole names only). */
export function renamer(vary: Record<string, string[]> | undefined, k: number): (s: string) => string {
  if (!vary || k === 0) return (s) => s;
  const map = new Map<string, string>();
  for (const [name, alts] of Object.entries(vary)) {
    const to = alts[k % alts.length];
    if (to === name) continue;
    map.set(name, to);
    // the same name written as a grep pattern with escaped dots (old\.example\.lab)
    if (name.includes('.')) map.set(escapeDots(name), escapeDots(to));
  }
  if (!map.size) return (s) => s;
  const keys = [...map.keys()].sort((a, b) => b.length - a.length);
  // a name is whole when no letter, digit, _, - or . sits right before it, and no letter, digit, _ or - right after it;
  // a <placeholder> in a pattern is never a name
  const re = new RegExp(`(?<![A-Za-z0-9_.<-])(${keys.map(esc).join('|')})(?![A-Za-z0-9_>-])`, 'g');
  return (s) => s.replace(re, (m) => map.get(m) ?? m);
}

/** How many variants a level has (1 when nothing varies). */
export const variantCount = (level: Level) => Math.max(1, ...Object.values(level.vary ?? {}).map((a) => a.length));

function renameChallenge(c: Challenge, r: (s: string) => string): Challenge {
  return { ...c, prompt: r(c.prompt), answers: c.answers.map(r), pattern: r(c.pattern), explain: r(c.explain) };
}

/** The level with names from variant k, and its shuffle groups permuted by `random` (none when left out). */
export function variantLevel(level: Level, k: number, random?: Rng): Level {
  const r = renamer(level.vary, k);
  const fs: FsSpec = {};
  for (const [p, v] of Object.entries(level.fs)) fs[r(p)] = v === null ? null : typeof v === 'string' ? r(v) : { ...v, ...(v.content !== undefined ? { content: r(v.content) } : {}) };
  const enemies: Enemy[] = level.enemies.map((e) => ({ ...e, blurb: r(e.blurb), rounds: e.rounds.map((round) => round.map((c) => renameChallenge(c, r))) }));
  if (random) {
    for (const group of level.shuffle ?? []) {
      const picked = group.map((i) => enemies[i]);
      for (let i = picked.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [picked[i], picked[j]] = [picked[j], picked[i]]; }
      group.forEach((pos, i) => { enemies[pos] = picked[i]; });
    }
  }
  return { ...level, fs, cwd: r(level.cwd), enemies };
}

/** The shell just before challenge `id` is asked: the level's start with every earlier reference answer run. */
export function stateBefore(level: Level, id: string): { shell: Shell; challenge: Challenge; enemy: Enemy } {
  let s = Shell.fromSpec(level.fs, level.cwd, level.system);
  for (const enemy of level.enemies) for (const round of enemy.rounds) for (const c of round) {
    if (c.id === id) return { shell: s, challenge: c, enemy };
    s = judge(s, c.answers[0], c.goal, c.answers[0]).expected;
  }
  throw new Error(`no challenge ${id} in ${level.id}`);
}

/** The forms shown after a second miss: the standard ones only. */
export const shownAnswers = (c: Challenge) => c.answers.slice(0, c.shown ?? 2);

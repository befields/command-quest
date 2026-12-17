// The shapes every world is written in: challenges judged by src/shell/judge.ts, enemies that ask
// them, levels that walk one stretch of the island, and the world itself.
import type { FsSpec } from '../shell/fs.ts';
import type { Goal } from '../shell/judge.ts';
import type { SystemSpec } from '../shell/system.ts';

export type Tier = 1 | 2 | 3 | 4;
/** An enemy model: World 1's are built in src/render/actors.ts, later worlds' in src/render/enemies-wN.ts. */
export type EnemyKind = string;
export type PowerKind = 'coffee' | 'tab' | 'man' | 'sudo';

export interface Challenge {
  id: string;
  tier: Tier;
  /** What the player reads. Tier 1: "Type: pwd". Tier 2: "bash: list files". Tier 3/4: the goal. */
  prompt: string;
  /** Accepted answers; the first is the reference the judge compares against. Others are examples shown after a death. */
  answers: string[];
  goal: Goal;
  /** Syntax pattern shown faintly in Easy mode and by the man page power-up. */
  pattern: string;
  /** One line shown after a kill. */
  explain: string;
  /** The man page NAME line(s) shown after a death. */
  man: string[];
  /** Command names this challenge uses (Tab completion, typing feedback). */
  commands: string[];
  /** How many of `answers` (from the first) are standard forms worth showing after a second miss. Default 2. */
  shown?: number;
}

export interface Enemy {
  kind: EnemyKind;
  name: string;
  /** What real problem it stands for. */
  blurb: string;
  /** One challenge, or several in a row on one timer (the boss). */
  rounds: Challenge[][];
}

export interface Level {
  id: string;
  name: string;
  subtitle: string;
  /** Base seconds per command in Expert; long commands get a little more; Easy multiplies by EASY_FACTOR. */
  seconds: number;
  fs: FsSpec;
  cwd: string;
  /** Services and packages (World 5). */
  system?: SystemSpec;
  enemies: Enemy[];
  /** Power-ups lying on the path before enemy i. */
  pickups: { before: number; kind: PowerKind }[];
  boss?: boolean;
  /** Names that change on a retry (variant k uses alternative k % length; index 0 is the name as written).
   *  Applied everywhere: paths, file contents, prompts, answers, explanations. */
  vary?: Record<string, string[]>;
  /** Groups of enemy positions whose enemies may swap places on a retry (they don't depend on each other). */
  shuffle?: number[][];
}

export interface WorldDef {
  n: number;
  id: string;
  name: string;
  /** What the world teaches, in a few words. */
  skill: string;
  /** One sentence for the title screen. */
  tagline: string;
  levels: Level[];
  /** man page NAME lines for the commands this world uses */
  man: Record<string, string>;
  /** The world-clear card. */
  clear: { title: string; text: string };
  /** Two or three objectives, shown on the title and the world's first level card (README "What you'll learn"). */
  learn: string[];
  /** "You can now…" lines for the end screen, each shown when the run used one of its commands. */
  canNow: { cmds: string[]; text: string }[];
  /** The cheat sheet on the world-clear card: a standard form and what it does. */
  cheat: [string, string][];
  /** The Practice room's free shell. */
  free: { hint: string; note: string };
}

export const EASY_FACTOR = 1.75;
export const TIMER = { start: 8, floor: 4 };
/** Characters a reference answer may have before it earns extra time, and seconds per extra character. */
export const LONG = { chars: 16, perChar: 0.22 };

/** Seconds on the clock for one round: a number of commands, or the round's challenges (long commands get more). */
export function roundSeconds(level: Level, round: number | Challenge[], easy: boolean): number {
  const per = Math.max(TIMER.floor, level.seconds);
  const base = typeof round === 'number' ? per * round
    : round.reduce((s, c) => s + per + Math.max(0, c.answers[0].length - LONG.chars) * LONG.perChar, 0);
  return Math.round((easy ? base * EASY_FACTOR : base) * 10) / 10;
}

/** The command names in a command line, sudo and what it runs included. */
export function commandsIn(line: string): string[] {
  const out: string[] = [];
  for (const seg of line.split(/\s*(?:&&|\|\||;|\|)\s*/)) {
    const words = seg.trim().split(/\s+/).filter((w) => !/^\d?>|^</.test(w));
    let i = 0;
    while (words[i] === 'sudo') { out.push('sudo'); i++; if (words[i] === '-u') i += 2; }
    if (words[i]) out.push(words[i]);
  }
  return [...new Set(out)];
}

/** A challenge builder for one world: fills in the commands and their man lines. */
export function challengeMaker(man: Record<string, string>) {
  return (c: Omit<Challenge, 'man' | 'commands'> & { commands?: string[] }): Challenge => {
    const commands = c.commands ?? commandsIn(c.answers[0]);
    return { ...c, commands, man: commands.map((k) => man[k]).filter(Boolean) };
  };
}

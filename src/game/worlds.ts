// The five worlds of Command Quest, in order: one place per skill. Each world unlocks when the one
// before it is cleared (in the same mode).
import type { WorldDef, Level, Challenge } from './types.ts';
import { WORLD1 } from './world1.ts';
import { WORLD2 } from './world2.ts';
import { WORLD3 } from './world3.ts';
import { WORLD4 } from './world4.ts';
import { WORLD5 } from './world5.ts';

export const WORLDS: WorldDef[] = [WORLD1, WORLD2, WORLD3, WORLD4, WORLD5];

export const worldById = (id: string) => WORLDS.find((w) => w.id === id) ?? WORLDS[0];

/** Practice room list: every challenge with its world, level, enemy and position. */
export function allChallenges(): { world: WorldDef; level: Level; enemy: number; round: number; index: number; c: Challenge }[] {
  const out: { world: WorldDef; level: Level; enemy: number; round: number; index: number; c: Challenge }[] = [];
  for (const world of WORLDS) for (const level of world.levels) level.enemies.forEach((e, ei) => e.rounds.forEach((r, ri) => r.forEach((c, ci) => out.push({ world, level, enemy: ei, round: ri, index: ci, c }))));
  return out;
}

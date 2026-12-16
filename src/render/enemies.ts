// Enemy models for Worlds 2-5. World 1's are in actors.ts. Each world adds its own in
// enemies-wN.ts: a builder per enemy kind that adds rounded toy shapes to ctx.inner (the model faces
// +Z, stands on y = 0, about 1-1.6 units tall; a boss about twice that) and sets ctx.height (the
// height of its face, for aiming).
import type * as THREE from 'three';
import { ENEMIES_W2 } from './enemies-w2.ts';
import { ENEMIES_W3 } from './enemies-w3.ts';
import { ENEMIES_W4 } from './enemies-w4.ts';
import { ENEMIES_W5 } from './enemies-w5.ts';

export interface EnemyCtx {
  /** add the model's meshes here */
  inner: THREE.Group;
  /** a material that flashes white when hit: M(colour, roughness, extra material params) */
  M: (c: string, rough?: number, extra?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial;
  /** a pair of cartoon eyes: eyes(spread from the middle, eye radius, y, z) */
  eyes: (size: number, spacing: number, y: number, z: number) => THREE.Object3D;
  /** World 1's ghost body in a colour: ghostBody(colour, opacity, size) */
  ghostBody: (c: string, opacity: number, size?: number) => void;
  /** per-frame idle animations: idle.push((t) => { … }) */
  idle: ((t: number) => void)[];
  /** face height for aiming hits */
  height: number;
  /** hover amplitude (0 = stands on the ground) */
  float: number;
  /** sway speed (0 = a slow gentle sway) */
  spin: number;
  /** a boss: it spawns a little further down the path */
  big: boolean;
}
export type EnemyBuilder = (ctx: EnemyCtx) => void;

export const ENEMY_BUILDERS: Record<string, EnemyBuilder> = { ...ENEMIES_W2, ...ENEMIES_W3, ...ENEMIES_W4, ...ENEMIES_W5 };

// What a world's island looks like: colours, sky, the houses along the path and everything else
// scattered around. One file per world (theme-w1.ts … theme-w5.ts); this file holds the shapes.
import type * as THREE from 'three';

export interface SkyPreset {
  bg: string; fog: string; hemiSky: string; hemiGround: string; hemi: number;
  sun: string; sunI: number; sunPos: [number, number, number];
  /** window glow and lamp glow (0 by day, about 1-1.5 at dusk) */
  win: number; lamp: number;
}

export interface ThemeCtx {
  /** seeded random numbers in [0, 1) */
  R: () => number;
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  /** centre of the boss plaza */
  end: THREE.Vector3;
  /** is there room for something of radius r at (x, z)? (on the island, off the path, clear of the pond, plaza and houses) */
  free: (x: number, z: number, r: number) => boolean;
  distToPath: (x: number, z: number) => number;
  /** shared materials: window panes glow at dusk, lamp globes glow more at dusk */
  windows: THREE.MeshStandardMaterial;
  lamps: THREE.MeshStandardMaterial;
  houses: { x: number; z: number; r: number }[];
}

export interface TownTheme {
  id: string;
  seed: number;
  sky: { light: SkyPreset; dark: SkyPreset };
  ground: { top: string; patch: string; soil: string };
  /** three path tile colours */
  tiles: [string, string, string];
  plaza: { floor: string; ring: string };
  water: string;
  pondRim: string;
  windowGlow: string;
  lampGlow: string;
  /** how many houses stand along the path (World 1: 26) */
  houseCount: number;
  /** labels on the houses' signs */
  names: string[];
  /** the tallest house or prop near the path, in world units (World 1: 4.9); the combat camera looks over it */
  houseTop: number;
  /** one house at (x, z) facing the path (rotation `face`); footprint radius about 1.6 */
  house(ctx: ThemeCtx, name: string, x: number, z: number, face: number): THREE.Object3D;
  /** trees, lamps, props, landmarks: anything else, placed with ctx.free so nothing blocks the path */
  scatter(ctx: ThemeCtx): void;
  update?(t: number): void;
}

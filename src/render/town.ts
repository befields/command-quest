// The island every world is built on: a toy diorama with a winding cobble path, a boss plaza at
// the end and a pond. What stands along the path (houses, trees, props, landmarks), the colours and
// the sky come from the world's theme (src/render/theme-wN.ts). Seeded, so it never changes.
import * as THREE from 'three';
import { rng, toy, rbox, cyl, mesh } from './util.ts';
import type { TownTheme, ThemeCtx } from './theme.ts';

export const PATH_POINTS: [number, number][] = [
  [-25, 15], [-18, 16.5], [-11, 12], [-12, 4], [-18, -2], [-14, -10], [-5, -11], [1, -4], [-1, 5], [5, 12], [13, 11.5], [16, 4], [12, -4], [16, -11], [24, -11],
];
/** Each level walks one stretch of the path (fractions of its length). */
export const LEVEL_SPANS: [number, number][] = [[0.0, 0.26], [0.26, 0.52], [0.52, 0.8], [0.8, 0.985]];
/** The pond's centre; themes keep clear of it. */
export const POND = { x: -2, z: 13.5, r: 3.6 };

export interface Town {
  group: THREE.Group;
  theme: TownTheme;
  curve: THREE.CatmullRomCurve3;
  /** Window materials: lit at dusk. */
  windows: THREE.MeshStandardMaterial;
  lamps: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  /** house centers and radii, so the combat camera can keep them out of the way */
  houses: { x: number; z: number; r: number }[];
  /** the tallest thing near the path (the combat camera looks over it) */
  houseTop: number;
  update(t: number): void;
  dispose(): void;
}

export function buildTown(theme: TownTheme): Town {
  const group = new THREE.Group();
  const R = rng(theme.seed);
  const curve = new THREE.CatmullRomCurve3(PATH_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.5);
  const samples = curve.getSpacedPoints(400);
  const distToPath = (x: number, z: number) => { let m = Infinity; for (const p of samples) m = Math.min(m, Math.hypot(p.x - x, p.z - z)); return m; };

  // ---- the island: soil block with a top
  const grass = toy(theme.ground.top, 0.85);
  const soil = mesh(rbox(64, 3.2, 48, 1.4), toy(theme.ground.soil, 0.9), 0, -1.8, 0, false);
  const top = mesh(rbox(64.6, 0.7, 48.6, 0.34), grass, 0, -0.3, 0, false);
  soil.receiveShadow = true; top.receiveShadow = true;
  group.add(soil, top);
  const patchMat = toy(theme.ground.patch, 0.9);
  for (let i = 0; i < 26; i++) {
    const x = (R() - 0.5) * 58, z = (R() - 0.5) * 42;
    if (distToPath(x, z) < 2.5) continue;
    group.add(mesh(cyl(1.2 + R() * 2, 1.2 + R() * 2, 0.04, 24), patchMat, x, 0.06, z, false));
  }

  // ---- the path: instanced rounded tiles
  const tileGeo = rbox(0.9, 0.16, 0.9, 0.07);
  const tileMats = theme.tiles.map((c) => toy(c, 0.6));
  const along = curve.getSpacedPoints(260);
  const tiles: { x: number; z: number; r: number }[] = [];
  for (let i = 0; i < along.length; i++) {
    const p = along[i], n = along[Math.min(i + 1, along.length - 1)], q = along[Math.max(i - 1, 0)];
    const dir = new THREE.Vector3().subVectors(n, q).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    for (const off of [-0.95, 0, 0.95]) {
      const jx = (R() - 0.5) * 0.12, jz = (R() - 0.5) * 0.12;
      tiles.push({ x: p.x + side.x * off + jx, z: p.z + side.z * off + jz, r: Math.atan2(dir.x, dir.z) + (R() - 0.5) * 0.25 });
    }
  }
  tileMats.forEach((m, mi) => {
    const mine = tiles.filter((_, i) => i % 3 === mi);
    const inst = new THREE.InstancedMesh(tileGeo, m, mine.length);
    const o = new THREE.Object3D();
    mine.forEach((t, i) => { o.position.set(t.x, 0.1, t.z); o.rotation.set(0, t.r, 0); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
    inst.receiveShadow = true;
    group.add(inst);
  });

  // ---- boss plaza at the end of the path
  const end = curve.getPointAt(0.93);
  group.add(mesh(cyl(5.2, 5.4, 0.22, 48), toy(theme.plaza.floor, 0.55), end.x, 0.1, end.z, false));
  const ring = mesh(new THREE.TorusGeometry(5.3, 0.16, 10, 64), toy(theme.plaza.ring, 0.5), end.x, 0.22, end.z, false);
  ring.rotation.x = Math.PI / 2; group.add(ring);

  // ---- pond
  const water = new THREE.MeshStandardMaterial({ color: theme.water, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.92 });
  const pond = mesh(cyl(POND.r, POND.r, 0.1, 40), water, POND.x, 0.12, POND.z, false);
  pond.scale.z = 0.7; group.add(pond);
  const rim = mesh(new THREE.TorusGeometry(POND.r, 0.28, 10, 48), toy(theme.pondRim, 0.7), POND.x, 0.15, POND.z, false);
  rim.rotation.x = Math.PI / 2; rim.scale.y = 0.7; group.add(rim);
  const waterHsl = { h: 0, s: 0, l: 0 }; water.color.getHSL(waterHsl);

  // ---- houses along the path
  const windows = new THREE.MeshStandardMaterial({ color: '#3d4f6b', roughness: 0.25, emissive: new THREE.Color(theme.windowGlow), emissiveIntensity: 0 });
  const lamps = new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: new THREE.Color(theme.lampGlow), emissiveIntensity: 0.4, roughness: 0.3 });
  const houses: { x: number; z: number; r: number }[] = [];
  const free = (x: number, z: number, r: number) => Math.abs(x) < 29.5 && Math.abs(z) < 21 && distToPath(x, z) > r + 1.75 && Math.hypot(x - POND.x, z - POND.z) > 5.5 && Math.hypot(x - end.x, z - end.z) > 6.5 && houses.every((h) => Math.hypot(h.x - x, h.z - z) > h.r + r + 0.8);
  const ctx: ThemeCtx = { R, group, curve, end, free, distToPath, windows, lamps, houses };
  let nameIdx = 0;
  for (let i = 0; i < 2000 && houses.length < theme.houseCount; i++) {
    const u = R();
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    const side = R() < 0.5 ? -1 : 1;
    const dist = 3.5 + R() * 1.6;
    const x = p.x - tg.z * side * dist, z = p.z + tg.x * side * dist;
    const r = 1.6;
    if (!free(x, z, r)) continue;
    houses.push({ x, z, r });
    const face = Math.atan2(p.x - x, p.z - z); // face the path
    group.add(theme.house(ctx, theme.names[nameIdx++ % theme.names.length], x, z, face));
  }

  // ---- everything else the theme brings: trees, lamps, props, landmarks
  theme.scatter(ctx);

  return {
    group, theme, curve, windows, lamps, water, grass, houses, houseTop: theme.houseTop,
    update(t: number) { water.color.setHSL(waterHsl.h, waterHsl.s, waterHsl.l + Math.sin(t * 0.8) * 0.015); theme.update?.(t); },
    dispose() {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of mats) { (mat as THREE.MeshStandardMaterial).map?.dispose(); mat.dispose(); }
      });
    },
  };
}

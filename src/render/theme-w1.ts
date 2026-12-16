// World 1, Shell Street: stacked folder-houses named after directories, round trees, flowers,
// lamp posts, picket fences and a warm late-afternoon sky (dusk with the lamps on in dark theme).
import * as THREE from 'three';
import { toy, rbox, sphere, cyl, mesh, labelTexture } from './util.ts';
import type { TownTheme, ThemeCtx } from './theme.ts';

const FOLDER_COLORS = ['#f4c86a', '#f29a7c', '#8fd3b6', '#8cc4ef', '#c3a6ee', '#f7a8c4', '#ffd98a', '#9ee0e0'];

export const THEME_W1: TownTheme = {
  id: 'w1', seed: 20261215,
  sky: {
    light: { bg: '#f7dcc0', fog: '#f4d6b8', hemiSky: '#fff0d6', hemiGround: '#87a364', hemi: 1.05, sun: '#ffd49a', sunI: 2.5, sunPos: [-22, 26, 16], win: 0, lamp: 0.35 },
    dark: { bg: '#2a2445', fog: '#2c2648', hemiSky: '#8f86d6', hemiGround: '#3c3352', hemi: 0.62, sun: '#ff9c66', sunI: 1.55, sunPos: [-28, 14, 12], win: 1.1, lamp: 1.5 },
  },
  ground: { top: '#8cc56a', patch: '#7db85e', soil: '#a9774f' },
  tiles: ['#efe2c8', '#e4d3b3', '#f6ecd8'],
  plaza: { floor: '#eadbc0', ring: '#c9a77a' },
  water: '#6fc3e6', pondRim: '#d8cbb4', windowGlow: '#ffc46b', lampGlow: '#ffd27a',
  houseCount: 26, houseTop: 4.9,
  names: ['home', 'docs', 'photos', 'tmp', 'etc', 'var', 'bin', 'usr', 'opt', 'srv', 'mnt', 'lib', 'boot', 'dev', 'proc', 'root'],
  house: (ctx, name, x, z, face) => folderHouse(ctx.R, FOLDER_COLORS, name, ctx.windows, x, z, face),
  scatter: scatterW1,
};

function scatterW1(ctx: ThemeCtx) {
  const { R, group, free, distToPath, curve, lamps, houses } = ctx;
  // ---- trees, bushes, flowers, lamps, fences
  const trunk = toy('#9b6b47', 0.8);
  const leafMats = [toy('#5fb35f', 0.6), toy('#79c46a', 0.6), toy('#4fa66b', 0.6), toy('#9ccf5e', 0.6)];
  const trees: { x: number; z: number }[] = [];
  for (let i = 0; i < 400 && trees.length < 46; i++) {
    const x = (R() - 0.5) * 60, z = (R() - 0.5) * 44;
    if (!free(x, z, 0.9) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.2)) continue;
    trees.push({ x, z });
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const s = 0.75 + R() * 0.55;
    g.add(mesh(cyl(0.16 * s, 0.22 * s, 1.1 * s, 10), trunk, 0, 0.55 * s, 0));
    const lm = leafMats[Math.floor(R() * leafMats.length)];
    const blobs = R() < 0.5 ? [[0, 1.6, 0, 0.85], [0.35, 1.25, 0.2, 0.55], [-0.35, 1.3, -0.1, 0.6]] : [[0, 1.5, 0, 0.75], [0, 2.15, 0, 0.5]];
    for (const [bx, by, bz, br] of blobs) g.add(mesh(sphere(br * s, 18), lm, bx * s, by * s, bz * s));
    g.rotation.y = R() * Math.PI;
    group.add(g);
  }
  // flowers: instanced little spheres in soft colors
  const flowerColors = ['#ff9eb8', '#ffe27a', '#ffffff', '#c7a6ff', '#ff8f70'];
  flowerColors.forEach((c, ci) => {
    const pts: [number, number][] = [];
    for (let i = 0; i < 400 && pts.length < 34; i++) {
      const x = (R() - 0.5) * 60, z = (R() - 0.5) * 44;
      const d = distToPath(x, z);
      if (d < 1.8 || d > 5 || !free(x, z, -1.2)) continue;
      pts.push([x, z]);
    }
    const inst = new THREE.InstancedMesh(sphere(0.13, 10), toy(c, 0.5), pts.length);
    const o = new THREE.Object3D();
    pts.forEach(([x, z], i) => { o.position.set(x, 0.2, z); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
    inst.castShadow = false; void ci;
    group.add(inst);
  });
  // lamp posts every so often along the path
  const post = toy('#4a4560', 0.5);
  for (let u = 0.03; u < 0.97; u += 0.065) {
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    const side = Math.round(u * 100) % 2 ? 1 : -1;
    const x = p.x - tg.z * side * 1.9, z = p.z + tg.x * side * 1.9;
    const g = new THREE.Group(); g.position.set(x, 0, z);
    g.add(mesh(cyl(0.07, 0.1, 2.2, 10), post, 0, 1.1, 0));
    g.add(mesh(cyl(0.22, 0.26, 0.12, 14), post, 0, 0.06, 0));
    g.add(mesh(sphere(0.26, 18), lamps, 0, 2.35, 0, false));
    g.add(mesh(cyl(0.18, 0.3, 0.14, 14), post, 0, 2.6, 0));
    group.add(g);
  }
  // little picket fences near some houses
  const fenceMat = toy('#fff7ea', 0.55);
  for (const h of houses.slice(0, 9)) {
    const a = R() * Math.PI * 2;
    for (let k = -2; k <= 2; k++) {
      const ang = a + k * 0.28;
      const x = h.x + Math.cos(ang) * (h.r + 1.1), z = h.z + Math.sin(ang) * (h.r + 1.1);
      if (distToPath(x, z) < 1.7) continue;
      group.add(mesh(rbox(0.16, 0.7, 0.1, 0.05), fenceMat, x, 0.35, z));
    }
  }
  // rocks
  const rock = toy('#c2bdb3', 0.8);
  for (let i = 0; i < 18; i++) {
    const x = (R() - 0.5) * 60, z = (R() - 0.5) * 44;
    if (!free(x, z, 0.3)) continue;
    const m = mesh(new THREE.IcosahedronGeometry(0.3 + R() * 0.35, 1), rock, x, 0.15, z);
    m.scale.y = 0.6; group.add(m);
  }

}

function folderHouse(R: () => number, colors: string[], name: string, windows: THREE.Material, x: number, z: number, face: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = face;
  const floors = 2 + (R() < 0.45 ? 1 : 0);
  let y = 0.05; let w = 2.9 + R() * 0.5, d = 2.4 + R() * 0.3;
  const doorMat = toy('#7a4e35', 0.5);
  let topColor = colors[0];
  for (let f = 0; f < floors; f++) {
    const color = colors[Math.floor(R() * colors.length)]; topColor = color;
    const h = 1.15 + R() * 0.2;
    const fl = new THREE.Group();
    fl.position.y = y; fl.rotation.y = (R() - 0.5) * 0.18;
    fl.add(mesh(rbox(w, h, d, 0.2), toy(color, 0.4), 0, h / 2, 0));
    // the folder tab on the back-left top edge
    fl.add(mesh(rbox(w * 0.36, 0.26, d * 0.5, 0.1), toy(color, 0.4), -w * 0.26, h + 0.05, -d * 0.2));
    // a paper sheet peeking out of the folder
    fl.add(mesh(rbox(w * 0.84, 0.08, d * 0.86, 0.03), toy('#fffaf0', 0.6), 0.05, h - 0.02, 0.02, false));
    // windows (and a door on the ground floor)
    const wy = h * 0.55;
    const n = f === 0 ? 1 : 2;
    for (let k = 0; k < n; k++) {
      const wx = f === 0 ? w * 0.26 : (k === 0 ? -1 : 1) * w * 0.24;
      fl.add(mesh(rbox(0.5, 0.48, 0.1, 0.06), windows, wx, wy, d / 2 + 0.02, false));
      fl.add(mesh(rbox(0.64, 0.1, 0.16, 0.04), toy('#fff7ea', 0.5), wx, wy - 0.3, d / 2 + 0.05, false));
    }
    if (f === 0) {
      fl.add(mesh(rbox(0.62, 0.92, 0.12, 0.08), doorMat, -w * 0.2, 0.46, d / 2 + 0.02, false));
      fl.add(mesh(sphere(0.05, 8), toy('#ffd56a', 0.2), -w * 0.2 + 0.2, 0.46, d / 2 + 0.1, false));
    }
    g.add(fl);
    y += h + 0.02; w *= 0.84; d *= 0.88;
  }
  // roof: an opened folder laid over like a tent
  const roofColor = new THREE.Color(topColor).multiplyScalar(0.82);
  const rw = w * 1.15, rd = d * 1.2;
  for (const s of [-1, 1]) {
    const leaf = mesh(rbox(rw * 0.62, 0.14, rd, 0.06), toy(roofColor, 0.45), s * rw * 0.25, y + 0.42, 0);
    leaf.rotation.z = -s * 0.62; g.add(leaf);
  }
  // chimney
  if (R() < 0.6) g.add(mesh(rbox(0.32, 0.7, 0.32, 0.06), toy('#d98f6c', 0.6), w * 0.25, y + 0.7, -d * 0.2));
  // sign with the directory name
  const sign = new THREE.Group(); sign.position.set(w * 0.95 + 0.2, 0, 2.1);
  sign.add(mesh(cyl(0.05, 0.05, 1.1, 8), toy('#8a5d3b', 0.7), 0, 0.55, 0));
  const board = mesh(rbox(1.1, 0.42, 0.08, 0.05), new THREE.MeshStandardMaterial({ map: labelTexture(`${name}/`, { bg: '#fff3dc', fg: '#5b3b22', border: '#c9945e' }), roughness: 0.6 }), 0, 1.05, 0);
  sign.add(board);
  g.add(sign);
  return g;
}

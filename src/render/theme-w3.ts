// World 3, Permission Peak: a snowy alpine island. Padlock-shaped huts (a shackle for a roof, a
// keyhole for a door) named after users, groups and modes; snow-tipped pines, keyhole posts and
// lanterns along a slate path; and toy mountains with a switchback trail and a flag on the summit.
// Crisp blue daylight, or a deep blue night with the hut windows lit.
import * as THREE from 'three';
import { toy, rbox, sphere, cyl, mesh, labelTexture } from './util.ts';
import type { TownTheme, ThemeCtx } from './theme.ts';
import { POND } from './town.ts';

const HUT_COLORS = ['#8cc4ef', '#b9a3e3', '#9ee0d0', '#f7a8c4', '#ffd98a', '#a9b8f5', '#f2a48a', '#c7e39a'];

export const THEME_W3: TownTheme = {
  id: 'w3', seed: 20261215 + 3,
  sky: {
    light: { bg: '#cfe6f5', fog: '#d6eaf6', hemiSky: '#f4fbff', hemiGround: '#93a6bb', hemi: 1.0, sun: '#fff1dc', sunI: 2.1, sunPos: [18, 28, 14], win: 0, lamp: 0.3 },
    dark: { bg: '#15213a', fog: '#182641', hemiSky: '#7fa3d6', hemiGround: '#2a3550', hemi: 0.6, sun: '#b9d0ff', sunI: 1.25, sunPos: [24, 18, 10], win: 1.2, lamp: 1.5 },
  },
  ground: { top: '#dde8ef', patch: '#c4d9cc', soil: '#7b8595' },
  tiles: ['#c9b79c', '#bba98d', '#d6c6ab'],
  plaza: { floor: '#c3d0de', ring: '#5c6b8a' },
  water: '#a7dcf0', pondRim: '#f4f8fb', windowGlow: '#ffcf7a', lampGlow: '#ffe2a0',
  houseCount: 22, houseTop: 4.2,
  names: ['root', 'op', 'wheel', 'rwx', '644', 'deploy', '755', 'web', 'r--', 'apache', '600', 'nginx', 'umask', 'nobody', '700', 'sudo'],
  house: (ctx, name, x, z, face) => padlockHut(ctx, name, x, z, face),
  scatter: scatterW3,
};

function scatterW3(ctx: ThemeCtx) {
  const { R, group, free, distToPath, curve, lamps, houses, end } = ctx;

  // ---- toy mountains in the biggest clear spots: snow caps, and a switchback trail up the tallest
  const room = (x: number, z: number) => Math.min(
    distToPath(x, z) - 1.75, Math.hypot(x - POND.x, z - POND.z) - 5.5, Math.hypot(x - end.x, z - end.z) - 6.5,
    31 - Math.abs(x), 23 - Math.abs(z), ...houses.map((h) => Math.hypot(h.x - x, h.z - z) - h.r - 0.8));
  const peaks: { x: number; z: number; r: number }[] = [];
  for (let k = 0; k < 3; k++) {
    let best = { x: 0, z: 0, r: 0 };
    for (let x = -29; x <= 29; x += 1) for (let z = -20; z <= 20; z += 1) {
      const r = Math.min(room(x, z), ...peaks.map((p) => Math.hypot(p.x - x, p.z - z) - p.r - 0.5));
      if (r > best.r) best = { x, z, r };
    }
    if (best.r < 2.2) break;
    best.r = Math.min(best.r, k === 0 ? 7 : 4.5);
    peaks.push(best);
  }
  const rock = toy('#8d9bb0', 0.85, { flatShading: true });
  const snowMat = toy('#f7fbff', 0.7, { flatShading: true });
  peaks.forEach((p, k) => {
    const h = p.r * (k === 0 ? 1.45 : 1.2);
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = R() * Math.PI;
    g.add(mesh(new THREE.ConeGeometry(p.r, h, 9, 1), rock, 0, h / 2, 0));
    const capH = h * 0.42;
    g.add(mesh(new THREE.ConeGeometry(p.r * 0.42 * 1.03, capH, 9, 1), snowMat, 0, h - capH / 2 + 0.02, 0));
    // a side peak leaning on the big one
    if (k === 0) g.add(mesh(new THREE.ConeGeometry(p.r * 0.55, h * 0.6, 8, 1), rock, p.r * 0.55, h * 0.3, -p.r * 0.2));
    group.add(g);
    if (k !== 0) return;
    // switchback trail: slate steps zig-zagging up the face that looks at the island's middle
    const toCentre = Math.atan2(-p.x, -p.z);
    const steps: THREE.Matrix4[] = [];
    const o = new THREE.Object3D();
    const n = 70;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const y = t * h * 0.9;
      const tri = Math.abs(((t * 4.5) % 1) * 2 - 1) * 2 - 1; // -1..1, four and a half switchbacks
      const a = toCentre + tri * 0.75;
      const rad = p.r * (1 - y / h) + 0.06;
      o.position.set(p.x + Math.sin(a) * rad, y + 0.05, p.z + Math.cos(a) * rad);
      o.rotation.set(0, a, 0); o.updateMatrix();
      steps.push(o.matrix.clone());
    }
    const inst = new THREE.InstancedMesh(rbox(0.5, 0.08, 0.36, 0.03), toy('#6b7a90', 0.7), steps.length);
    steps.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.castShadow = false; inst.receiveShadow = true;
    group.add(inst);
    // the summit flag
    group.add(mesh(cyl(0.05, 0.05, 1.3, 8), toy('#c9d3dc', 0.3), p.x, h + 0.55, p.z));
    const flag = mesh(rbox(0.8, 0.46, 0.05, 0.02), toy('#e5484d', 0.5), p.x + 0.42, h + 1.0, p.z);
    flag.rotation.y = toCentre + Math.PI / 2;
    flag.position.set(p.x + Math.sin(toCentre + Math.PI / 2) * 0.42, h + 1.0, p.z + Math.cos(toCentre + Math.PI / 2) * 0.42);
    group.add(flag);
  });

  // ---- snow-tipped pines
  const trunk = toy('#7a5a44', 0.8);
  const needles = [toy('#3f7f73', 0.7), toy('#2f6b66', 0.7), toy('#4d8f7a', 0.7)];
  const tips = toy('#f7fbff', 0.6);
  const trees: { x: number; z: number }[] = [];
  for (let i = 0; i < 500 && trees.length < 44; i++) {
    const x = (R() - 0.5) * 60, z = (R() - 0.5) * 44;
    if (!free(x, z, 0.8) || peaks.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.6) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.9)) continue;
    trees.push({ x, z });
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const s = 0.7 + R() * 0.6;
    g.add(mesh(cyl(0.12 * s, 0.16 * s, 0.6 * s, 8), trunk, 0, 0.3 * s, 0));
    const m = needles[Math.floor(R() * needles.length)];
    for (let k = 0; k < 3; k++) {
      const r = (0.85 - k * 0.22) * s, hh = (1.0 - k * 0.12) * s, y = (0.55 + k * 0.62) * s;
      g.add(mesh(new THREE.ConeGeometry(r, hh, 10), m, 0, y + hh / 2, 0));
      g.add(mesh(new THREE.ConeGeometry(r * 0.45, hh * 0.38, 10), tips, 0, y + hh - hh * 0.19 + 0.01, 0, false));
    }
    g.rotation.y = R() * Math.PI;
    group.add(g);
  }

  // ---- snowy rocks
  const stone = toy('#a3adbb', 0.85, { flatShading: true });
  for (let i = 0; i < 20; i++) {
    const x = (R() - 0.5) * 60, z = (R() - 0.5) * 44;
    if (!free(x, z, 0.4) || peaks.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.4)) continue;
    const r = 0.3 + R() * 0.35;
    const m = mesh(new THREE.IcosahedronGeometry(r, 0), stone, x, r * 0.4, z); m.scale.y = 0.7; group.add(m);
    const cap = mesh(new THREE.IcosahedronGeometry(r * 0.7, 0), snowMat, x, r * 0.75, z, false); cap.scale.y = 0.35; group.add(cap);
  }

  // ---- lanterns and keyhole posts along the path, on alternating sides
  const post = toy('#4a5568', 0.5);
  const brass = toy('#e6b955', 0.25);
  const hole = toy('#27303d', 0.4);
  let k = 0;
  for (let u = 0.03; u < 0.97; u += 0.0425, k++) {
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    const side = k % 2 ? 1 : -1;
    const x = p.x - tg.z * side * 1.9, z = p.z + tg.x * side * 1.9;
    if (Math.hypot(x - end.x, z - end.z) < 5.6) continue;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(p.x - x, p.z - z);
    if (k % 3 !== 2) {
      // lantern
      g.add(mesh(cyl(0.07, 0.1, 2.0, 10), post, 0, 1.0, 0));
      g.add(mesh(cyl(0.22, 0.26, 0.12, 12), post, 0, 0.06, 0));
      g.add(mesh(rbox(0.36, 0.42, 0.36, 0.06), lamps, 0, 2.2, 0, false));
      g.add(mesh(new THREE.ConeGeometry(0.3, 0.22, 4), post, 0, 2.52, 0).rotateY(Math.PI / 4));
      g.add(mesh(new THREE.ConeGeometry(0.2, 0.1, 4), tips, 0, 2.64, 0, false).rotateY(Math.PI / 4));
    } else {
      // keyhole post: a stubby post with a brass plate and a keyhole facing the path
      g.add(mesh(rbox(0.3, 0.9, 0.3, 0.06), post, 0, 0.45, 0));
      const plate = mesh(cyl(0.3, 0.3, 0.08, 18), brass, 0, 1.15, 0); plate.rotation.x = Math.PI / 2; g.add(plate);
      g.add(mesh(sphere(0.07, 10), hole, 0, 1.2, 0.05, false));
      g.add(mesh(new THREE.ConeGeometry(0.07, 0.18, 8), hole, 0, 1.08, 0.05, false));
      g.add(mesh(rbox(0.34, 0.08, 0.34, 0.03), tips, 0, 0.94, 0, false));
    }
    group.add(g);
  }

  // ---- little gates near some huts, each with a padlock hanging from it
  const wood = toy('#a3845c', 0.6);
  for (const h of houses.slice(0, 8)) {
    const a = R() * Math.PI * 2;
    const x = h.x + Math.cos(a) * (h.r + 1.2), z = h.z + Math.sin(a) * (h.r + 1.2);
    if (distToPath(x, z) < 2.4) continue;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = a + Math.PI / 2;
    for (const s of [-1, 1]) g.add(mesh(rbox(0.14, 1.0, 0.14, 0.04), wood, s * 0.6, 0.5, 0));
    for (const y of [0.35, 0.75]) g.add(mesh(rbox(1.1, 0.1, 0.06, 0.03), wood, 0, y, 0));
    g.add(mesh(rbox(0.22, 0.18, 0.08, 0.04), brass, 0, 0.55, 0.06));
    const sh = mesh(new THREE.TorusGeometry(0.07, 0.02, 6, 12, Math.PI), toy('#c9d3dc', 0.2), 0, 0.64, 0.06); g.add(sh);
    group.add(g);
  }

  // ---- pennant flags on posts here and there
  const flagColors = ['#e5484d', '#ffd36b', '#4f8fe0', '#6fc9b8', '#b9a3e3'];
  for (let i = 0, n = 0; i < 200 && n < 9; i++) {
    const x = (R() - 0.5) * 60, z = (R() - 0.5) * 44;
    if (!free(x, z, 0.3) || peaks.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.5)) continue;
    n++;
    group.add(mesh(cyl(0.04, 0.05, 1.6, 6), post, x, 0.8, z));
    const f = mesh(new THREE.ConeGeometry(0.22, 0.6, 3), toy(flagColors[n % flagColors.length], 0.5), x + 0.3, 1.38, z);
    f.rotation.z = Math.PI / 2; f.scale.z = 0.15; f.rotation.y = R() * Math.PI; group.add(f);
  }
}

function padlockHut(ctx: ThemeCtx, name: string, x: number, z: number, face: number): THREE.Group {
  const { R, windows } = ctx;
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = face;
  const color = HUT_COLORS[Math.floor(R() * HUT_COLORS.length)];
  const w = 2.6 + R() * 0.4, d = 2.1 + R() * 0.3, h = 1.8 + R() * 0.3;
  g.add(mesh(rbox(w + 0.3, 0.2, d + 0.3, 0.08), toy('#9aa5b5', 0.8), 0, 0.1, 0));
  g.add(mesh(rbox(w, h, d, 0.38), toy(color, 0.4), 0, 0.2 + h / 2, 0));
  // snow on top
  g.add(mesh(rbox(w * 0.96, 0.2, d * 0.96, 0.1), toy('#f7fbff', 0.6), 0, 0.2 + h + 0.04, 0));
  // the shackle roof: a steel arch, sometimes swung open (unlocked)
  const steel = toy('#c9d3dc', 0.22);
  const sr = w * 0.3;
  const top = 0.2 + h + 0.1;
  const open = R() < 0.3;
  // the shackle turns about its left leg; an open one is lifted out of the body and swung aside
  const shackle = new THREE.Group(); shackle.position.set(-sr, top + (open ? 0.3 : 0), 0); g.add(shackle);
  shackle.add(mesh(new THREE.TorusGeometry(sr, 0.15, 10, 24, Math.PI), steel, sr, 0.25, 0));
  for (const s of [0, 2]) shackle.add(mesh(cyl(0.15, 0.15, 0.6, 12), steel, s * sr, -0.05, 0));
  if (open) shackle.rotation.y = 0.9;
  // keyhole door: a round top and a flared bottom
  const doorMat = toy('#4b3f5c', 0.5);
  const dz = d / 2 + 0.02;
  const disc = mesh(cyl(0.34, 0.34, 0.1, 20), doorMat, 0, 1.15, dz, false); disc.rotation.x = Math.PI / 2; g.add(disc);
  const foot = mesh(new THREE.CylinderGeometry(0.22, 0.38, 0.85, 4, 1), doorMat, 0, 0.62, dz, false); foot.rotation.y = Math.PI / 4; foot.scale.z = 0.18; g.add(foot);
  g.add(mesh(sphere(0.05, 8), toy('#ffd56a', 0.2), 0.15, 0.7, dz + 0.07, false));
  // square windows either side, with snowy sills
  for (const s of [-1, 1]) {
    const wx = s * w * 0.3;
    g.add(mesh(rbox(0.56, 0.5, 0.1, 0.08), toy('#fff7ea', 0.5), wx, 1.3, dz, false));
    g.add(mesh(rbox(0.44, 0.38, 0.1, 0.06), windows, wx, 1.3, dz + 0.02, false));
    g.add(mesh(rbox(0.04, 0.38, 0.12, 0.01), toy('#fff7ea', 0.5), wx, 1.3, dz + 0.03, false));
    g.add(mesh(rbox(0.66, 0.08, 0.18, 0.03), toy('#f7fbff', 0.6), wx, 1.02, dz + 0.06, false));
  }
  // sign with the name
  const sign = new THREE.Group(); sign.position.set(w * 0.5 + 0.45, 0, d / 2 + 0.6);
  sign.add(mesh(cyl(0.05, 0.05, 1.1, 8), toy('#7a5a44', 0.7), 0, 0.55, 0));
  sign.add(mesh(rbox(1.1, 0.42, 0.08, 0.05), new THREE.MeshStandardMaterial({ map: labelTexture(name, { bg: '#f4f8fb', fg: '#2b3a55', border: '#7aa6c9' }), roughness: 0.6 }), 0, 1.05, 0));
  sign.add(mesh(rbox(1.14, 0.08, 0.14, 0.03), toy('#f7fbff', 0.6), 0, 1.3, 0, false));
  g.add(sign);
  return g;
}

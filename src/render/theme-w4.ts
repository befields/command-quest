// World 4, Seeker's Woods: a misty toy forest. Tree-stump houses with mushroom-cap roofs line a
// winding bark-chip path; round and pointed trees crowd in, mushrooms and ferns fill the gaps,
// wooden lantern posts light the way, a fairy ring of toadstools circles the boss glade, a ranger
// lookout stands on stilts, and low mist and fireflies drift between the trunks. Sage greens and
// soft greys by day; a blue moonlit night with warm lanterns in the dark theme.
import * as THREE from 'three';
import { toy, rbox, sphere, cyl, capsule, mesh, labelTexture } from './util.ts';
import type { TownTheme, ThemeCtx } from './theme.ts';

const BARK = ['#8a6040', '#7d5a3f', '#96704c', '#84603f'];
const CAPS = ['#d9604f', '#c98b4f', '#5e9c8c', '#b76e8f', '#d9a441'];

// things that move: rebuilt by every scatter() (the island can be built again after a dispose)
let mist: { m: THREE.Mesh; x: number; z: number; ph: number }[] = [];
let flies: { inst: THREE.InstancedMesh; pts: { x: number; y: number; z: number; ph: number }[] } | null = null;
const tmp = new THREE.Object3D();

const halfSphere = new Map<string, THREE.BufferGeometry>();
/** A dome (the top half of a sphere), cached: mushroom caps and roofs. */
function dome(r: number, seg = 22): THREE.BufferGeometry {
  const key = `${r}|${seg}`;
  let g = halfSphere.get(key);
  if (!g) { g = new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg / 2)), 0, Math.PI * 2, 0, Math.PI / 2); halfSphere.set(key, g); }
  return g;
}

export const THEME_W4: TownTheme = {
  id: 'w4', seed: 20261215 + 4,
  sky: {
    light: { bg: '#dbe7e1', fog: '#d2e2db', hemiSky: '#f1faf5', hemiGround: '#5e7f5b', hemi: 1.0, sun: '#fff0cc', sunI: 2.2, sunPos: [-18, 28, 14], win: 0.12, lamp: 0.5 },
    dark: { bg: '#15222a', fog: '#18272e', hemiSky: '#7ea3b6', hemiGround: '#26362e', hemi: 0.6, sun: '#a9c8ff', sunI: 1.05, sunPos: [-24, 20, 10], win: 1.2, lamp: 1.6 },
  },
  ground: { top: '#7fa877', patch: '#6f9a6a', soil: '#7a5a43' },
  tiles: ['#d8ccb2', '#cbbd9f', '#e2d8c2'],
  plaza: { floor: '#c9d6bf', ring: '#8a6f52' },
  water: '#79b4ad', pondRim: '#a9b49f', windowGlow: '#ffc96b', lampGlow: '#ffdc85',
  houseCount: 24, houseTop: 4.3,
  names: ['trail', 'camp', 'cabin', 'lookout', 'photos', 'grove', 'den', 'nest', 'burrow', 'hollow', 'glade', 'thicket', 'creek', 'ridge', 'meadow', 'moss'],
  house: (ctx, name, x, z, face) => stumpHouse(ctx, name, x, z, face),
  scatter: scatterW4,
  update(t: number) {
    for (const p of mist) {
      p.m.position.x = p.x + Math.sin(t * 0.12 + p.ph) * 1.6;
      p.m.position.z = p.z + Math.cos(t * 0.09 + p.ph) * 0.9;
    }
    if (flies) {
      flies.pts.forEach((f, i) => {
        tmp.position.set(f.x + Math.sin(t * 0.7 + f.ph) * 0.6, f.y + Math.sin(t * 1.3 + f.ph * 2) * 0.35, f.z + Math.cos(t * 0.6 + f.ph) * 0.6);
        const s = 0.6 + Math.max(0, Math.sin(t * 2.2 + f.ph * 3)) * 0.7;
        tmp.scale.setScalar(s); tmp.updateMatrix(); flies!.inst.setMatrixAt(i, tmp.matrix);
      });
      flies.inst.instanceMatrix.needsUpdate = true;
    }
  },
};

function stumpHouse(ctx: ThemeCtx, name: string, x: number, z: number, face: number): THREE.Group {
  const { R, windows, lamps } = ctx;
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = face;
  const barkC = BARK[Math.floor(R() * BARK.length)];
  const bark = toy(barkC, 0.85), dark = toy(new THREE.Color(barkC).multiplyScalar(0.72), 0.9);
  const h = 2.0 + R() * 0.6, rTop = 1.05 + R() * 0.15, rBot = rTop + 0.25;
  g.add(mesh(cyl(rTop, rBot, h, 24), bark, 0, h / 2, 0));
  // bark ridges and roots
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    if (Math.abs(Math.sin(a / 2)) < 0.28) continue; // keep the door side clear
    const rr = (rTop + rBot) / 2 + 0.02;
    const ridge = mesh(rbox(0.14, h * 0.8, 0.1, 0.05), dark, Math.sin(a) * rr, h * 0.45, Math.cos(a) * rr);
    ridge.rotation.y = a; g.add(ridge);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const root = mesh(capsule(0.16, 0.6), bark, Math.sin(a) * (rBot + 0.15), 0.12, Math.cos(a) * (rBot + 0.15));
    root.rotation.set(Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25); g.add(root);
  }
  // round-topped door and a lantern beside it
  const doorM = toy('#5e3d27', 0.6);
  g.add(mesh(rbox(0.66, 0.78, 0.14, 0.06), doorM, 0, 0.42, rBot - 0.08, false));
  g.add(mesh(cyl(0.33, 0.33, 0.14, 18, ), doorM, 0, 0.8, rBot - 0.1, false).rotateX(Math.PI / 2));
  g.add(mesh(sphere(0.05, 8), toy('#ffd56a', 0.2), 0.2, 0.45, rBot + 0.02, false));
  g.add(mesh(rbox(0.05, 0.3, 0.05, 0.02), toy('#3e3a46', 0.5), 0.6, 1.05, rBot - 0.02, false));
  g.add(mesh(sphere(0.13, 12), lamps, 0.6, 0.86, rBot + 0.04, false));
  // round windows with a frame, up the trunk
  const frame = toy('#e9dcc0', 0.6);
  const nWin = h > 2.3 ? 2 : 1;
  for (let k = 0; k < nWin; k++) {
    const a = nWin === 1 ? -0.55 : (k === 0 ? -0.6 : 0.6);
    const wy = 1.45 + (k % 2) * 0.35;
    const rr = rTop + (rBot - rTop) * (1 - wy / h) + 0.03;
    const w = new THREE.Group(); w.position.set(Math.sin(a) * rr, wy, Math.cos(a) * rr); w.rotation.y = a; g.add(w);
    w.add(mesh(cyl(0.24, 0.24, 0.06, 16), windows, 0, 0, 0, false).rotateX(Math.PI / 2));
    w.add(mesh(new THREE.TorusGeometry(0.26, 0.05, 6, 18), frame, 0, 0, 0.02, false));
  }
  // the top: a mushroom-cap roof, or a mossy cut top with growth rings and a stove pipe
  if (R() < 0.62) {
    const capC = CAPS[Math.floor(R() * CAPS.length)];
    const capR = rTop + 0.55 + R() * 0.25;
    const cap = mesh(dome(capR), toy(capC, 0.45), 0, h - 0.05, 0); cap.scale.y = 0.62 + R() * 0.25; g.add(cap);
    g.add(mesh(cyl(capR * 0.98, capR * 0.9, 0.12, 24), toy('#f3e6cf', 0.7), 0, h - 0.05, 0, false));
    const spotM = toy('#fffaf0', 0.5);
    for (let i = 0; i < 6; i++) {
      const a = R() * Math.PI * 2, el = 0.35 + R() * 0.7;
      const sx = Math.cos(el) * Math.sin(a) * capR, sz = Math.cos(el) * Math.cos(a) * capR, sy = Math.sin(el) * capR * cap.scale.y;
      const spot = mesh(sphere(0.12 + R() * 0.06, 10), spotM, sx, h - 0.05 + sy, sz, false); spot.scale.y = 0.45; g.add(spot);
    }
  } else {
    g.add(mesh(cyl(rTop - 0.02, rTop - 0.02, 0.08, 24), toy('#e2c595', 0.7), 0, h + 0.02, 0, false));
    g.add(mesh(new THREE.TorusGeometry(rTop * 0.55, 0.03, 6, 24), toy('#c59f6c', 0.7), 0, h + 0.07, 0, false).rotateX(Math.PI / 2));
    const moss = toy('#6fa860', 0.8);
    for (let i = 0; i < 5; i++) { const a = R() * Math.PI * 2; g.add(mesh(sphere(0.22 + R() * 0.16, 12), moss, Math.sin(a) * rTop * 0.75, h + 0.05, Math.cos(a) * rTop * 0.75)); }
    g.add(mesh(cyl(0.1, 0.12, 0.8, 10), toy('#6a6470', 0.5), -rTop * 0.35, h + 0.4, -rTop * 0.3));
    g.add(mesh(cyl(0.18, 0.12, 0.12, 10), toy('#6a6470', 0.5), -rTop * 0.35, h + 0.84, -rTop * 0.3));
  }
  // a sign with the folder name
  const sign = new THREE.Group(); sign.position.set(rBot + 0.75, 0, 1.7);
  sign.add(mesh(cyl(0.05, 0.05, 1.1, 8), toy('#7a5236', 0.7), 0, 0.55, 0));
  sign.add(mesh(rbox(1.1, 0.42, 0.08, 0.05), new THREE.MeshStandardMaterial({ map: labelTexture(`${name}/`, { bg: '#f2ead2', fg: '#3e4a30', border: '#8a9a6a' }), roughness: 0.6 }), 0, 1.05, 0));
  g.add(sign);
  return g;
}

function scatterW4(ctx: ThemeCtx) {
  const { R, group, free, distToPath, curve, lamps, end } = ctx;
  mist = []; flies = null;

  // ---- trees: pointed firs and round puffs, crowded like a wood
  const trunk = toy('#7a5236', 0.85);
  const firs = [toy('#3f7a5e', 0.65), toy('#4d8a68', 0.65), toy('#356b56', 0.65)];
  const puffs = [toy('#6aa66a', 0.6), toy('#7fb877', 0.6), toy('#5c9a72', 0.6), toy('#93bf78', 0.6)];
  const trees: { x: number; z: number }[] = [];
  for (let i = 0; i < 900 && trees.length < 64; i++) {
    const x = (R() - 0.5) * 61, z = (R() - 0.5) * 45;
    if (!free(x, z, 0.8) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.9)) continue;
    trees.push({ x, z });
    const t = new THREE.Group(); t.position.set(x, 0, z);
    const s = 0.75 + R() * 0.6;
    if (R() < 0.55) {
      t.add(mesh(cyl(0.13 * s, 0.2 * s, 0.9 * s, 8), trunk, 0, 0.45 * s, 0));
      const m = firs[Math.floor(R() * firs.length)];
      for (let k = 0; k < 3; k++) t.add(mesh(new THREE.ConeGeometry((0.95 - k * 0.24) * s, (1.15 - k * 0.12) * s, 12), m, 0, (1.05 + k * 0.62) * s, 0));
    } else {
      t.add(mesh(cyl(0.15 * s, 0.22 * s, 1.2 * s, 8), trunk, 0, 0.6 * s, 0));
      const m = puffs[Math.floor(R() * puffs.length)];
      for (const [bx, by, bz, br] of [[0, 1.7, 0, 0.8], [0.4, 1.35, 0.15, 0.5], [-0.38, 1.4, -0.12, 0.55], [0.05, 2.25, 0.05, 0.5]]) t.add(mesh(sphere(br * s, 16), m, bx * s, by * s, bz * s));
    }
    t.rotation.y = R() * Math.PI;
    group.add(t);
  }

  // ---- mushrooms: little clusters in three colours (instanced), stems and caps
  const shroomPts: { x: number; z: number; s: number; c: number }[] = [];
  for (let i = 0; i < 900 && shroomPts.length < 70; i++) {
    const x = (R() - 0.5) * 60, z = (R() - 0.5) * 44;
    const d = distToPath(x, z);
    if (d < 1.7 || !free(x, z, -1.3)) continue;
    const n = 1 + Math.floor(R() * 3), c = Math.floor(R() * 3);
    for (let k = 0; k < n; k++) shroomPts.push({ x: x + (R() - 0.5) * 0.6, z: z + (R() - 0.5) * 0.6, s: 0.6 + R() * 0.7, c });
  }
  // the fairy ring around the boss glade
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const x = end.x + Math.cos(a) * 5.95, z = end.z + Math.sin(a) * 5.95;
    if (distToPath(x, z) < 1.5 || Math.abs(x) > 30 || Math.abs(z) > 22) continue;
    shroomPts.push({ x, z, s: 0.9 + R() * 0.4, c: i % 3 });
  }
  const stemInst = new THREE.InstancedMesh(cyl(0.06, 0.08, 0.3, 8), toy('#f3ead6', 0.6), shroomPts.length);
  shroomPts.forEach((p, i) => { tmp.position.set(p.x, 0.15 * p.s, p.z); tmp.scale.setScalar(p.s); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); stemInst.setMatrixAt(i, tmp.matrix); });
  stemInst.castShadow = false; group.add(stemInst);
  ['#d9604f', '#e0b45a', '#b76e8f'].forEach((c, ci) => {
    const mine = shroomPts.filter((p) => p.c === ci);
    const inst = new THREE.InstancedMesh(dome(0.17, 12), toy(c, 0.45), mine.length);
    mine.forEach((p, i) => { tmp.position.set(p.x, 0.28 * p.s, p.z); tmp.scale.set(p.s, p.s * 0.75, p.s); tmp.updateMatrix(); inst.setMatrixAt(i, tmp.matrix); });
    inst.castShadow = false; group.add(inst);
  });

  // ---- ferns and bushes along the path's edges
  const fernM = [toy('#5f9e62', 0.7), toy('#4f8c5c', 0.7)];
  for (let i = 0; i < 500; i++) {
    const x = (R() - 0.5) * 60, z = (R() - 0.5) * 44;
    const d = distToPath(x, z);
    if (d < 1.8 || d > 4.5 || !free(x, z, -1.1)) continue;
    if (R() < 0.55) continue;
    const b = mesh(sphere(0.28 + R() * 0.22, 10), fernM[i % 2], x, 0.12, z); b.scale.y = 0.6; group.add(b);
  }

  // ---- wooden lantern posts along the path
  const post = toy('#6a4a33', 0.7), cage = toy('#3e3a46', 0.5);
  for (let u = 0.035; u < 0.97; u += 0.07) {
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    const side = Math.round(u * 100) % 2 ? 1 : -1;
    const x = p.x - tg.z * side * 1.9, z = p.z + tg.x * side * 1.9;
    const l = new THREE.Group(); l.position.set(x, 0, z); l.rotation.y = Math.atan2(-tg.z * side, tg.x * side);
    l.add(mesh(rbox(0.16, 2.1, 0.16, 0.05), post, 0, 1.05, 0));
    l.add(mesh(rbox(0.7, 0.1, 0.12, 0.04), post, 0.27, 2.0, 0));
    l.add(mesh(rbox(0.03, 0.22, 0.03, 0.01), cage, 0.52, 1.84, 0, false));
    l.add(mesh(rbox(0.26, 0.32, 0.26, 0.06), lamps, 0.52, 1.58, 0, false));
    l.add(mesh(new THREE.ConeGeometry(0.22, 0.16, 4), cage, 0.52, 1.8, 0, false).rotateY(Math.PI / 4));
    group.add(l);
  }

  // ---- fallen logs and mossy rocks
  const logM = toy('#86603f', 0.85), ringM = toy('#e2c595', 0.7);
  for (let i = 0, n = 0; i < 200 && n < 6; i++) {
    const x = (R() - 0.5) * 56, z = (R() - 0.5) * 40;
    if (!free(x, z, 1.2)) continue;
    n++;
    const lg = new THREE.Group(); lg.position.set(x, 0.28, z); lg.rotation.y = R() * Math.PI;
    lg.add(mesh(cyl(0.28, 0.3, 2.2, 14), logM).rotateZ(Math.PI / 2));
    for (const s of [-1, 1]) lg.add(mesh(cyl(0.25, 0.25, 0.02, 14), ringM, s * 1.11, 0, 0, false).rotateZ(Math.PI / 2));
    lg.add(mesh(sphere(0.2, 10), toy('#6fa860', 0.8), 0.3, 0.25, 0));
    group.add(lg);
  }
  const rock = toy('#a9aea2', 0.85), moss = toy('#6fa860', 0.8);
  for (let i = 0; i < 16; i++) {
    const x = (R() - 0.5) * 60, z = (R() - 0.5) * 44;
    if (!free(x, z, 0.4)) continue;
    const r = mesh(new THREE.IcosahedronGeometry(0.32 + R() * 0.35, 1), rock, x, 0.15, z); r.scale.y = 0.6; group.add(r);
    if (R() < 0.6) { const m = mesh(sphere(0.2, 8), moss, x, 0.32, z); m.scale.set(1.2, 0.4, 1.2); group.add(m); }
  }

  // ---- the ranger lookout: a cabin on stilts, well back from the path
  for (let i = 0; i < 400; i++) {
    const x = (R() - 0.5) * 54, z = (R() - 0.5) * 38;
    if (!free(x, z, 2.2) || distToPath(x, z) < 6) continue;
    group.add(lookout(x, z, R() * Math.PI * 2, ctx));
    break;
  }

  // ---- low mist drifting between the trunks
  const mistM = new THREE.MeshStandardMaterial({ color: '#f4fbf8', roughness: 1, transparent: true, opacity: 0.3, depthWrite: false });
  for (let i = 0; i < 400 && mist.length < 16; i++) {
    const x = (R() - 0.5) * 56, z = (R() - 0.5) * 40;
    if (Math.hypot(x - end.x, z - end.z) < 7) continue;
    const m = mesh(sphere(1.6 + R() * 1.4, 14), mistM, x, 0.25, z, false);
    m.scale.y = 0.18; m.receiveShadow = false; m.renderOrder = 2;
    group.add(m); mist.push({ m, x, z, ph: R() * 10 });
  }

  // ---- fireflies
  const pts: { x: number; y: number; z: number; ph: number }[] = [];
  for (let i = 0; i < 300 && pts.length < 36; i++) {
    const x = (R() - 0.5) * 58, z = (R() - 0.5) * 42;
    if (distToPath(x, z) < 1.6) continue;
    pts.push({ x, y: 0.8 + R() * 1.8, z, ph: R() * 10 });
  }
  const inst = new THREE.InstancedMesh(sphere(0.06, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.8, 0.7) }), pts.length);
  inst.castShadow = false; inst.receiveShadow = false;
  pts.forEach((p, i) => { tmp.position.set(p.x, p.y, p.z); tmp.scale.setScalar(1); tmp.updateMatrix(); inst.setMatrixAt(i, tmp.matrix); });
  group.add(inst); flies = { inst, pts };
}

function lookout(x: number, z: number, rot: number, ctx: ThemeCtx): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const wood = toy('#7a5236', 0.75), plank = toy('#a67a52', 0.7);
  const H = 4.2;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = mesh(cyl(0.1, 0.13, H, 8), wood, sx * 0.95, H / 2, sz * 0.95); leg.rotation.set(sz * 0.05, 0, -sx * 0.05); g.add(leg);
  }
  for (const y of [1.3, 2.7]) for (const s of [-1, 1]) {
    const brace = mesh(rbox(2.0, 0.08, 0.08, 0.03), wood, 0, y, s * 0.95); brace.rotation.z = s * 0.5; g.add(brace);
  }
  g.add(mesh(rbox(2.6, 0.16, 2.6, 0.05), plank, 0, H, 0));
  // railing
  for (const [px, pz, w, d] of [[0, 1.25, 2.6, 0.08], [0, -1.25, 2.6, 0.08], [1.25, 0, 0.08, 2.6], [-1.25, 0, 0.08, 2.6]]) g.add(mesh(rbox(w, 0.08, d, 0.03), wood, px, H + 0.55, pz));
  // the cabin up top
  g.add(mesh(rbox(1.7, 1.2, 1.7, 0.1), toy('#d9c9a3', 0.7), 0, H + 0.68, 0));
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const w = mesh(rbox(0.6, 0.45, 0.06, 0.05), ctx.windows, Math.sin(a) * 0.86, H + 0.8, Math.cos(a) * 0.86, false); w.rotation.y = a; g.add(w);
  }
  const roof = mesh(new THREE.ConeGeometry(1.55, 0.9, 4), toy('#4f7a5e', 0.6), 0, H + 1.72, 0); roof.rotation.y = Math.PI / 4; g.add(roof);
  g.add(mesh(sphere(0.14, 10), ctx.lamps, 0, H + 2.25, 0, false));
  // ladder
  const lad = new THREE.Group(); lad.position.set(0, 0, 1.35); lad.rotation.x = -0.18; g.add(lad);
  for (const s of [-1, 1]) lad.add(mesh(rbox(0.07, H + 0.2, 0.07, 0.02), wood, s * 0.28, (H + 0.2) / 2, 0));
  for (let i = 0; i < 9; i++) lad.add(mesh(rbox(0.56, 0.05, 0.06, 0.02), plank, 0, 0.35 + i * 0.45, 0, false));
  // a flag
  g.add(mesh(cyl(0.03, 0.03, 0.9, 6), wood, 0.7, H + 1.65, 0.7));
  g.add(mesh(rbox(0.4, 0.24, 0.02, 0.01), toy('#d9604f', 0.5), 0.9, H + 1.95, 0.7, false));
  return g;
}

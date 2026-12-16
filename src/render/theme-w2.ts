// World 2, Pipe Works: a toy waterworks. Brick pump houses with valve wheels, round boiler houses,
// water towers on stilts, brass and teal pipes snaking through the grass, gas lamps, barrels and
// steam puffing from the chimneys. A cool morning sky by day; a teal night with amber lamps.
import * as THREE from 'three';
import { toy, rbox, sphere, cyl, mesh, labelTexture } from './util.ts';
import type { TownTheme, ThemeCtx } from './theme.ts';

const BRICKS = ['#c9765a', '#b8664f', '#d48a68', '#a85d4a'];
const PAINT = ['#4fb3a5', '#5b9fc9', '#e7b75a', '#8fc7a0', '#e09a6a', '#7fb6c8'];
const BRASS = '#d9a441', COPPER = '#c8794a', TEAL = '#3fa89b', IRON = '#6f7883';

/** Steam puffs made while a town is being built; they start moving once scatter() runs. */
let pending: { m: THREE.Mesh; x: number; y: number; z: number; k: number }[] = [];
let puffs: typeof pending = [];
/** The water wheel by the pond. */
const wheels: THREE.Group[] = [];

export const THEME_W2: TownTheme = {
  id: 'w2', seed: 20261215 + 2,
  sky: {
    light: { bg: '#cfe8ea', fog: '#c6e2e4', hemiSky: '#effbff', hemiGround: '#7f9c86', hemi: 1.05, sun: '#fff0d0', sunI: 2.4, sunPos: [20, 26, 14], win: 0, lamp: 0.3 },
    dark: { bg: '#18303a', fog: '#1b343e', hemiSky: '#7fb6c4', hemiGround: '#2c3d3c', hemi: 0.6, sun: '#ffb877', sunI: 1.4, sunPos: [26, 13, 10], win: 1.15, lamp: 1.55 },
  },
  ground: { top: '#a8c7a6', patch: '#98bb98', soil: '#8a6650' },
  tiles: ['#d9a78c', '#c9967b', '#e6bca2'],
  plaza: { floor: '#ddd3c4', ring: '#c9973f' },
  water: '#58c2d6', pondRim: '#b9b2a6', windowGlow: '#ffbf66', lampGlow: '#ffc870',
  houseCount: 24, houseTop: 5.1,
  names: ['grep', 'sort', 'uniq', 'wc', 'head', 'tail', 'cut', 'tee', 'stdin', 'stdout', 'pump', 'filter', 'tank', 'drain'],
  house: (ctx, name, x, z, face) => works(ctx, name, x, z, face),
  scatter: scatterW2,
  update(t) {
    for (const p of puffs) {
      const k = (t * 0.32 + p.k) % 1;
      p.m.position.set(p.x + k * 0.5, p.y + k * 1.6, p.z + Math.sin(k * 6 + p.k * 9) * 0.12);
      p.m.scale.setScalar(0.5 + k * 1.1);
      (p.m.material as THREE.MeshStandardMaterial).opacity = 0.75 * (1 - k);
    }
    for (const w of wheels) w.rotation.z = -t * 0.6;
  },
};

/** A little column of steam above (x, y, z) in a group's frame. */
function steam(g: THREE.Group, x: number, y: number, z: number, R: () => number) {
  for (let i = 0; i < 3; i++) {
    const m = mesh(sphere(0.2, 10), new THREE.MeshStandardMaterial({ color: '#f6f8f8', roughness: 0.9, transparent: true, opacity: 0.7, depthWrite: false }), x, y, z, false);
    g.add(m); pending.push({ m, x, y, z, k: i / 3 + R() * 0.1 });
  }
}

function valveWheel(color: string, r: number): THREE.Group {
  const v = new THREE.Group();
  const m = toy(color, 0.4);
  v.add(mesh(new THREE.TorusGeometry(r, r * 0.16, 8, 20), m, 0, 0, 0, false));
  for (let i = 0; i < 3; i++) { const s = mesh(rbox(r * 2, r * 0.14, r * 0.14, r * 0.05), m, 0, 0, 0, false); s.rotation.z = (i * Math.PI) / 3; v.add(s); }
  v.add(mesh(sphere(r * 0.25, 10), toy(BRASS, 0.3), 0, 0, 0, false));
  return v;
}

function sign(name: string, x: number, z: number): THREE.Group {
  const s = new THREE.Group(); s.position.set(x, 0, z);
  s.add(mesh(cyl(0.05, 0.05, 1.1, 8), toy(IRON, 0.5), 0, 0.55, 0));
  s.add(mesh(rbox(1.1, 0.42, 0.08, 0.05), new THREE.MeshStandardMaterial({ map: labelTexture(name, { bg: '#f3efe2', fg: '#22433f', border: BRASS }), roughness: 0.6 }), 0, 1.05, 0));
  return s;
}

/** One building along the path: a brick pump house, a round boiler house or a water tower. */
function works(ctx: ThemeCtx, name: string, x: number, z: number, face: number): THREE.Group {
  const { R, windows } = ctx;
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face;
  const kind = R();
  const brick = toy(BRICKS[Math.floor(R() * BRICKS.length)], 0.7);
  const paint = toy(PAINT[Math.floor(R() * PAINT.length)], 0.45);
  const trim = toy('#f3ede0', 0.5);
  if (kind < 0.45) {
    // pump house: brick box, painted pitched roof, big valve wheel by the door, a pipe into the ground
    const w = 2.7 + R() * 0.4, d = 2.2 + R() * 0.3, h = 1.6 + R() * 0.4;
    g.add(mesh(rbox(w, h, d, 0.16), brick, 0, h / 2 + 0.05, 0));
    g.add(mesh(rbox(w + 0.1, 0.14, d + 0.1, 0.05), trim, 0, h + 0.08, 0));
    for (const s of [-1, 1]) { const leaf = mesh(rbox(w * 0.62, 0.14, d * 1.12, 0.06), paint, s * w * 0.24, h + 0.48, 0); leaf.rotation.z = -s * 0.55; g.add(leaf); }
    g.add(mesh(rbox(0.6, 0.95, 0.12, 0.08), toy('#5a3e2e', 0.5), -w * 0.18, 0.5, d / 2 + 0.02, false));
    g.add(mesh(rbox(0.52, 0.48, 0.1, 0.06), windows, w * 0.24, h * 0.6, d / 2 + 0.02, false));
    g.add(mesh(rbox(0.64, 0.08, 0.14, 0.03), trim, w * 0.24, h * 0.6 - 0.3, d / 2 + 0.05, false));
    const v = valveWheel('#d6453c', 0.3); v.position.set(w * 0.24, 0.55, d / 2 + 0.2); g.add(v);
    g.add(mesh(cyl(0.06, 0.06, 0.25, 8), toy(IRON, 0.5), w * 0.24, 0.55, d / 2 + 0.08, false).rotateX(Math.PI / 2));
    // side pipe: out of the wall, down into the ground
    const pm = toy(R() < 0.5 ? BRASS : TEAL, 0.35);
    const px = w / 2 + 0.25;
    g.add(mesh(cyl(0.16, 0.16, 0.5, 12), pm, px - 0.15, h * 0.7, 0).rotateZ(Math.PI / 2));
    g.add(mesh(cyl(0.16, 0.16, h * 0.7, 12), pm, px + 0.1, h * 0.35, 0));
    g.add(mesh(sphere(0.18, 12), pm, px + 0.1, h * 0.7, 0));
    if (R() < 0.7) { g.add(mesh(rbox(0.36, 0.8, 0.36, 0.06), brick, -w * 0.28, h + 0.85, -d * 0.15)); steam(g, -w * 0.28, h + 1.35, -d * 0.15, R); }
  } else if (kind < 0.75) {
    // boiler house: a round brick drum with a copper dome, porthole windows and a tall chimney
    const r = 1.05 + R() * 0.2, h = 1.7 + R() * 0.4;
    g.add(mesh(cyl(r, r * 1.05, h, 20), brick, 0, h / 2 + 0.05, 0));
    g.add(mesh(new THREE.TorusGeometry(r + 0.02, 0.07, 8, 24), trim, 0, h, 0).rotateX(Math.PI / 2));
    const dome = mesh(sphere(r, 20), toy(COPPER, 0.35), 0, h, 0); dome.scale.y = 0.55; g.add(dome);
    for (const a of [-0.55, 0.55]) {
      const p = mesh(cyl(0.24, 0.24, 0.1, 16), windows, Math.sin(a) * r, h * 0.62, Math.cos(a) * r, false); p.rotation.set(Math.PI / 2, 0, -a); g.add(p);
      const ring = mesh(new THREE.TorusGeometry(0.26, 0.05, 6, 16), toy(BRASS, 0.3), Math.sin(a) * (r + 0.03), h * 0.62, Math.cos(a) * (r + 0.03), false); ring.rotation.y = a; g.add(ring);
    }
    g.add(mesh(rbox(0.6, 0.95, 0.14, 0.08), toy('#5a3e2e', 0.5), 0, 0.5, r - 0.02, false));
    const ch = 1.4 + R() * 0.5;
    g.add(mesh(cyl(0.2, 0.24, ch, 12), toy(IRON, 0.5), r * 0.45, h + ch / 2, -r * 0.3));
    g.add(mesh(cyl(0.27, 0.27, 0.14, 12), toy(BRASS, 0.3), r * 0.45, h + ch, -r * 0.3));
    steam(g, r * 0.45, h + ch + 0.3, -r * 0.3, R);
    const v = valveWheel(BRASS, 0.24); v.position.set(-r * 0.6, 0.8, r * 0.85); v.rotation.y = -0.6; g.add(v);
  } else {
    // water tower: four stilts, a round tank with a pointed roof and a ladder
    const legH = 2.2 + R() * 0.4, r = 0.95;
    const leg = toy(IRON, 0.5);
    for (const [lx, lz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) g.add(mesh(cyl(0.08, 0.1, legH, 8), leg, lx, legH / 2, lz));
    for (const y of [legH * 0.4, legH * 0.8]) for (const s of [-1, 1]) {
      g.add(mesh(rbox(1.4, 0.06, 0.06, 0.02), leg, 0, y, s * 0.7, false));
      g.add(mesh(rbox(0.06, 0.06, 1.4, 0.02), leg, s * 0.7, y, 0, false));
    }
    const tankH = 1.25;
    g.add(mesh(cyl(r, r, tankH, 20), paint, 0, legH + tankH / 2, 0));
    for (const y of [legH + 0.15, legH + tankH - 0.15]) g.add(mesh(new THREE.TorusGeometry(r + 0.01, 0.05, 6, 24), toy(BRASS, 0.3), 0, y, 0, false).rotateX(Math.PI / 2));
    g.add(mesh(new THREE.ConeGeometry(r * 1.1, 0.7, 20), toy(COPPER, 0.4), 0, legH + tankH + 0.35, 0));
    g.add(mesh(sphere(0.1, 8), toy(BRASS, 0.3), 0, legH + tankH + 0.75, 0));
    for (const s of [-1, 1]) g.add(mesh(rbox(0.04, legH, 0.04, 0.01), toy('#e8e2d6', 0.5), s * 0.16, legH / 2, 0.85, false));
    for (let i = 0; i < 6; i++) g.add(mesh(rbox(0.32, 0.04, 0.04, 0.01), toy('#e8e2d6', 0.5), 0, 0.3 + i * (legH / 6), 0.85, false));
    // a drip pipe down one leg
    g.add(mesh(cyl(0.1, 0.1, legH, 10), toy(TEAL, 0.35), 0, legH / 2, -0.2));
  }
  g.add(sign(name, 1.85, 1.9));
  return g;
}

function scatterW2(ctx: ThemeCtx) {
  const { R, group, free, distToPath, curve, lamps, end } = ctx;
  wheels.length = 0;
  // ---- gas lamps along the path: brass posts with a lantern
  const post = toy('#3c4a52', 0.5), brass = toy(BRASS, 0.3);
  for (let u = 0.03; u < 0.97; u += 0.065) {
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    const side = Math.round(u * 100) % 2 ? 1 : -1;
    const x = p.x - tg.z * side * 1.9, z = p.z + tg.x * side * 1.9;
    const g = new THREE.Group(); g.position.set(x, 0, z);
    g.add(mesh(cyl(0.07, 0.1, 2.1, 10), post, 0, 1.05, 0));
    g.add(mesh(cyl(0.22, 0.26, 0.12, 12), post, 0, 0.06, 0));
    g.add(mesh(cyl(0.2, 0.2, 0.36, 6), lamps, 0, 2.3, 0, false));
    g.add(mesh(new THREE.ConeGeometry(0.28, 0.22, 6), brass, 0, 2.6, 0));
    g.add(mesh(cyl(0.22, 0.18, 0.06, 6), brass, 0, 2.1, 0));
    group.add(g);
  }

  // ---- pipe runs through the grass: straight lengths with flanges, an elbow and a valve wheel
  const pipeMats = [toy(BRASS, 0.35), toy(TEAL, 0.38), toy(COPPER, 0.38)];
  let runs = 0;
  for (let i = 0; i < 600 && runs < 14; i++) {
    const x = (R() - 0.5) * 56, z = (R() - 0.5) * 40, a = R() * Math.PI, len = 2.5 + R() * 3;
    const dx = Math.cos(a) * len / 2, dz = Math.sin(a) * len / 2;
    if (!free(x, z, 0.5) || !free(x + dx, z + dz, 0.4) || !free(x - dx, z - dz, 0.4) || !free(x + dx / 2, z + dz / 2, 0.4) || !free(x - dx / 2, z - dz / 2, 0.4)) continue;
    runs++;
    const m = pipeMats[runs % 3];
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -a;
    const p = mesh(cyl(0.2, 0.2, len, 12), m, 0, 0.32, 0); p.rotation.z = Math.PI / 2; g.add(p);
    for (const s of [-1, 0, 1]) { const f = mesh(cyl(0.27, 0.27, 0.12, 12), toy(BRASS, 0.3), s * len * 0.45, 0.32, 0); f.rotation.z = Math.PI / 2; g.add(f); }
    for (const s of [-1, 1]) g.add(mesh(rbox(0.3, 0.2, 0.4, 0.05), toy(IRON, 0.6), s * len * 0.3, 0.1, 0));
    // an elbow up at one end
    g.add(mesh(sphere(0.22, 12), m, len / 2, 0.32, 0));
    g.add(mesh(cyl(0.2, 0.2, 0.7, 12), m, len / 2, 0.67, 0));
    if (runs % 2) { const v = valveWheel('#d6453c', 0.24); v.position.set(0, 0.72, 0); v.rotation.x = Math.PI / 2; g.add(v); g.add(mesh(cyl(0.05, 0.05, 0.25, 8), toy(IRON, 0.5), 0, 0.6, 0)); }
    group.add(g);
  }

  // ---- round teal-green shrubs and a few trees, kept low so the waterworks stand out
  const leaf = [toy('#5aa88a', 0.6), toy('#73b98c', 0.6), toy('#4f9b8f', 0.6)];
  const trunk = toy('#8a6448', 0.8);
  const spots: { x: number; z: number }[] = [];
  for (let i = 0; i < 500 && spots.length < 30; i++) {
    const x = (R() - 0.5) * 60, z = (R() - 0.5) * 44;
    if (!free(x, z, 0.8) || spots.some((t) => Math.hypot(t.x - x, t.z - z) < 2.2)) continue;
    spots.push({ x, z });
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const s = 0.7 + R() * 0.5, lm = leaf[Math.floor(R() * leaf.length)];
    if (R() < 0.45) {
      g.add(mesh(cyl(0.14 * s, 0.2 * s, 1.0 * s, 8), trunk, 0, 0.5 * s, 0));
      g.add(mesh(sphere(0.75 * s, 14), lm, 0, 1.45 * s, 0));
      g.add(mesh(sphere(0.5 * s, 12), lm, 0.3 * s, 1.95 * s, 0.1 * s));
    } else {
      for (const [bx, bz, br] of [[0, 0, 0.55], [0.4, 0.15, 0.38], [-0.35, 0.1, 0.4]]) g.add(mesh(sphere(br * s, 12), lm, bx * s, br * s * 0.8, bz * s));
    }
    group.add(g);
  }

  // ---- barrels and crates
  const barrelMats = [toy('#3f8f86', 0.5), toy('#c46a4b', 0.5), toy('#5a7fa8', 0.5)];
  for (let i = 0, n = 0; i < 300 && n < 16; i++) {
    const x = (R() - 0.5) * 58, z = (R() - 0.5) * 42;
    if (!free(x, z, 0.4)) continue;
    n++;
    const g = new THREE.Group(); g.position.set(x, 0, z);
    if (R() < 0.6) {
      g.add(mesh(cyl(0.3, 0.3, 0.7, 12), barrelMats[n % 3], 0, 0.35, 0));
      for (const y of [0.15, 0.55]) g.add(mesh(new THREE.TorusGeometry(0.31, 0.03, 6, 16), toy(IRON, 0.5), 0, y, 0, false).rotateX(Math.PI / 2));
    } else {
      g.add(mesh(rbox(0.6, 0.55, 0.6, 0.06), toy('#c9a06a', 0.7), 0, 0.28, 0));
      g.rotation.y = R() * Math.PI;
    }
    group.add(g);
  }

  // ---- a water wheel by the pond and a big main valve near the boss plaza
  const wheelSpot = (() => { for (let i = 0; i < 200; i++) { const a = R() * Math.PI * 2; const x = -2 + Math.cos(a) * 6.5, z = 13.5 + Math.sin(a) * 4.8; if (free(x, z, 1.2)) return { x, z, a }; } return null; })();
  if (wheelSpot) {
    const g = new THREE.Group(); g.position.set(wheelSpot.x, 0, wheelSpot.z); g.rotation.y = -wheelSpot.a;
    const wood = toy('#a8754e', 0.7);
    const wheel = new THREE.Group(); wheel.position.y = 1.3;
    wheel.add(mesh(new THREE.TorusGeometry(1.1, 0.1, 8, 24), wood, 0, 0, 0));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const pad = mesh(rbox(0.12, 0.42, 0.5, 0.03), wood, Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0); pad.rotation.z = a; wheel.add(pad); }
    for (let i = 0; i < 4; i++) { const s = mesh(rbox(2.1, 0.08, 0.08, 0.02), wood, 0, 0, 0); s.rotation.z = (i * Math.PI) / 4; wheel.add(s); }
    wheel.add(mesh(cyl(0.16, 0.16, 0.7, 10), toy(BRASS, 0.3), 0, 0, 0).rotateX(Math.PI / 2));
    g.add(wheel);
    for (const s of [-1, 1]) g.add(mesh(rbox(0.16, 1.4, 0.16, 0.04), toy(IRON, 0.5), 0, 0.7, s * 0.45));
    group.add(g);
    wheels.push(wheel);
  }
  const main = new THREE.Group();
  for (let i = 0; i < 200; i++) {
    const a = R() * Math.PI * 2, x = end.x + Math.cos(a) * 8, z = end.z + Math.sin(a) * 8;
    if (!free(x, z, 1.0) || distToPath(x, z) < 3) continue;
    main.position.set(x, 0, z); main.rotation.y = Math.atan2(end.x - x, end.z - z);
    main.add(mesh(cyl(0.45, 0.55, 1.6, 14), toy(TEAL, 0.38), 0, 0.8, 0));
    main.add(mesh(cyl(0.6, 0.6, 0.18, 14), toy(BRASS, 0.3), 0, 1.6, 0));
    const v = valveWheel('#d6453c', 0.6); v.position.set(0, 1.85, 0); v.rotation.x = Math.PI / 2; main.add(v);
    group.add(main);
    break;
  }

  // the town is built: its steam starts moving
  puffs = pending; pending = [];
}

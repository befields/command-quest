// World 5, Service Harbor: a toy harbour on an evening sea. Warehouses named after services and
// packages line a boardwalk; container stacks, cargo cranes, bollards and harbour lamps stand
// between them; a striped lighthouse sweeps its beam from the corner, and little boats bob in the
// basin and on the sea around the quay. Lavender evening by day, deep blue night with lit windows.
import * as THREE from 'three';
import { toy, rbox, sphere, cyl, mesh, labelTexture } from './util.ts';
import type { TownTheme, ThemeCtx } from './theme.ts';
import { POND } from './town.ts';

const WALLS = ['#4f8f8a', '#b65a4a', '#d9a441', '#3f5f8a', '#6fa287', '#d9785f', '#8a6fb0', '#5f9fbf'];
const CONTAINERS = ['#c0533f', '#2f6f9f', '#3f8f6a', '#d9a441', '#7a5fa8', '#e07a4f', '#4f7f8f'];
const SEA = '#3f8fbf';

/** Things that move: boats bob, the lighthouse beam turns. Filled by scatter, read by update. */
let bobbers: { o: THREE.Object3D; y: number; ph: number }[] = [];
let beam: THREE.Object3D | null = null;

export const THEME_W5: TownTheme = {
  id: 'w5', seed: 20261215 + 5,
  sky: {
    light: { bg: '#cfc6e8', fog: '#d3c8e4', hemiSky: '#ffe6d4', hemiGround: '#6f8aa6', hemi: 1.0, sun: '#ffb889', sunI: 2.3, sunPos: [-26, 18, 18], win: 0.15, lamp: 0.5 },
    dark: { bg: '#15233a', fog: '#172a43', hemiSky: '#7090d4', hemiGround: '#2a3448', hemi: 0.62, sun: '#ff8f62', sunI: 1.35, sunPos: [-30, 11, 10], win: 1.2, lamp: 1.7 },
  },
  ground: { top: '#a3b2bc', patch: '#93a3ae', soil: '#4b5a6e' },
  tiles: ['#b98b5e', '#a77a50', '#c99d6d'],
  plaza: { floor: '#cdd6dc', ring: '#f2c14e' },
  water: SEA, pondRim: '#8d929c', windowGlow: '#ffcf7a', lampGlow: '#ffe2a0',
  houseCount: 24, houseTop: 4.4,
  names: ['sshd', 'chronyd', 'crond', 'httpd', 'nginx', 'mariadb', 'firewalld', 'systemd', 'dnf', 'rpm', 'jq', 'tmux', 'git', 'htop', 'tree', 'bash'],
  house: (ctx, name, x, z, face) => warehouse(ctx, name, x, z, face),
  scatter: scatterW5,
  update(t: number) {
    for (const b of bobbers) { b.o.position.y = b.y + Math.sin(t * 1.6 + b.ph) * 0.08; b.o.rotation.z = Math.sin(t * 1.2 + b.ph) * 0.06; b.o.rotation.x = Math.sin(t * 0.9 + b.ph * 2) * 0.04; }
    if (beam) beam.rotation.y = t * 0.8;
  },
};

function scatterW5(ctx: ThemeCtx) {
  const { R, group, free, distToPath, curve, lamps } = ctx;
  bobbers = []; beam = null;

  // ---- the sea around the quay, and wooden pilings along its edge
  const sea = new THREE.MeshStandardMaterial({ color: SEA, roughness: 0.18, metalness: 0 });
  const water = mesh(cyl(50, 50, 0.2, 64), sea, 0, -0.75, 0, false); water.scale.z = 0.78; group.add(water);
  const piles: [number, number][] = [];
  for (let x = -31; x <= 31; x += 2.6) piles.push([x, -24.6], [x, 24.6]);
  for (let z = -22; z <= 22; z += 2.6) piles.push([-32.6, z], [32.6, z]);
  const pileInst = new THREE.InstancedMesh(cyl(0.22, 0.26, 1.6, 10), toy('#7a5a42', 0.8), piles.length);
  const o = new THREE.Object3D();
  piles.forEach(([x, z], i) => { o.position.set(x, -0.35, z); o.updateMatrix(); pileInst.setMatrixAt(i, o.matrix); });
  group.add(pileInst);

  // ---- boats on the sea and in the basin
  const boatAt = (x: number, z: number, s: number, rot: number, y: number) => {
    const b = toyBoat(R, s); b.position.set(x, y, z); b.rotation.y = rot; group.add(b);
    bobbers.push({ o: b, y, ph: R() * 6 });
  };
  for (const [x, z, r] of [[-38, 10, 0.3], [-36, -14, 1.9], [37, 6, -1.2], [35, 18, 2.6], [10, 30, 1.3], [-14, 30, -0.3], [18, -29, 0.7], [-6, -29, 2.2]]) boatAt(x, z, 1 + R() * 0.4, r, -0.6);
  boatAt(POND.x - 1.2, POND.z - 0.4, 0.55, 0.6, 0.22);
  boatAt(POND.x + 1.4, POND.z + 0.6, 0.45, 2.4, 0.22);

  // ---- the lighthouse in the far corner
  const spot = ([[-27.5, -18.5], [27.5, 18.5], [-27.5, 2], [27, -18.5], [8, -19]] as [number, number][]).find(([x, z]) => free(x, z, 2.3)) ?? [-27.5, -18.5];
  ctx.houses.push({ x: spot[0], z: spot[1], r: 2.3 });
  const lh = new THREE.Group(); lh.position.set(spot[0], 0, spot[1]); group.add(lh);
  lh.add(mesh(cyl(2.0, 2.3, 0.6, 24), toy('#8d929c', 0.8), 0, 0.3, 0));
  for (let i = 0; i < 5; i++) lh.add(mesh(cyl(1.2 - i * 0.12, 1.32 - i * 0.12, 1.3, 22), toy(i % 2 ? '#fff7ea' : '#e8574a', 0.45), 0, 1.25 + i * 1.3, 0));
  lh.add(mesh(cyl(0.95, 0.95, 0.18, 22), toy('#3f4558', 0.5), 0, 7.4, 0));
  lh.add(mesh(cyl(0.55, 0.55, 0.9, 16), lamps, 0, 7.95, 0, false));
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; lh.add(mesh(cyl(0.04, 0.04, 0.9, 6), toy('#3f4558', 0.5), Math.cos(a) * 0.6, 7.95, Math.sin(a) * 0.6)); }
  lh.add(mesh(new THREE.ConeGeometry(0.8, 0.7, 16), toy('#e8574a', 0.45), 0, 8.75, 0));
  lh.add(mesh(sphere(0.12, 10), toy('#3f4558', 0.5), 0, 9.15, 0));
  for (let k = 0; k < 3; k++) lh.add(mesh(rbox(0.3, 0.42, 0.08, 0.05), ctx.windows, Math.sin(k * 2.1) * 1.06, 2.2 + k * 1.9, Math.cos(k * 2.1) * 1.06, false).rotateY(k * 2.1));
  lh.add(mesh(rbox(0.6, 1.0, 0.12, 0.08), toy('#3f5f8a', 0.5), 0, 0.9, 1.3, false));
  const b = new THREE.Group(); b.position.y = 7.95; lh.add(b); beam = b;
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fff1c4', transparent: true, opacity: 0.16, depthWrite: false });
  for (const s of [-1, 1]) { const c = mesh(new THREE.ConeGeometry(1.1, 9, 18, 1, true), beamMat, s * 4.8, 0, 0, false); c.rotation.z = s * Math.PI / 2; c.receiveShadow = false; b.add(c); }

  // ---- cargo cranes near the quay's edge, away from the boardwalk
  const yellow = toy('#f2c14e', 0.45), dark = toy('#3f4558', 0.5);
  let cranes = 0;
  for (let i = 0; i < 400 && cranes < 3; i++) {
    const x = (R() - 0.5) * 56, z = (R() < 0.5 ? -1 : 1) * (17 + R() * 3.5);
    if (!free(x, z, 1.8) || distToPath(x, z) < 6.5) continue;
    cranes++;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = z > 0 ? 0 : Math.PI; group.add(g);
    for (const [lx, lz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) g.add(mesh(rbox(0.28, 4.6, 0.28, 0.06), yellow, lx, 2.3, lz));
    for (const y of [1.4, 3.0]) { g.add(mesh(rbox(2.1, 0.16, 0.16, 0.04), yellow, 0, y, -0.9)); g.add(mesh(rbox(2.1, 0.16, 0.16, 0.04), yellow, 0, y, 0.9)); }
    g.add(mesh(rbox(2.4, 0.9, 2.4, 0.12), yellow, 0, 4.9, 0));
    g.add(mesh(rbox(1.0, 0.7, 0.9, 0.1), toy('#fff7ea', 0.5), 0.5, 5.65, -0.3));
    g.add(mesh(rbox(0.7, 0.36, 0.06, 0.04), ctx.windows, 0.5, 5.7, 0.16, false));
    g.add(mesh(rbox(0.36, 0.36, 7.0, 0.08), yellow, 0, 5.55, 2.6));
    g.add(mesh(rbox(0.9, 0.7, 1.0, 0.1), dark, 0, 5.4, -1.4));
    g.add(mesh(cyl(0.03, 0.03, 2.6, 6), dark, 0, 4.2, 5.6));
    const box = mesh(rbox(1.8, 0.8, 0.8, 0.08), toy(CONTAINERS[cranes % CONTAINERS.length], 0.5), 0, 2.6, 5.6); g.add(box);
  }

  // ---- container stacks
  let stacks = 0;
  for (let i = 0; i < 500 && stacks < 9; i++) {
    const x = (R() - 0.5) * 56, z = (R() - 0.5) * 40;
    if (!free(x, z, 1.6)) continue;
    stacks++;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = R() * Math.PI; group.add(g);
    const cols = 1 + Math.floor(R() * 2);
    for (let c = 0; c < cols; c++) {
      const high = 1 + Math.floor(R() * (distToPath(x, z) > 6 ? 3 : 2));
      for (let h = 0; h < high; h++) g.add(container(CONTAINERS[Math.floor(R() * CONTAINERS.length)], (c - (cols - 1) / 2) * 1.2, h * 1.12, (R() - 0.5) * 0.15));
    }
  }

  // ---- harbour lamps along the boardwalk, with bollards in between
  const post = toy('#2f3440', 0.5);
  for (let u = 0.03; u < 0.97; u += 0.065) {
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    const side = Math.round(u * 100) % 2 ? 1 : -1;
    const x = p.x - tg.z * side * 1.9, z = p.z + tg.x * side * 1.9;
    const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
    g.add(mesh(cyl(0.07, 0.1, 2.3, 10), post, 0, 1.15, 0));
    g.add(mesh(rbox(0.5, 0.08, 0.08, 0.03), post, 0.2, 2.3, 0));
    g.add(mesh(sphere(0.2, 14), lamps, 0.42, 2.12, 0, false));
    g.add(mesh(new THREE.ConeGeometry(0.26, 0.2, 14), post, 0.42, 2.34, 0));
    const q = curve.getPointAt(Math.min(0.99, u + 0.032));
    const bx = q.x + tg.z * side * 1.7, bz = q.z - tg.x * side * 1.7;
    if (distToPath(bx, bz) > 1.4) {
      group.add(mesh(cyl(0.16, 0.2, 0.4, 12), post, bx, 0.2, bz));
      group.add(mesh(sphere(0.22, 12), post, bx, 0.42, bz));
    }
  }

  // ---- crates, barrels, life rings and rope coils
  const crate = toy('#c98b4f', 0.6), barrel = [toy('#3f6f9f', 0.5), toy('#c0533f', 0.5), toy('#3f8f6a', 0.5)];
  for (let i = 0; i < 300; i++) {
    const x = (R() - 0.5) * 58, z = (R() - 0.5) * 42;
    if (!free(x, z, 0.4)) continue;
    const k = R();
    if (k < 0.4) { const c = mesh(rbox(0.7, 0.7, 0.7, 0.06), crate, x, 0.35, z); c.rotation.y = R(); group.add(c); if (R() < 0.4) group.add(mesh(rbox(0.5, 0.5, 0.5, 0.05), crate, x + 0.1, 0.95, z)); }
    else if (k < 0.75) group.add(mesh(cyl(0.3, 0.3, 0.8, 14), barrel[Math.floor(R() * 3)], x, 0.4, z));
    else if (k < 0.88) { const ring = mesh(new THREE.TorusGeometry(0.32, 0.1, 8, 18), toy('#ff7a52', 0.45), x, 0.12, z); ring.rotation.x = Math.PI / 2; group.add(ring); }
    else { const coil = mesh(new THREE.TorusGeometry(0.3, 0.08, 6, 16), toy('#d8b98c', 0.8), x, 0.1, z); coil.rotation.x = Math.PI / 2; group.add(coil); }
    if (i > 120) break;
  }

  // ---- buoys bobbing just off the quay
  for (const [x, z] of [[-34, 2], [34, -4], [0, 27], [22, 27], [-22, -27], [28, -26]]) {
    const g = new THREE.Group(); g.position.set(x, -0.55, z); group.add(g);
    g.add(mesh(cyl(0.35, 0.45, 0.7, 14), toy(R() < 0.5 ? '#e8574a' : '#3f8f6a', 0.45), 0, 0.35, 0));
    g.add(mesh(cyl(0.37, 0.37, 0.14, 14), toy('#fff7ea', 0.45), 0, 0.5, 0));
    g.add(mesh(sphere(0.12, 10), lamps, 0, 0.85, 0, false));
    bobbers.push({ o: g, y: -0.55, ph: R() * 6 });
  }
}

/** One shipping container: a ribbed box with doors on one end. */
function container(color: string, x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const m = toy(color, 0.55), rib = toy(new THREE.Color(color).multiplyScalar(0.8), 0.55);
  g.add(mesh(rbox(1.1, 1.08, 2.6, 0.05), m, 0, 0.56, 0));
  for (let i = -4; i <= 4; i++) g.add(mesh(rbox(1.14, 0.96, 0.06, 0.02), rib, 0, 0.56, i * 0.28, false));
  return g;
}

/** A little boat: hull, white rail, a cabin or a mast. */
function toyBoat(R: () => number, s: number): THREE.Group {
  const g = new THREE.Group(); g.scale.setScalar(s);
  const hull = toy(['#e8574a', '#2f6f9f', '#f2c14e', '#3f8f6a'][Math.floor(R() * 4)], 0.45);
  g.add(mesh(rbox(1.0, 0.45, 2.0, 0.2), hull, 0, 0.22, 0));
  const bow = mesh(new THREE.ConeGeometry(0.5, 0.7, 4), hull, 0, 0.22, 1.25); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, 0.45); g.add(bow);
  g.add(mesh(rbox(1.04, 0.08, 2.04, 0.04), toy('#fff7ea', 0.5), 0, 0.46, 0));
  if (R() < 0.5) {
    g.add(mesh(rbox(0.7, 0.55, 0.7, 0.1), toy('#fff7ea', 0.5), 0, 0.75, -0.3));
    g.add(mesh(cyl(0.1, 0.12, 0.35, 10), toy('#3f4558', 0.5), 0, 1.2, -0.45));
  } else {
    g.add(mesh(cyl(0.04, 0.05, 1.8, 8), toy('#8a5d3b', 0.6), 0, 1.3, 0.1));
    const sail = mesh(new THREE.ConeGeometry(0.6, 1.5, 3), toy('#fffaf0', 0.6), 0, 1.3, -0.25); sail.scale.set(1, 1, 0.08); sail.rotation.y = Math.PI / 2; g.add(sail);
  }
  return g;
}

/** A dockside warehouse: painted walls, a corrugated gable roof, a big cargo door and a name board. */
function warehouse(ctx: ThemeCtx, name: string, x: number, z: number, face: number): THREE.Group {
  const { R, windows } = ctx;
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face;
  const color = WALLS[Math.floor(R() * WALLS.length)];
  const w = 3.0 + R() * 0.4, d = 2.5 + R() * 0.3, h = 1.9 + R() * 0.5;
  const wall = toy(color, 0.5), trim = toy('#fff7ea', 0.5);
  g.add(mesh(rbox(w, h, d, 0.14), wall, 0, h / 2 + 0.05, 0));
  // vertical cladding lines on the front
  for (let i = -3; i <= 3; i++) if (Math.abs(i) > 1) g.add(mesh(rbox(0.05, h * 0.9, 0.04, 0.02), toy(new THREE.Color(color).multiplyScalar(0.85), 0.5), i * w * 0.13, h / 2 + 0.05, d / 2 + 0.01, false));
  // the gable roof: two corrugated leaves and the end triangles
  const roof = toy(['#8d929c', '#5d6b7d', '#a7563f'][Math.floor(R() * 3)], 0.5);
  const pitch = 0.5, half = w / 2 + 0.2, leafW = half / Math.cos(pitch);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Group(); leaf.position.set(s * half / 2, h + 0.05 + Math.tan(pitch) * half / 2, 0); leaf.rotation.z = -s * pitch; g.add(leaf);
    leaf.add(mesh(rbox(leafW, 0.1, d + 0.4, 0.04), roof, 0, 0, 0));
    for (let k = -2; k <= 2; k++) leaf.add(mesh(rbox(leafW, 0.05, 0.08, 0.02), toy(new THREE.Color(roof.color).multiplyScalar(0.85), 0.5), 0, 0.06, k * (d + 0.4) / 5, false));
  }
  const gable = new THREE.Shape(); gable.moveTo(-w / 2, 0); gable.lineTo(w / 2, 0); gable.lineTo(0, Math.tan(pitch) * w / 2); gable.closePath();
  for (const s of [-1, 1]) { const gm = mesh(new THREE.ShapeGeometry(gable), wall, 0, h + 0.05, s * (d / 2 - 0.02), false); if (s < 0) gm.rotation.y = Math.PI; g.add(gm); }
  // cargo door with stripes, small windows, a name board
  g.add(mesh(rbox(w * 0.42, h * 0.68, 0.1, 0.05), toy('#3f4558', 0.55), -w * 0.1, h * 0.34 + 0.05, d / 2 + 0.03, false));
  for (let k = 0; k < 4; k++) g.add(mesh(rbox(w * 0.4, 0.04, 0.04, 0.02), toy('#5d6b7d', 0.5), -w * 0.1, 0.25 + k * h * 0.15, d / 2 + 0.09, false));
  g.add(mesh(rbox(0.5, 0.42, 0.1, 0.05), windows, w * 0.3, h * 0.6, d / 2 + 0.03, false));
  g.add(mesh(rbox(0.62, 0.08, 0.14, 0.03), trim, w * 0.3, h * 0.6 - 0.26, d / 2 + 0.06, false));
  const sign = mesh(rbox(1.5, 0.42, 0.08, 0.05), new THREE.MeshStandardMaterial({ map: labelTexture(name, { bg: '#fff3dc', fg: '#24324a', border: '#5d6b7d' }), roughness: 0.6 }), 0, h + 0.05 + Math.tan(pitch) * w * 0.18, d / 2 + 0.06, false);
  g.add(sign);
  // a loading pallet with a crate by the door
  if (R() < 0.6) { g.add(mesh(rbox(0.8, 0.1, 0.8, 0.03), toy('#b98b5e', 0.7), w * 0.32, 0.08, d / 2 + 0.7)); g.add(mesh(rbox(0.6, 0.55, 0.6, 0.05), toy('#c98b4f', 0.6), w * 0.32, 0.42, d / 2 + 0.7)); }
  return g;
}

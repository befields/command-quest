// Shell Street: a toy diorama island with a winding cobble path and stacked folder-houses, each
// house named after a directory. Built only from rounded primitives; seeded so it never changes.
import * as THREE from 'three';
import { rng, toy, rbox, sphere, cyl, mesh, labelTexture } from './util.ts';

export const PATH_POINTS: [number, number][] = [
  [-25, 15], [-18, 16.5], [-11, 12], [-12, 4], [-18, -2], [-14, -10], [-5, -11], [1, -4], [-1, 5], [5, 12], [13, 11.5], [16, 4], [12, -4], [16, -11], [24, -11],
];
/** Each level walks one stretch of the path (fractions of its length). */
export const LEVEL_SPANS: [number, number][] = [[0.0, 0.26], [0.26, 0.52], [0.52, 0.8], [0.8, 0.985]];

const FOLDER_COLORS = ['#f4c86a', '#f29a7c', '#8fd3b6', '#8cc4ef', '#c3a6ee', '#f7a8c4', '#ffd98a', '#9ee0e0'];
const DIR_NAMES = ['home', 'docs', 'photos', 'tmp', 'etc', 'var', 'bin', 'usr', 'opt', 'srv', 'mnt', 'lib', 'boot', 'dev', 'proc', 'root'];

export interface Town {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  /** Window materials: lit at dusk. */
  windows: THREE.MeshStandardMaterial;
  lamps: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  /** house centers and radii, so the combat camera can keep them out of the way */
  houses: { x: number; z: number; r: number }[];
  update(t: number): void;
}

export function buildTown(): Town {
  const group = new THREE.Group();
  const R = rng(20261215);
  const curve = new THREE.CatmullRomCurve3(PATH_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.5);
  const samples = curve.getSpacedPoints(400);
  const distToPath = (x: number, z: number) => { let m = Infinity; for (const p of samples) m = Math.min(m, Math.hypot(p.x - x, p.z - z)); return m; };

  // ---- the island: soil block with a grass top
  const grass = toy('#8cc56a', 0.85);
  const soil = mesh(rbox(64, 3.2, 48, 1.4), toy('#a9774f', 0.9), 0, -1.8, 0, false);
  const top = mesh(rbox(64.6, 0.7, 48.6, 0.34), grass, 0, -0.3, 0, false);
  soil.receiveShadow = true; top.receiveShadow = true;
  group.add(soil, top);
  // darker grass patches for texture
  const patchMat = toy('#7db85e', 0.9);
  for (let i = 0; i < 26; i++) {
    const x = (R() - 0.5) * 58, z = (R() - 0.5) * 42;
    if (distToPath(x, z) < 2.5) continue;
    const p = mesh(cyl(1.2 + R() * 2, 1.2 + R() * 2, 0.04, 24), patchMat, x, 0.06, z, false);
    group.add(p);
  }

  // ---- the cobble path: instanced rounded tiles
  const tileGeo = rbox(0.9, 0.16, 0.9, 0.07);
  const tileMats = [toy('#efe2c8', 0.6), toy('#e4d3b3', 0.6), toy('#f6ecd8', 0.6)];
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
  const plaza = mesh(cyl(5.2, 5.4, 0.22, 48), toy('#eadbc0', 0.55), end.x, 0.1, end.z, false);
  group.add(plaza);
  const ring = mesh(new THREE.TorusGeometry(5.3, 0.16, 10, 64), toy('#c9a77a', 0.5), end.x, 0.22, end.z, false);
  ring.rotation.x = Math.PI / 2; group.add(ring);

  // ---- pond
  const water = new THREE.MeshStandardMaterial({ color: '#6fc3e6', roughness: 0.12, metalness: 0, transparent: true, opacity: 0.92 });
  const pond = mesh(cyl(3.6, 3.6, 0.1, 40), water, -2, 0.12, 13.5, false);
  pond.scale.z = 0.7; group.add(pond);
  const rim = mesh(new THREE.TorusGeometry(3.6, 0.28, 10, 48), toy('#d8cbb4', 0.7), -2, 0.15, 13.5, false);
  rim.rotation.x = Math.PI / 2; rim.scale.y = 0.7; group.add(rim);

  // ---- folder-houses along the path
  const windows = new THREE.MeshStandardMaterial({ color: '#3d4f6b', roughness: 0.25, emissive: new THREE.Color('#ffc46b'), emissiveIntensity: 0 });
  const houses: { x: number; z: number; r: number }[] = [];
  const free = (x: number, z: number, r: number) => Math.abs(x) < 29.5 && Math.abs(z) < 21 && distToPath(x, z) > r + 1.75 && Math.hypot(x + 2, z - 13.5) > 5.5 && Math.hypot(x - end.x, z - end.z) > 6.5 && houses.every((h) => Math.hypot(h.x - x, h.z - z) > h.r + r + 0.8);
  let nameIdx = 0;
  for (let i = 0; i < 2000 && houses.length < 26; i++) {
    const u = R();
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    const side = R() < 0.5 ? -1 : 1;
    const dist = 3.5 + R() * 1.6;
    const x = p.x - tg.z * side * dist, z = p.z + tg.x * side * dist;
    const r = 1.6;
    if (!free(x, z, r)) continue;
    houses.push({ x, z, r });
    // face the path
    const face = Math.atan2(p.x - x, p.z - z);
    group.add(folderHouse(R, FOLDER_COLORS, DIR_NAMES[nameIdx++ % DIR_NAMES.length], windows, x, z, face));
  }

  // ---- trees, bushes, flowers, lamps, fences
  const lamps = new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0.4, roughness: 0.3 });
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

  let tt = 0;
  return {
    group, curve, windows, lamps, water, grass, houses,
    update(t: number) { tt = t; water.color.setHSL(0.54, 0.62, 0.66 + Math.sin(tt * 0.8) * 0.015); },
  };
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

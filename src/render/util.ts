import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Small seeded random numbers, so the town looks the same every time (and in screenshots). */
/** Free the GPU memory of everything under root (geometries, materials, their textures). A shared geometry or
 *  material that is still on screen elsewhere just uploads again when next drawn. Booth machines run the attract
 *  demo for hours, so every enemy, pickup and effect that leaves the scene goes through this. */
export function disposeTree(root: THREE.Object3D) {
  const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) geos.add(m.geometry);
    if (m.material) for (const x of Array.isArray(m.material) ? m.material : [m.material]) mats.add(x);
  });
  for (const g of geos) g.dispose();
  for (const mat of mats) { for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose(); mat.dispose(); }
}

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
/** Soft, slightly glossy toy plastic. */
export function toy(color: THREE.ColorRepresentation, rough = 0.42, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  const key = `${new THREE.Color(color).getHexString()}|${rough}|${JSON.stringify(extra)}`;
  let m = matCache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra }); matCache.set(key, m); }
  return m;
}
/** A material of our own (not cached) for things that flash or fade. */
export const ownToy = (color: THREE.ColorRepresentation, rough = 0.42, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });

const geoCache = new Map<string, THREE.BufferGeometry>();
export function rbox(w: number, h: number, d: number, r = 0.12): THREE.BufferGeometry {
  const key = `rb${w}|${h}|${d}|${r}`;
  let g = geoCache.get(key);
  if (!g) { g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)); geoCache.set(key, g); }
  return g;
}
export function sphere(r: number, seg = 24): THREE.BufferGeometry {
  const key = `s${r}|${seg}`;
  let g = geoCache.get(key);
  if (!g) { g = new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))); geoCache.set(key, g); }
  return g;
}
export function cyl(rt: number, rb: number, h: number, seg = 20): THREE.BufferGeometry {
  const key = `c${rt}|${rb}|${h}|${seg}`;
  let g = geoCache.get(key);
  if (!g) { g = new THREE.CylinderGeometry(rt, rb, h, seg); geoCache.set(key, g); }
  return g;
}
export function capsule(r: number, len: number): THREE.BufferGeometry {
  const key = `cap${r}|${len}`;
  let g = geoCache.get(key);
  if (!g) { g = new THREE.CapsuleGeometry(r, len, 6, 14); geoCache.set(key, g); }
  return g;
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow; o.receiveShadow = true;
  return o;
}

/** A canvas texture with centered text (signs, labels). */
export function labelTexture(text: string, opts: { bg?: string; fg?: string; w?: number; h?: number; font?: string; border?: string } = {}): THREE.CanvasTexture {
  const w = opts.w ?? 256, h = opts.h ?? 96;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  if (opts.bg) { g.fillStyle = opts.bg; roundRect(g, 4, 4, w - 8, h - 8, 18); g.fill(); }
  if (opts.border) { g.strokeStyle = opts.border; g.lineWidth = 6; roundRect(g, 6, 6, w - 12, h - 12, 16); g.stroke(); }
  g.fillStyle = opts.fg ?? '#3b2a1a';
  g.font = opts.font ?? `700 ${Math.round(h * 0.5)}px ui-monospace, "DejaVu Sans Mono", monospace`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** Two shiny black eyes with white highlights, facing +z. */
export function eyes(spread = 0.16, r = 0.075, y = 0, z = 0.4): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const e = mesh(sphere(r, 16), toy('#1d1a22', 0.15), s * spread, y, z, false);
    e.scale.z = 0.6;
    const hl = mesh(sphere(r * 0.32, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), s * spread + r * 0.3, y + r * 0.35, z + r * 0.45, false);
    g.add(e, hl);
  }
  g.name = 'eyes';
  return g;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export const easeOutBack = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

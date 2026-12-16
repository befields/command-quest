// World 5's enemy models, Service Harbor: harbor toys that each stand for a service or package job.
// Each builder adds rounded shapes to ctx.inner (facing +Z, standing on y = 0) and sets the face
// height. See enemies.ts for the shape of a builder.
import * as THREE from 'three';
import type { EnemyBuilder, EnemyCtx } from './enemies.ts';
import { rbox, sphere, cyl, capsule, mesh, labelTexture } from './util.ts';

const glow = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
const label = (text: string, bg: string, fg: string, w = 128, h = 56) => new THREE.MeshStandardMaterial({ map: labelTexture(text, { bg, fg, w, h }), roughness: 0.5 });

/** A crab-style eye on a stalk at (x, y, z). */
function stalkEye(ctx: EnemyCtx, color: string, x: number, y: number, z: number, h = 0.22) {
  ctx.inner.add(mesh(cyl(0.035, 0.04, h, 8), ctx.M(color, 0.5), x, y + h / 2, z));
  ctx.inner.add(mesh(sphere(0.09, 14), ctx.M('#fffaf0', 0.3), x, y + h + 0.05, z));
  ctx.inner.add(mesh(sphere(0.05, 10), ctx.M('#1d1a22', 0.15), x, y + h + 0.06, z + 0.06, false));
}

/** A small boat hull with a cabin, about 1.2 long; returns its group. */
function boat(ctx: EnemyCtx, hull: string, cabin: string, s = 1): THREE.Group {
  const g = new THREE.Group();
  const h = mesh(rbox(0.8 * s, 0.4 * s, 1.3 * s, 0.16 * s), ctx.M(hull, 0.45), 0, 0.3 * s, 0); g.add(h);
  const bow = mesh(new THREE.ConeGeometry(0.4 * s, 0.5 * s, 4), ctx.M(hull, 0.45), 0, 0.3 * s, 0.8 * s); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.scale.set(1, 1, 0.5); g.add(bow);
  g.add(mesh(rbox(0.84 * s, 0.08 * s, 1.34 * s, 0.04 * s), ctx.M('#fff7ea', 0.5), 0, 0.5 * s, 0));
  g.add(mesh(rbox(0.6 * s, 0.45 * s, 0.6 * s, 0.1 * s), ctx.M(cabin, 0.45), 0, 0.76 * s, -0.15 * s));
  return g;
}

export const ENEMIES_W5: Record<string, EnemyBuilder> = {
  // ---------------------------------------------------------------- Level 1: Lighthouse Watch
  /** systemctl status: a buoy that blinks, asking "is anyone home?" */
  w5buoy(ctx) {
    const { inner, M } = ctx;
    inner.add(mesh(cyl(0.42, 0.5, 0.75, 22), M('#e8574a', 0.4), 0, 0.45, 0));
    inner.add(mesh(cyl(0.44, 0.44, 0.18, 22), M('#fff7ea', 0.45), 0, 0.62, 0));
    inner.add(mesh(new THREE.ConeGeometry(0.36, 0.5, 18), M('#e8574a', 0.4), 0, 1.07, 0));
    inner.add(mesh(cyl(0.05, 0.05, 0.25, 8), M('#4a4560', 0.5), 0, 1.4, 0));
    const lamp = mesh(sphere(0.12, 14), glow(2.4, 2.2, 0.9), 0, 1.55, 0, false); inner.add(lamp);
    inner.add(mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 24), M('#4a4560', 0.6), 0, 0.12, 0).rotateX(Math.PI / 2));
    inner.add(ctx.eyes(0.15, 0.08, 0.45, 0.46));
    ctx.idle.push((t) => { lamp.visible = Math.sin(t * 4) > -0.2; inner.rotation.z = Math.sin(t * 1.3) * 0.08; });
    ctx.height = 0.6; ctx.float = 0.08;
  },
  /** systemctl is-active chronyd: a clam with a clock pearl that snaps open for one word */
  w5clam(ctx) {
    const { inner, M } = ctx;
    const shell = M('#f2a7b8', 0.4);
    const bottom = mesh(sphere(0.6, 24), shell, 0, 0.25, 0); bottom.scale.set(1, 0.4, 0.85); inner.add(bottom);
    const lid = new THREE.Group(); lid.position.set(0, 0.3, -0.45); inner.add(lid);
    const top = mesh(sphere(0.6, 24), shell, 0, 0.02, 0.45); top.scale.set(1, 0.4, 0.85); lid.add(top);
    for (let i = -2; i <= 2; i++) { const rib = mesh(rbox(0.05, 0.04, 0.9, 0.02), M('#e48aa0', 0.4), i * 0.18, 0.24, 0.45); rib.rotation.y = i * 0.18; lid.add(rib); }
    const pearl = mesh(cyl(0.22, 0.22, 0.08, 24), M('#fffaf0', 0.25), 0, 0.5, 0.1); pearl.rotation.x = Math.PI / 2 - 0.3; inner.add(pearl);
    const hand = mesh(rbox(0.03, 0.15, 0.02, 0.01), M('#3b2a4a', 0.4), 0, 0.55, 0.16); inner.add(hand);
    inner.add(ctx.eyes(0.13, 0.06, 0.42, 0.5));
    ctx.idle.push((t) => { lid.rotation.x = -0.5 - Math.max(0, Math.sin(t * 2.2)) * 0.45; hand.rotation.z = -t * 2; });
    ctx.height = 0.5;
  },
  /** systemctl is-active httpd (inactive): a tug with a cold funnel */
  w5tug(ctx) {
    const { inner, M } = ctx;
    const b = boat(ctx, '#3f7fbf', '#fff3dc'); inner.add(b);
    inner.add(mesh(cyl(0.13, 0.15, 0.45, 14), M('#9a9aa6', 0.6), 0, 1.15, -0.25));
    inner.add(mesh(cyl(0.15, 0.15, 0.08, 14), M('#e8574a', 0.5), 0, 1.36, -0.25));
    for (const s of [-1, 1]) inner.add(mesh(new THREE.TorusGeometry(0.1, 0.04, 8, 14), M('#ff9a52', 0.5), s * 0.42, 0.32, 0.1).rotateY(Math.PI / 2));
    const puff = mesh(sphere(0.1, 10), M('#c9c9d2', 0.9, { transparent: true, opacity: 0.7 }), 0, 1.45, -0.25); inner.add(puff);
    inner.add(ctx.eyes(0.13, 0.07, 0.82, 0.16));
    ctx.idle.push((t) => { const k = (t * 0.5) % 1; puff.position.y = 1.45 + k * 0.4; puff.scale.setScalar(k < 0.1 ? 0.01 : 0.6 + k * 0.6); inner.rotation.z = Math.sin(t * 1.1) * 0.05; });
    ctx.height = 0.82;
  },
  /** systemctl is-enabled: a barnacle on a boot, deciding who wakes at boot */
  w5barnacle(ctx) {
    const { inner, M } = ctx;
    const boot = M('#f2c14e', 0.35);
    inner.add(mesh(rbox(0.55, 0.3, 0.9, 0.14), boot, 0, 0.15, 0.12));
    inner.add(mesh(cyl(0.27, 0.28, 0.75, 18), boot, 0, 0.62, -0.08));
    inner.add(mesh(cyl(0.3, 0.3, 0.08, 18), M('#d9a233', 0.4), 0, 1.0, -0.08));
    const shellM = M('#d8d2c4', 0.8);
    for (const [x, y, z, r] of [[0.2, 0.5, 0.18, 0.1], [-0.22, 0.35, 0.2, 0.08], [0.1, 0.3, 0.45, 0.07]]) inner.add(mesh(new THREE.ConeGeometry(r, r * 1.2, 10), shellM, x, y, z).rotateX(0.9));
    const big = new THREE.Group(); big.position.set(0, 1.02, -0.08); inner.add(big);
    big.add(mesh(new THREE.ConeGeometry(0.3, 0.42, 14, 1, true), shellM, 0, 0.18, 0));
    const peek = new THREE.Group(); big.add(peek);
    peek.add(mesh(sphere(0.16, 16), M('#8fd3b6', 0.4), 0, 0.3, 0));
    peek.add(ctx.eyes(0.07, 0.045, 0.36, 0.13));
    ctx.idle.push((t) => { peek.position.y = Math.max(0, Math.sin(t * 1.6)) * 0.12; });
    ctx.height = 1.35;
  },
  /** systemctl list-units: a gull carrying the passenger list */
  w5gull(ctx) {
    const { inner, M } = ctx;
    const white = M('#fbfbff', 0.45);
    const body = mesh(sphere(0.4, 22), white, 0, 1.0, 0); body.scale.set(0.9, 0.85, 1.15); inner.add(body);
    inner.add(mesh(sphere(0.26, 20), white, 0, 1.35, 0.3));
    const beak = mesh(new THREE.ConeGeometry(0.07, 0.26, 10), M('#ffb347', 0.4), 0, 1.3, 0.6); beak.rotation.x = Math.PI / 2; inner.add(beak);
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * 0.3, 1.1, 0); inner.add(w);
      const wing = mesh(rbox(0.7, 0.06, 0.4, 0.03), M('#9aa3b5', 0.45), s * 0.35, 0, 0); w.add(wing);
      ctx.idle.push((t) => { w.rotation.z = s * Math.sin(t * 7) * 0.5; });
      inner.add(mesh(cyl(0.025, 0.025, 0.35, 6), M('#ffb347', 0.4), s * 0.12, 0.55, 0));
    }
    const list = mesh(cyl(0.08, 0.08, 0.6, 14), M('#fff2da', 0.5), 0, 0.42, 0.25); list.rotation.z = Math.PI / 2; inner.add(list);
    inner.add(mesh(rbox(0.5, 0.36, 0.02, 0.01), label('UNIT', '#fff2da', '#3b4a6a'), 0, 0.22, 0.3, false));
    inner.add(ctx.eyes(0.12, 0.05, 1.42, 0.5));
    ctx.height = 1.35; ctx.float = 0.18;
  },
  /** systemctl --failed: a rusty crab hiding a failed unit's red dot */
  w5rustcrab(ctx) {
    const { inner, M } = ctx;
    const rust = M('#c06a3a', 0.7);
    const body = mesh(sphere(0.5, 24), rust, 0, 0.42, 0); body.scale.set(1.2, 0.55, 0.9); inner.add(body);
    for (const [x, z, r] of [[0.25, 0.3, 0.08], [-0.3, 0.2, 0.06], [0.05, 0.42, 0.05]]) inner.add(mesh(sphere(r, 10), M('#8a4424', 0.9), x, 0.6, z, false));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) { const leg = mesh(capsule(0.04, 0.3), rust, s * (0.55 + i * 0.04), 0.18, -0.2 + i * 0.2); leg.rotation.z = s * 0.9; inner.add(leg); }
      const claw = new THREE.Group(); claw.position.set(s * 0.62, 0.5, 0.35); inner.add(claw);
      claw.add(mesh(sphere(0.17, 14), rust, 0, 0, 0));
      const pin = mesh(new THREE.ConeGeometry(0.08, 0.28, 10), rust, s * -0.06, 0.12, 0.08); pin.rotation.z = s * 0.5; claw.add(pin);
      ctx.idle.push((t) => { pin.rotation.z = s * (0.5 + Math.max(0, Math.sin(t * 5 + s)) * 0.5); });
      stalkEye(ctx, '#c06a3a', s * 0.14, 0.62, 0.3);
    }
    inner.add(mesh(sphere(0.09, 12), glow(2.6, 0.3, 0.3), 0, 0.4, 0.48, false));
    ctx.height = 0.9; ctx.spin = 0.5;
  },

  // ---------------------------------------------------------------- Level 2: Engine Room
  /** sudo systemctl start: a harbor lantern nobody switched on */
  w5lantern(ctx) {
    const { inner, M } = ctx;
    const metal = M('#3f5a5e', 0.45);
    inner.add(mesh(cyl(0.32, 0.38, 0.18, 6), metal, 0, 0.09, 0));
    inner.add(mesh(rbox(0.58, 0.75, 0.58, 0.06), M('#cfe6ee', 0.15, { transparent: true, opacity: 0.45 }), 0, 0.56, 0));
    for (const [x, z] of [[-0.29, -0.29], [0.29, -0.29], [-0.29, 0.29], [0.29, 0.29]]) inner.add(mesh(cyl(0.035, 0.035, 0.78, 6), metal, x, 0.56, z));
    inner.add(mesh(new THREE.ConeGeometry(0.46, 0.35, 6), metal, 0, 1.1, 0));
    inner.add(mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 16), metal, 0, 1.35, 0));
    const bulb = M('#8a8a7a', 0.4, { emissive: new THREE.Color('#ffcf6b'), emissiveIntensity: 0 });
    inner.add(mesh(sphere(0.15, 16), bulb, 0, 0.5, 0));
    inner.add(ctx.eyes(0.12, 0.07, 0.72, 0.32));
    ctx.idle.push((t) => { bulb.color.setScalar(0.5 + Math.max(0, Math.sin(t * 9)) * 0.08); });
    ctx.height = 0.72;
  },
  /** sudo systemctl stop: a winch that spins and spins */
  w5winch(ctx) {
    const { inner, M } = ctx;
    const frame = M('#5a6a8a', 0.5);
    for (const s of [-1, 1]) inner.add(mesh(rbox(0.12, 0.85, 0.5, 0.04), frame, s * 0.5, 0.43, 0));
    inner.add(mesh(rbox(1.2, 0.12, 0.6, 0.04), frame, 0, 0.06, 0));
    const drum = new THREE.Group(); drum.position.y = 0.55; inner.add(drum);
    const d = mesh(cyl(0.25, 0.25, 0.86, 20), M('#f2c14e', 0.45), 0, 0, 0); d.rotation.z = Math.PI / 2; drum.add(d);
    for (let i = -3; i <= 3; i++) { const r = mesh(new THREE.TorusGeometry(0.27, 0.035, 6, 18), M('#c9a77a', 0.7), i * 0.1, 0, 0); r.rotation.y = Math.PI / 2; drum.add(r); }
    drum.add(mesh(rbox(0.1, 0.1, 0.12, 0.03), M('#e8574a', 0.4), 0, 0.27, 0));
    const crank = mesh(rbox(0.06, 0.4, 0.06, 0.02), frame, 0.6, 0.55, 0.15); inner.add(crank);
    inner.add(ctx.eyes(0.14, 0.07, 0.98, 0.1));
    inner.add(mesh(rbox(0.5, 0.2, 0.18, 0.06), frame, 0, 0.98, 0));
    ctx.idle.push((t) => { drum.rotation.x = t * 6; crank.rotation.x = t * 6; });
    ctx.height = 0.98;
  },
  /** sudo systemctl restart crond: a fallen tide clock */
  w5clock(ctx) {
    const { inner, M } = ctx;
    const tilt = new THREE.Group(); tilt.position.y = 0.62; tilt.rotation.z = 0.35; inner.add(tilt);
    const rim = mesh(cyl(0.5, 0.5, 0.2, 28), M('#4f8fb5', 0.4), 0, 0, 0); rim.rotation.x = Math.PI / 2; tilt.add(rim);
    const face = mesh(cyl(0.42, 0.42, 0.04, 28), label('XII', '#fffaf0', '#2d3a55', 128, 128), 0, 0, 0.1, false); face.rotation.x = Math.PI / 2; tilt.add(face);
    const hand = mesh(rbox(0.04, 0.3, 0.02, 0.01), M('#2d3a55', 0.4), 0, 0.1, 0.13); tilt.add(hand);
    for (const s of [-1, 1]) { tilt.add(mesh(sphere(0.12, 12), M('#f2c14e', 0.3), s * 0.28, 0.5, 0)); inner.add(mesh(capsule(0.06, 0.18), M('#4f8fb5', 0.4), s * 0.25, 0.1, 0)); }
    tilt.add(ctx.eyes(0.14, 0.06, -0.15, 0.13));
    ctx.idle.push((t) => { tilt.rotation.z = 0.35 + Math.sin(t * 2) * 0.08; hand.rotation.z = Math.sin(t * 6) * 0.1; });
    ctx.height = 0.6;
  },
  /** sudo systemctl enable: a bollard with nothing tied to it */
  w5bollard(ctx) {
    const { inner, M } = ctx;
    const iron = M('#2f3440', 0.5);
    inner.add(mesh(cyl(0.3, 0.36, 0.7, 20), iron, 0, 0.35, 0));
    const cap = mesh(sphere(0.42, 20), iron, 0, 0.72, 0); cap.scale.set(1, 0.45, 1); inner.add(cap);
    inner.add(mesh(cyl(0.38, 0.38, 0.06, 20), M('#f2c14e', 0.4), 0, 0.55, 0));
    const rope = mesh(new THREE.TorusGeometry(0.4, 0.07, 8, 24, Math.PI * 1.6), M('#d8b98c', 0.8), 0.5, 0.07, 0.3); rope.rotation.x = Math.PI / 2; inner.add(rope);
    inner.add(ctx.eyes(0.12, 0.07, 0.42, 0.3));
    ctx.idle.push((t) => { rope.rotation.z = Math.sin(t * 1.2) * 0.4; });
    ctx.height = 0.5;
  },
  /** sudo systemctl enable --now firewalld: a seawall with a gap */
  w5seawall(ctx) {
    const { inner, M } = ctx;
    const stone = [M('#b8b2a6', 0.85), M('#a39d92', 0.85)];
    for (const [x, y, w] of [[-0.62, 0.2, 0.5], [0.62, 0.2, 0.5], [-0.55, 0.6, 0.6], [0.55, 0.6, 0.6], [-0.6, 1.0, 0.45], [0.6, 1.0, 0.45]]) inner.add(mesh(rbox(w, 0.38, 0.45, 0.08), stone[Math.round(y * 5) % 2], x, y, 0));
    const wave = mesh(sphere(0.25, 16), M('#5fb8e0', 0.2, { transparent: true, opacity: 0.85 }), 0, 0.3, 0.1); inner.add(wave);
    inner.add(ctx.eyes(0.14, 0.07, 1.02, 0.24));
    for (const s of [-1, 1]) inner.add(ctx.eyes(0.08, 0.05, 0.62, 0.24).translateX(s * 0.55));
    ctx.idle.push((t) => { wave.position.y = 0.3 + Math.sin(t * 3) * 0.12; wave.scale.y = 1 + Math.sin(t * 3) * 0.2; });
    ctx.height = 1.0;
  },
  /** sudo systemctl disable: a wind-up minnow that winds itself */
  w5minnow(ctx) {
    const { inner, M } = ctx;
    const body = mesh(sphere(0.42, 22), M('#7fd1c4', 0.35), 0, 0.85, 0); body.scale.set(0.75, 0.85, 1.3); inner.add(body);
    const tail = mesh(new THREE.ConeGeometry(0.3, 0.4, 4), M('#ff9a52', 0.4), 0, 0.85, -0.65); tail.rotation.x = -Math.PI / 2; tail.scale.set(0.3, 1, 1); inner.add(tail);
    for (const s of [-1, 1]) { const fin = mesh(rbox(0.25, 0.05, 0.2, 0.02), M('#ff9a52', 0.4), s * 0.33, 0.75, 0.05); fin.rotation.z = s * 0.4; inner.add(fin); }
    const key = new THREE.Group(); key.position.set(0, 1.22, -0.1); inner.add(key);
    key.add(mesh(cyl(0.04, 0.04, 0.2, 8), M('#c9a77a', 0.3), 0, 0, 0));
    for (const s of [-1, 1]) key.add(mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 14), M('#e6b955', 0.3), s * 0.11, 0.12, 0));
    inner.add(ctx.eyes(0.15, 0.06, 0.95, 0.42));
    ctx.idle.push((t) => { key.rotation.y = t * 4; tail.rotation.y = Math.sin(t * 10) * 0.3; });
    ctx.height = 0.95; ctx.float = 0.15;
  },

  // ---------------------------------------------------------------- Level 3: Cargo Docks
  /** dnf search: an eel with a periscope, asking what you are looking for */
  w5eel(ctx) {
    const { inner, M } = ctx;
    inner.add(mesh(cyl(0.6, 0.6, 0.06, 24), M('#5fb8e0', 0.2, { transparent: true, opacity: 0.8 }), 0, 0.03, 0));
    const eel = M('#6fbf73', 0.4);
    const segs: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) { const s = mesh(sphere(0.2 - i * 0.012, 14), eel, 0, 0.15 + i * 0.22, 0); inner.add(s); segs.push(s); }
    const head = segs[4];
    inner.add(mesh(cyl(0.04, 0.04, 0.4, 8), M('#5a6a8a', 0.4), 0, 1.3, -0.05));
    const lens = mesh(cyl(0.07, 0.07, 0.2, 12), M('#5a6a8a', 0.4), 0, 1.5, 0.05); lens.rotation.x = Math.PI / 2; inner.add(lens);
    inner.add(mesh(sphere(0.06, 10), glow(1.2, 2.2, 2.6), 0, 1.5, 0.16, false));
    inner.add(ctx.eyes(0.08, 0.05, 1.07, 0.16));
    ctx.idle.push((t) => { segs.forEach((s, i) => { s.position.x = Math.sin(t * 2 + i * 0.8) * 0.08 * i; }); lens.rotation.z = Math.sin(t) * 0.3; void head; });
    ctx.height = 1.07;
  },
  /** dnf info: a hermit crab whose shell carries an unread label */
  w5hermit(ctx) {
    const { inner, M } = ctx;
    const shell = mesh(sphere(0.45, 22), M('#e9d7b0', 0.6), 0, 0.6, -0.1); shell.scale.set(0.95, 1, 1); inner.add(shell);
    const spire = mesh(new THREE.ConeGeometry(0.28, 0.5, 16), M('#d9c08e', 0.6), 0, 1.15, -0.15); spire.rotation.x = -0.3; inner.add(spire);
    for (let i = 0; i < 3; i++) inner.add(mesh(new THREE.TorusGeometry(0.42 - i * 0.12, 0.03, 6, 22), M('#c9a77a', 0.6), 0, 0.65 + i * 0.22, -0.1).rotateX(Math.PI / 2));
    const tag = mesh(rbox(0.5, 0.28, 0.03, 0.03), label('info', '#fffaf0', '#7a3c00'), 0.22, 0.7, 0.33, false); tag.rotation.y = 0.4; tag.rotation.z = -0.15; inner.add(tag);
    const red = M('#e8574a', 0.45);
    inner.add(mesh(sphere(0.22, 16), red, 0, 0.3, 0.32));
    for (const s of [-1, 1]) { inner.add(mesh(sphere(0.12, 12), red, s * 0.28, 0.2, 0.45)); stalkEye(ctx, '#e8574a', s * 0.09, 0.42, 0.42, 0.18); }
    ctx.idle.push((t) => { tag.rotation.z = -0.15 + Math.sin(t * 2.5) * 0.15; });
    ctx.height = 0.75;
  },
  /** dnf install: a crate with nothing in it */
  w5crate(ctx) {
    const { inner, M } = ctx;
    const wood = M('#c98b4f', 0.6), dark = M('#a96f3a', 0.6);
    inner.add(mesh(rbox(0.95, 0.85, 0.95, 0.06), wood, 0, 0.43, 0));
    for (const y of [0.15, 0.43, 0.71]) inner.add(mesh(rbox(1.0, 0.08, 1.0, 0.03), dark, 0, y, 0));
    const lid = mesh(rbox(1.0, 0.1, 1.0, 0.04), dark, 0, 0.92, -0.05); inner.add(lid);
    inner.add(mesh(rbox(0.6, 0.06, 0.02, 0.01), M('#1d1a22', 0.6), 0, 0.82, 0.48, false));
    inner.add(ctx.eyes(0.16, 0.07, 0.55, 0.5));
    ctx.idle.push((t) => { const k = Math.max(0, Math.sin(t * 6)); lid.position.y = 0.92 + k * 0.08; lid.rotation.x = -k * 0.2; inner.position.x = Math.sin(t * 30) * 0.01; });
    ctx.height = 0.6;
  },
  /** dnf install nginx: a cargo crane with an empty hook */
  w5crane(ctx) {
    const { inner, M } = ctx;
    const yellow = M('#f2c14e', 0.4), dark = M('#3f4558', 0.5);
    inner.add(mesh(rbox(0.8, 0.2, 0.8, 0.06), dark, 0, 0.1, 0));
    inner.add(mesh(rbox(0.22, 1.2, 0.22, 0.05), yellow, 0, 0.8, 0));
    inner.add(mesh(rbox(0.5, 0.36, 0.42, 0.08), yellow, 0, 1.45, 0.05));
    inner.add(mesh(rbox(0.36, 0.18, 0.04, 0.03), M('#cfe6ee', 0.2), 0, 1.48, 0.27, false));
    const jib = new THREE.Group(); jib.position.y = 1.62; inner.add(jib);
    jib.add(mesh(rbox(0.14, 0.12, 1.5, 0.04), yellow, 0, 0.1, 0.45));
    jib.add(mesh(rbox(0.3, 0.2, 0.3, 0.05), dark, 0, 0.12, -0.35));
    const rope = new THREE.Group(); rope.position.set(0, 0.05, 1.1); jib.add(rope);
    rope.add(mesh(cyl(0.015, 0.015, 0.7, 6), dark, 0, -0.35, 0));
    const hook = mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 14, Math.PI * 1.4), dark, 0, -0.78, 0); rope.add(hook);
    inner.add(ctx.eyes(0.12, 0.06, 1.45, 0.3));
    ctx.idle.push((t) => { rope.rotation.x = Math.sin(t * 2) * 0.3; jib.rotation.y = Math.sin(t * 0.6) * 0.3; });
    ctx.height = 1.45;
  },
  /** rpm -ql: a pufferfish stuck all over with packing labels */
  w5puffer(ctx) {
    const { inner, M } = ctx;
    const body = new THREE.Group(); body.position.y = 0.85; inner.add(body);
    body.add(mesh(sphere(0.48, 24), M('#ffd36b', 0.4), 0, 0, 0));
    const spike = M('#e6b955', 0.4);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, b = Math.acos(1 - 2 * ((i + 0.5) / 14));
      const d = new THREE.Vector3(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a));
      const sp = mesh(new THREE.ConeGeometry(0.05, 0.18, 6), spike, d.x * 0.5, d.y * 0.5, d.z * 0.5);
      sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); body.add(sp);
    }
    for (const [x, y, r] of [[-0.25, 0.15, 0.3], [0.28, -0.1, -0.3], [0.05, -0.3, 0.1]]) { const t = mesh(rbox(0.26, 0.16, 0.02, 0.02), label('/etc', '#fffaf0', '#3b4a6a', 96, 56), x, y, 0.47, false); t.rotation.z = r; body.add(t); }
    const tail = mesh(new THREE.ConeGeometry(0.18, 0.3, 4), M('#ff9a52', 0.4), 0, 0, -0.6); tail.rotation.x = -Math.PI / 2; body.add(tail);
    body.add(ctx.eyes(0.17, 0.07, 0.18, 0.42));
    body.add(mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12), M('#7a3c00', 0.4), 0, -0.02, 0.47));
    ctx.idle.push((t) => { body.scale.setScalar(1 + Math.max(0, Math.sin(t * 1.8)) * 0.18); tail.rotation.y = Math.sin(t * 8) * 0.3; });
    ctx.height = 1.0; ctx.float = 0.12;
  },
  /** systemctl enable --now nginx: a sleepy ferry tied up with a cold engine */
  w5ferry(ctx) {
    const { inner, M } = ctx;
    inner.add(boat(ctx, '#2d6aa3', '#fffaf0', 1.15));
    inner.add(mesh(rbox(0.5, 0.3, 0.5, 0.08), M('#e8574a', 0.45), 0, 1.25, -0.2));
    for (const x of [-0.18, 0.18]) inner.add(mesh(rbox(0.16, 0.14, 0.02, 0.03), M('#cfe6ee', 0.2), x, 0.98, 0.18, false));
    const e = ctx.eyes(0.15, 0.08, 0.72, 0.5); e.scale.y = 0.3; inner.add(e);
    const z = mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: labelTexture('z', { fg: '#ffffff', w: 64, h: 64 }), transparent: true }), 0.3, 1.5, 0, false); inner.add(z);
    ctx.idle.push((t) => { const k = (t * 0.4) % 1; z.position.set(0.3 + k * 0.3, 1.5 + k * 0.5, 0); z.scale.setScalar(0.5 + k); inner.rotation.z = Math.sin(t * 0.8) * 0.06; });
    ctx.height = 0.72;
  },
  /** dnf remove: a stowaway calf peeking out of a crate */
  w5calf(ctx) {
    const { inner, M } = ctx;
    const wood = M('#c98b4f', 0.6);
    inner.add(mesh(rbox(0.9, 0.6, 0.8, 0.06), wood, 0, 0.3, 0));
    for (const y of [0.12, 0.48]) inner.add(mesh(rbox(0.94, 0.07, 0.84, 0.03), M('#a96f3a', 0.6), 0, y, 0));
    const head = new THREE.Group(); head.position.y = 0.78; inner.add(head);
    const white = M('#fbfbff', 0.5);
    head.add(mesh(sphere(0.3, 20), white, 0, 0, 0));
    head.add(mesh(sphere(0.12, 12), M('#2a2530', 0.5), 0.15, 0.15, 0.15));
    const snout = mesh(sphere(0.17, 16), M('#ffb3c1', 0.4), 0, -0.1, 0.22); snout.scale.set(1.2, 0.8, 0.8); head.add(snout);
    for (const s of [-1, 1]) {
      const ear = mesh(sphere(0.1, 10), white, s * 0.32, 0.08, 0); ear.scale.set(1.4, 0.6, 0.8); head.add(ear);
      head.add(mesh(new THREE.ConeGeometry(0.04, 0.12, 8), M('#f3e3c0', 0.4), s * 0.14, 0.3, 0));
      head.add(mesh(sphere(0.02, 6), M('#7a3c4a', 0.4), s * 0.06, -0.1, 0.36, false));
    }
    head.add(ctx.eyes(0.12, 0.055, 0.08, 0.25));
    ctx.idle.push((t) => { head.position.y = 0.72 + Math.max(0, Math.sin(t * 1.7)) * 0.16; head.rotation.z = Math.sin(t * 2.3) * 0.12; });
    ctx.height = 0.85;
  },

  // ---------------------------------------------------------------- Boss
  /** The Fog Kraken: a misty kraken holding the harbor's web server in its tentacles */
  w5kraken(ctx) {
    const { inner, M } = ctx;
    ctx.big = true;
    const skin = M('#7b5fc4', 0.35), belly = M('#b39ae8', 0.4);
    const head = mesh(sphere(1.0, 32), skin, 0, 2.2, -0.1); head.scale.set(1, 1.15, 0.95); inner.add(head);
    const tum = mesh(sphere(0.65, 24), belly, 0, 1.75, 0.45); tum.scale.set(1.1, 0.7, 0.6); inner.add(tum);
    for (const [x, y, z, r] of [[0.45, 2.9, 0.5, 0.12], [-0.5, 2.6, 0.62, 0.09], [0.6, 2.2, 0.72, 0.08]]) inner.add(mesh(sphere(r, 12), belly, x, y, z, false));
    for (const s of [-1, 1]) {
      inner.add(mesh(sphere(0.24, 18), M('#fff7d6', 0.3), s * 0.38, 2.1, 0.78));
      inner.add(mesh(sphere(0.13, 14), glow(2.6, 2.0, 0.4), s * 0.38, 2.1, 0.98, false));
      const brow = mesh(rbox(0.38, 0.07, 0.06, 0.03), M('#3b2a6a', 0.4), s * 0.38, 2.42, 0.86); brow.rotation.z = s * 0.35; inner.add(brow);
    }
    const mouth = mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 18, Math.PI), M('#3b2a6a', 0.4), 0, 1.75, 0.82); mouth.rotation.z = Math.PI; inner.add(mouth);
    // eight tentacles, each a chain of shrinking spheres that waves
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      const arm = new THREE.Group(); arm.position.set(Math.cos(a) * 0.6, 1.25, Math.sin(a) * 0.5); arm.rotation.y = -a; inner.add(arm);
      const segs: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) { const s = mesh(sphere(0.24 - i * 0.03, 14), i % 2 ? belly : skin, 0.25 + i * 0.32, 0, 0); arm.add(s); segs.push(s); }
      ctx.idle.push((t) => { segs.forEach((s, i) => { s.position.y = -0.6 * (i / 5) + Math.sin(t * 2 + k + i * 0.7) * 0.12 * i; }); });
      if (k === 1) { const ship = boat(ctx, '#e8574a', '#fffaf0', 0.45); ship.position.set(2.0, 0.0, 0); ship.rotation.z = 0.4; arm.add(ship); ctx.idle.push((t) => { ship.position.y = -0.6 + Math.sin(t * 2 + k + 3.5) * 0.6; }); }
    }
    // the fog it brings
    const fogM = M('#d9dde6', 0.9, { transparent: true, opacity: 0.55 });
    const fog: THREE.Mesh[] = [];
    for (let i = 0; i < 7; i++) { const f = mesh(sphere(0.45 + (i % 3) * 0.15, 14), fogM, Math.cos(i * 0.9) * 1.8, 0.35, Math.sin(i * 0.9) * 1.4, false); inner.add(f); fog.push(f); }
    inner.add(mesh(rbox(0.9, 0.34, 0.05, 0.05), label(':80', '#fff3dc', '#3b2a6a'), 0, 3.05, 0.5, false).rotateX(-0.4));
    ctx.idle.push((t) => { fog.forEach((f, i) => { f.position.y = 0.35 + Math.sin(t * 0.8 + i) * 0.12; }); head.scale.y = 1.15 + Math.sin(t * 1.5) * 0.03; });
    ctx.height = 2.1;
  },
};

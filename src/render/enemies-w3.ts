// World 3's enemy models, Permission Peak (see enemies.ts for the shape of a builder). Each toy says
// something about its command: a foggy mirror for whoami, a badge beetle for id, padlock goblins for
// ls -l, a frozen gear for chmod +x, a vault crab for sudo, a T-pipe totem for tee, and the Root
// Troll holding root's key ring at the summit.
import * as THREE from 'three';
import { rbox, sphere, cyl, capsule, mesh, labelTexture } from './util.ts';
import type { EnemyBuilder, EnemyCtx } from './enemies.ts';

/** A sign face with text; bg null gives see-through lettering. */
const label = (text: string, bg: string | null, fg: string, w = 128, h = 56) => bg
  ? new THREE.MeshStandardMaterial({ map: labelTexture(text, { bg, fg, w, h }), roughness: 0.5 })
  : new THREE.MeshBasicMaterial({ map: labelTexture(text, { fg, w, h }), transparent: true, depthWrite: false });
const glow = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });

/** A toy padlock: body, shackle and keyhole, centred at (x, y, z), facing +z. */
function padlock(ctx: EnemyCtx, x: number, y: number, z: number, s: number, body: string, text?: string): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, y, z);
  g.add(mesh(rbox(0.6 * s, 0.5 * s, 0.26 * s, 0.08 * s), ctx.M(body, 0.25), 0, 0, 0));
  const shackle = mesh(new THREE.TorusGeometry(0.2 * s, 0.05 * s, 8, 20, Math.PI), ctx.M('#c9d3dc', 0.2), 0, 0.25 * s, 0);
  shackle.name = 'shackle'; g.add(shackle);
  if (text) g.add(mesh(new THREE.PlaneGeometry(0.5 * s, 0.22 * s), label(text, '#fff6e0', '#2b3a55'), 0, 0.02 * s, 0.135 * s, false));
  else {
    g.add(mesh(sphere(0.06 * s, 10), ctx.M('#27303d', 0.4), 0, 0.04 * s, 0.13 * s, false));
    g.add(mesh(rbox(0.05 * s, 0.14 * s, 0.03 * s, 0.01), ctx.M('#27303d', 0.4), 0, -0.06 * s, 0.13 * s, false));
  }
  return g;
}

export const ENEMIES_W3: Record<string, EnemyBuilder> = {
  // whoami: a hand mirror fogged over, so it can't tell who is looking
  'w3-mirror': (ctx) => {
    const g = new THREE.Group(); ctx.inner.add(g);
    const frame = mesh(cyl(0.52, 0.52, 0.3, 32), ctx.M('#b9a3e3', 0.3), 0, 1.05, 0); frame.rotation.x = Math.PI / 2; g.add(frame);
    const back = mesh(sphere(0.5, 24), ctx.M('#9a82cf', 0.35), 0, 1.05, -0.1); back.scale.z = 0.55; g.add(back);
    const glass = mesh(cyl(0.43, 0.43, 0.04, 32), ctx.M('#dff3ff', 0.15, { transparent: true, opacity: 0.9 }), 0, 1.05, 0.15); glass.rotation.x = Math.PI / 2; g.add(glass);
    for (const [x, y, r] of [[-0.18, 1.2, 0.13], [0.15, 0.9, 0.16], [0.2, 1.25, 0.1]]) g.add(mesh(sphere(r, 12), ctx.M('#ffffff', 0.9, { transparent: true, opacity: 0.55 }), x, y, 0.17, false));
    g.add(mesh(cyl(0.07, 0.09, 0.6, 12), ctx.M('#9a82cf', 0.35), 0, 0.3, 0));
    g.add(mesh(sphere(0.1, 12), ctx.M('#ffd36b', 0.3), 0, 0.02, 0));
    g.add(ctx.eyes(0.14, 0.07, 1.08, 0.2));
    const q = mesh(new THREE.PlaneGeometry(0.34, 0.34), label('?', null, '#6d55b8', 96, 96), 0, 1.75, 0, false); g.add(q);
    ctx.idle.push((t) => { g.rotation.z = Math.sin(t * 1.3) * 0.12; q.position.y = 1.75 + Math.sin(t * 2.2) * 0.05; });
    ctx.height = 1.08; ctx.float = 0.12;
  },

  // id: a beetle whose shell is an ID badge (uid, gid, groups)
  'w3-beetle': (ctx) => {
    const body = mesh(sphere(0.5, 24), ctx.M('#3f7fd9', 0.3), 0, 0.45, 0); body.scale.set(1, 0.7, 1.2); ctx.inner.add(body);
    ctx.inner.add(mesh(sphere(0.26, 18), ctx.M('#2b4f8f', 0.35), 0, 0.5, 0.55));
    const badge = mesh(rbox(0.62, 0.42, 0.05, 0.05), label('uid', '#fff6e0', '#2b4f8f', 128, 88), 0, 0.82, 0.05); badge.rotation.x = -0.5; ctx.inner.add(badge);
    ctx.inner.add(mesh(cyl(0.02, 0.02, 0.3, 6), ctx.M('#c9d3dc', 0.3), 0, 0.98, -0.08));
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const leg = mesh(capsule(0.04, 0.26), ctx.M('#22324f', 0.5), s * 0.48, 0.18, -0.25 + i * 0.25); leg.rotation.z = s * 1.0; ctx.inner.add(leg);
    }
    const ants: THREE.Mesh[] = [];
    for (const s of [-1, 1]) { const a = mesh(capsule(0.025, 0.36), ctx.M('#22324f', 0.5), s * 0.1, 0.82, 0.68); a.rotation.set(0.5, 0, -s * 0.4); ctx.inner.add(a); ants.push(a); }
    ctx.inner.add(ctx.eyes(0.1, 0.06, 0.56, 0.78));
    ctx.idle.push((t) => ants.forEach((a, i) => { a.rotation.z = (i ? 0.4 : -0.4) + Math.sin(t * 5 + i) * 0.15; }));
    ctx.height = 0.6;
  },

  // ls -l: a goblin with a padlock belly that reads rwx
  'w3-goblin': (ctx) => {
    const c = '#6fc9b8';
    ctx.inner.add(mesh(sphere(0.45, 24), ctx.M(c, 0.4), 0, 0.7, 0));
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.13, 0.5, 12), ctx.M(c, 0.4), s * 0.42, 0.98, 0); ear.rotation.z = -s * 1.1; ctx.inner.add(ear);
      ctx.inner.add(mesh(capsule(0.08, 0.18), ctx.M('#4ea595', 0.45), s * 0.2, 0.15, 0));
    }
    const lock = padlock(ctx, 0, 0.55, 0.42, 0.85, '#f0b43c', 'rwx'); ctx.inner.add(lock);
    ctx.inner.add(ctx.eyes(0.14, 0.08, 0.9, 0.4));
    const grin = mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 14, Math.PI), ctx.M('#1d3b36', 0.4), 0, 0.82, 0.43); grin.rotation.z = Math.PI; ctx.inner.add(grin);
    const shackle = lock.getObjectByName('shackle')!;
    ctx.idle.push((t) => { shackle.position.y = 0.21 + Math.max(0, Math.sin(t * 3)) * 0.06; });
    ctx.height = 0.9;
  },

  // id -Gn: three snowballs roped together, a group
  'w3-trio': (ctx) => {
    const balls: THREE.Group[] = [];
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group(); b.position.x = (i - 1) * 0.62; ctx.inner.add(b); balls.push(b);
      const r = i === 1 ? 0.34 : 0.28;
      b.add(mesh(sphere(r, 20), ctx.M('#f4f8ff', 0.7), 0, r, 0));
      b.add(ctx.eyes(0.09, 0.05, r * 1.15, r * 0.9));
      b.add(mesh(new THREE.ConeGeometry(0.04, 0.16, 8), ctx.M('#ff9a52', 0.4), 0, r * 0.95, r + 0.05).rotateX(Math.PI / 2));
    }
    const rope = mesh(cyl(0.035, 0.035, 1.4, 8), ctx.M('#d9534f', 0.6), 0, 0.3, 0.12); rope.rotation.z = Math.PI / 2; ctx.inner.add(rope);
    ctx.idle.push((t) => balls.forEach((b, i) => { b.position.y = Math.max(0, Math.sin(t * 4 - i * 1.2)) * 0.12; }));
    ctx.height = 0.4;
  },

  // ls -l deploy.sh: a script scroll fast asleep (no x bit, so it never runs)
  'w3-script': (ctx) => {
    const sc = mesh(cyl(0.3, 0.3, 1.0, 22), ctx.M('#f6e7c6', 0.55), 0, 0.75, 0); ctx.inner.add(sc);
    for (const y of [0.22, 1.28]) ctx.inner.add(mesh(cyl(0.36, 0.36, 0.08, 20), ctx.M('#8c6a55', 0.5), 0, y, 0));
    ctx.inner.add(mesh(new THREE.PlaneGeometry(0.42, 0.2), label('.sh', '#fff6e0', '#5b3b22', 128, 60), 0, 0.55, 0.305, false));
    for (const s of [-1, 1]) ctx.inner.add(mesh(rbox(0.14, 0.03, 0.03, 0.01), ctx.M('#3a2a20', 0.4), s * 0.12, 0.95, 0.3, false));
    const zs: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) { const z = mesh(new THREE.PlaneGeometry(0.2, 0.2), label('z', null, '#6d7fa8', 64, 64), 0.3, 1.4, 0.1, false); ctx.inner.add(z); zs.push(z); }
    ctx.idle.push((t) => zs.forEach((z, i) => { const k = (t * 0.5 + i / 3) % 1; z.position.set(0.3 + k * 0.3, 1.35 + k * 0.6, 0.1); z.scale.setScalar(0.6 + k); }));
    ctx.height = 0.95; ctx.float = 0.05;
  },

  // ls -l /srv: a frosted window pane hiding who owns the folders behind it
  'w3-pane': (ctx) => {
    ctx.inner.add(mesh(rbox(1.1, 1.1, 0.42, 0.1), ctx.M('#7aa6c9', 0.4), 0, 0.85, 0));
    ctx.inner.add(mesh(rbox(0.94, 0.94, 0.06, 0.04), ctx.M('#e8f4ff', 0.15, { transparent: true, opacity: 0.85 }), 0, 0.85, 0.2));
    ctx.inner.add(mesh(rbox(0.06, 0.94, 0.08, 0.02), ctx.M('#7aa6c9', 0.4), 0, 0.85, 0.22));
    ctx.inner.add(mesh(rbox(0.94, 0.06, 0.08, 0.02), ctx.M('#7aa6c9', 0.4), 0, 0.85, 0.22));
    for (let i = 0; i < 6; i++) { const f = mesh(new THREE.OctahedronGeometry(0.06, 0), ctx.M('#ffffff', 0.6), -0.35 + (i % 3) * 0.35, 0.55 + Math.floor(i / 3) * 0.62, 0.25, false); ctx.inner.add(f); }
    ctx.inner.add(ctx.eyes(0.2, 0.07, 1.0, 0.26));
    ctx.inner.add(mesh(rbox(1.2, 0.12, 0.5, 0.05), ctx.M('#ffffff', 0.8), 0, 1.45, 0.02));
    ctx.inner.add(mesh(cyl(0.06, 0.08, 0.3, 8), ctx.M('#7aa6c9', 0.5), 0, 0.15, 0));
    ctx.height = 1.0; ctx.float = 0.08;
  },

  // ls -ld: a gate guard with an empty key ring; you may see the gate, not go through it
  'w3-gatekeeper': (ctx) => {
    ctx.inner.add(mesh(capsule(0.34, 0.6), ctx.M('#8d7bb8', 0.45), 0, 0.72, 0));
    ctx.inner.add(mesh(sphere(0.3, 20), ctx.M('#f1d2b6', 0.5), 0, 1.38, 0));
    const helm = mesh(sphere(0.33, 20, ), ctx.M('#5c6b8a', 0.3), 0, 1.48, -0.02); helm.scale.y = 0.7; ctx.inner.add(helm);
    ctx.inner.add(mesh(new THREE.ConeGeometry(0.06, 0.22, 8), ctx.M('#e86a5a', 0.4), 0, 1.78, 0));
    ctx.inner.add(ctx.eyes(0.11, 0.06, 1.4, 0.27));
    // the gate it holds: posts and bars
    const gate = new THREE.Group(); gate.position.set(0, 0.6, 0.42); ctx.inner.add(gate);
    for (const x of [-0.42, 0.42]) gate.add(mesh(rbox(0.1, 1.1, 0.1, 0.03), ctx.M('#a3845c', 0.6), x, 0, 0));
    for (let i = 0; i < 4; i++) gate.add(mesh(cyl(0.025, 0.025, 0.8, 6), ctx.M('#c9d3dc', 0.3), -0.27 + i * 0.18, 0, 0));
    gate.add(mesh(rbox(0.94, 0.08, 0.08, 0.02), ctx.M('#a3845c', 0.6), 0, 0.4, 0));
    gate.add(padlock(ctx, 0, -0.05, 0.08, 0.45, '#f0b43c'));
    const ring = mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 20), ctx.M('#e6b955', 0.2), 0.5, 0.75, 0.15); ctx.inner.add(ring);
    ctx.idle.push((t) => { ring.rotation.y = Math.sin(t * 2) * 0.6; });
    ctx.height = 1.4;
  },

  // chmod +x: a gear frozen in ice, unable to turn until it may run
  'w3-gear': (ctx) => {
    const gear = new THREE.Group(); gear.position.y = 0.75; ctx.inner.add(gear);
    const gm = ctx.M('#e09a4f', 0.35);
    const hub = mesh(cyl(0.38, 0.38, 0.18, 24), gm, 0, 0, 0); hub.rotation.x = Math.PI / 2; gear.add(hub);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const tooth = mesh(rbox(0.14, 0.18, 0.16, 0.03), gm, Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0); tooth.rotation.z = a; gear.add(tooth); }
    gear.add(mesh(new THREE.PlaneGeometry(0.3, 0.2), label('x', null, '#7a3c00', 64, 48), 0, -0.14, 0.095, false));
    gear.add(ctx.eyes(0.13, 0.06, 0.08, 0.1));
    ctx.inner.add(mesh(rbox(1.2, 1.2, 0.5, 0.14), ctx.M('#bfe6ff', 0.1, { transparent: true, opacity: 0.45 }), 0, 0.75, 0));
    ctx.inner.add(mesh(rbox(1.25, 0.12, 0.55, 0.05), ctx.M('#ffffff', 0.8), 0, 1.38, 0));
    ctx.idle.push((t) => { gear.rotation.z = Math.sin(t * 9) * 0.04; });
    ctx.height = 0.85;
  },

  // ./deploy.sh: a marmot that pops out of its burrow when a script really runs
  'w3-marmot': (ctx) => {
    const ring = mesh(new THREE.TorusGeometry(0.42, 0.12, 8, 24), ctx.M('#9a7b5f', 0.8), 0, 0.06, 0); ring.rotation.x = Math.PI / 2; ctx.inner.add(ring);
    ctx.inner.add(mesh(cyl(0.38, 0.38, 0.04, 20), ctx.M('#3a2c22', 0.9), 0, 0.03, 0, false));
    const m = new THREE.Group(); ctx.inner.add(m);
    const c = ctx.M('#b9855a', 0.55);
    m.add(mesh(capsule(0.3, 0.45), c, 0, 0.55, 0));
    m.add(mesh(sphere(0.18, 14), ctx.M('#f0d2ad', 0.5), 0, 0.5, 0.2));
    for (const s of [-1, 1]) m.add(mesh(sphere(0.08, 10), c, s * 0.2, 1.0, 0));
    m.add(mesh(rbox(0.1, 0.1, 0.04, 0.02), ctx.M('#ffffff', 0.3), 0, 0.68, 0.3));
    m.add(mesh(sphere(0.05, 8), ctx.M('#3a2c22', 0.3), 0, 0.8, 0.31));
    m.add(ctx.eyes(0.1, 0.05, 0.88, 0.25));
    m.add(mesh(new THREE.PlaneGeometry(0.3, 0.16), label('./', '#fff6e0', '#5b3b22', 96, 52), 0, 0.42, 0.33, false));
    ctx.idle.push((t) => { m.position.y = -0.15 + Math.abs(Math.sin(t * 1.8)) * 0.15; });
    ctx.height = 0.85;
  },

  // chmod 600: a snow owl that reads diaries nobody locked
  'w3-owl': (ctx) => {
    const body = mesh(sphere(0.45, 22), ctx.M('#f6f8fb', 0.6), 0, 0.6, 0); body.scale.y = 1.15; ctx.inner.add(body);
    const head = new THREE.Group(); head.position.y = 1.1; ctx.inner.add(head);
    head.add(mesh(sphere(0.32, 20), ctx.M('#f6f8fb', 0.6), 0, 0, 0));
    for (const s of [-1, 1]) {
      head.add(mesh(sphere(0.11, 14), ctx.M('#ffd36b', 0.3), s * 0.12, 0.02, 0.24));
      head.add(mesh(sphere(0.06, 10), ctx.M('#1d1a22', 0.15), s * 0.12, 0.02, 0.33, false));
      const tuft = mesh(new THREE.ConeGeometry(0.06, 0.18, 8), ctx.M('#dfe6ee', 0.6), s * 0.2, 0.28, 0); tuft.rotation.z = -s * 0.4; head.add(tuft);
    }
    head.add(mesh(new THREE.ConeGeometry(0.05, 0.12, 8), ctx.M('#e6a23c', 0.4), 0, -0.1, 0.3).rotateX(Math.PI));
    for (let i = 0; i < 5; i++) ctx.inner.add(mesh(sphere(0.035, 6), ctx.M('#5c6b8a', 0.6), -0.16 + (i % 3) * 0.16, 0.45 + Math.floor(i / 3) * 0.18, 0.43, false));
    const book = mesh(rbox(0.36, 0.26, 0.08, 0.03), ctx.M('#f29ab8', 0.5), 0, 0.62, 0.5); book.rotation.x = -0.4; ctx.inner.add(book);
    for (const s of [-1, 1]) { const w = mesh(sphere(0.2, 12), ctx.M('#e3e8ef', 0.6), s * 0.42, 0.65, 0.05); w.scale.set(0.5, 1.2, 0.9); ctx.inner.add(w); }
    ctx.idle.push((t) => { head.rotation.z = Math.sin(t * 1.4) * 0.25; });
    ctx.height = 1.1;
  },

  // chmod go-w: an imp that scribbles on anything everyone may write
  'w3-imp': (ctx) => {
    const c = '#b07ee8';
    ctx.inner.add(mesh(sphere(0.4, 22), ctx.M(c, 0.4), 0, 0.6, 0));
    for (const s of [-1, 1]) {
      const horn = mesh(new THREE.ConeGeometry(0.07, 0.25, 10), ctx.M('#ffe6a8', 0.4), s * 0.2, 1.02, 0); horn.rotation.z = -s * 0.35; ctx.inner.add(horn);
      ctx.inner.add(mesh(capsule(0.07, 0.15), ctx.M('#8e5cc9', 0.45), s * 0.17, 0.15, 0));
    }
    const tail = mesh(capsule(0.04, 0.5), ctx.M('#8e5cc9', 0.45), 0, 0.4, -0.42); tail.rotation.x = 0.9; ctx.inner.add(tail);
    ctx.inner.add(ctx.eyes(0.13, 0.07, 0.72, 0.35));
    const pencil = new THREE.Group(); pencil.position.set(0.42, 0.62, 0.25); ctx.inner.add(pencil);
    pencil.add(mesh(cyl(0.05, 0.05, 0.5, 6), ctx.M('#ffd36b', 0.4), 0, 0, 0));
    pencil.add(mesh(new THREE.ConeGeometry(0.05, 0.12, 6), ctx.M('#f1d2b6', 0.5), 0, -0.31, 0).rotateX(Math.PI));
    pencil.add(mesh(cyl(0.05, 0.05, 0.08, 6), ctx.M('#ff8fb0', 0.5), 0, 0.29, 0));
    const tag = mesh(new THREE.PlaneGeometry(0.36, 0.16), label('-w-', '#fff6e0', '#6d3fa8', 112, 52), 0, 0.45, 0.4, false); ctx.inner.add(tag);
    ctx.idle.push((t) => { pencil.rotation.z = 0.5 + Math.sin(t * 8) * 0.25; pencil.rotation.x = Math.cos(t * 8) * 0.2; });
    ctx.height = 0.72;
  },

  // chmod a+r: a penguin hugging a note so the others can't read it
  'w3-penguin': (ctx) => {
    const body = mesh(capsule(0.34, 0.5), ctx.M('#2b3242', 0.4), 0, 0.62, 0); ctx.inner.add(body);
    const belly = mesh(sphere(0.3, 18), ctx.M('#f6f8fb', 0.5), 0, 0.55, 0.12); belly.scale.set(0.9, 1.3, 0.8); ctx.inner.add(belly);
    ctx.inner.add(ctx.eyes(0.11, 0.06, 1.0, 0.3));
    ctx.inner.add(mesh(new THREE.ConeGeometry(0.06, 0.16, 8), ctx.M('#ff9a52', 0.4), 0, 0.9, 0.36).rotateX(Math.PI / 2));
    for (const s of [-1, 1]) ctx.inner.add(mesh(rbox(0.18, 0.05, 0.26, 0.02), ctx.M('#ff9a52', 0.4), s * 0.14, 0.03, 0.1));
    const flips: THREE.Mesh[] = [];
    for (const s of [-1, 1]) { const f = mesh(capsule(0.06, 0.32), ctx.M('#2b3242', 0.4), s * 0.3, 0.6, 0.18); f.rotation.set(0.6, 0, s * 0.9); ctx.inner.add(f); flips.push(f); }
    ctx.inner.add(mesh(rbox(0.4, 0.3, 0.03, 0.02), label('r--', '#fff6e0', '#2b3242', 112, 80), 0, 0.6, 0.38));
    ctx.idle.push((t) => flips.forEach((f, i) => { f.rotation.z = (i ? 0.9 : -0.9) + Math.sin(t * 3 + i) * 0.1; }));
    ctx.height = 1.0;
  },

  // sudo cat: a hermit crab whose shell is a vault only root may open
  'w3-crab': (ctx) => {
    const c = ctx.M('#ef7b62', 0.4);
    const body = mesh(sphere(0.32, 18), c, 0, 0.32, 0.15); body.scale.set(1.2, 0.7, 1); ctx.inner.add(body);
    const vault = mesh(rbox(0.8, 0.7, 0.7, 0.14), ctx.M('#8a96a8', 0.3), 0, 0.68, -0.2); ctx.inner.add(vault);
    const dial = mesh(cyl(0.16, 0.16, 0.06, 18), ctx.M('#d6dde6', 0.2), 0, 0.72, 0.17); dial.rotation.x = Math.PI / 2; ctx.inner.add(dial);
    ctx.inner.add(mesh(rbox(0.04, 0.12, 0.04, 0.01), ctx.M('#3a4250', 0.3), 0, 0.8, 0.2));
    for (const s of [-1, 1]) {
      const stalk = mesh(cyl(0.025, 0.025, 0.22, 6), c, s * 0.1, 0.5, 0.4); ctx.inner.add(stalk);
      ctx.inner.add(mesh(sphere(0.06, 10), ctx.M('#1d1a22', 0.15), s * 0.1, 0.63, 0.42, false));
      for (let i = 0; i < 3; i++) { const leg = mesh(capsule(0.03, 0.2), c, s * 0.4, 0.15, 0.05 + i * 0.12); leg.rotation.z = s * 1.1; ctx.inner.add(leg); }
    }
    const claws: THREE.Group[] = [];
    for (const s of [-1, 1]) {
      const cl = new THREE.Group(); cl.position.set(s * 0.42, 0.35, 0.42); ctx.inner.add(cl); claws.push(cl);
      cl.add(mesh(sphere(0.13, 12), c, 0, 0, 0));
      const pin = mesh(new THREE.ConeGeometry(0.05, 0.18, 8), c, s * 0.02, 0.12, 0.06); pin.rotation.x = 0.6; cl.add(pin);
    }
    ctx.idle.push((t) => { dial.rotation.y = t * 0.8; claws.forEach((cl, i) => { cl.rotation.x = Math.max(0, Math.sin(t * 4 + i * 1.5)) * -0.5; }); });
    ctx.height = 0.6;
  },

  // chgrp: a rope knot tied to the wrong team
  'w3-knot': (ctx) => {
    const k = mesh(new THREE.TorusKnotGeometry(0.34, 0.11, 72, 10, 2, 3), ctx.M('#e3b06a', 0.8), 0, 0.8, 0); ctx.inner.add(k);
    const tag = new THREE.Group(); tag.position.set(0, 0.32, 0.25); ctx.inner.add(tag);
    tag.add(mesh(rbox(0.46, 0.22, 0.03, 0.03), label('group', '#fff6e0', '#7a4e35', 128, 60), 0, 0, 0));
    ctx.inner.add(mesh(cyl(0.01, 0.01, 0.2, 4), ctx.M('#7a4e35', 0.6), 0, 0.45, 0.25));
    ctx.inner.add(ctx.eyes(0.13, 0.07, 0.86, 0.42));
    ctx.idle.push((t) => { k.rotation.z = Math.sin(t * 0.9) * 0.3; tag.rotation.z = Math.sin(t * 2.4) * 0.2; });
    ctx.height = 0.86; ctx.float = 0.1;
  },

  // chown: a flag planted on a file by the wrong owner
  'w3-flag': (ctx) => {
    ctx.inner.add(mesh(cyl(0.04, 0.05, 1.7, 8), ctx.M('#c9d3dc', 0.3), -0.35, 0.85, 0));
    ctx.inner.add(mesh(sphere(0.07, 10), ctx.M('#ffd36b', 0.3), -0.35, 1.72, 0));
    ctx.inner.add(mesh(new THREE.ConeGeometry(0.4, 0.3, 6), ctx.M('#ffffff', 0.8), -0.35, 0.13, 0));
    const flag = new THREE.Group(); flag.position.set(-0.33, 1.35, 0); ctx.inner.add(flag);
    const cloth = mesh(rbox(0.8, 0.5, 0.04, 0.02), ctx.M('#e86a5a', 0.5), 0.4, 0, 0); flag.add(cloth);
    flag.add(mesh(new THREE.PlaneGeometry(0.5, 0.18), label('owner?', null, '#ffffff', 128, 48), 0.42, -0.1, 0.03, false));
    flag.add(ctx.eyes(0.12, 0.05, 0.1, 0.03).translateX(0.4));
    ctx.idle.push((t) => { flag.rotation.y = Math.sin(t * 3) * 0.25; cloth.rotation.y = Math.sin(t * 3 + 1) * 0.1; });
    ctx.height = 1.4;
  },

  // tee: a T-shaped pipe totem: one stream in, out to the screen and into a file
  'w3-tee': (ctx) => {
    const pm = ctx.M('#5aa9a0', 0.3);
    ctx.inner.add(mesh(cyl(0.22, 0.26, 1.2, 18), pm, 0, 0.6, 0));
    const bar = mesh(cyl(0.2, 0.2, 1.4, 18), pm, 0, 1.25, 0); bar.rotation.z = Math.PI / 2; ctx.inner.add(bar);
    for (const s of [-1, 1]) { const rim = mesh(cyl(0.26, 0.26, 0.1, 18), ctx.M('#3f857d', 0.3), s * 0.72, 1.25, 0); rim.rotation.z = Math.PI / 2; ctx.inner.add(rim); }
    ctx.inner.add(mesh(cyl(0.3, 0.3, 0.1, 18), ctx.M('#3f857d', 0.3), 0, 0.05, 0));
    ctx.inner.add(ctx.eyes(0.1, 0.06, 0.9, 0.24));
    ctx.inner.add(mesh(new THREE.PlaneGeometry(0.34, 0.16), label('tee', '#fff6e0', '#2f6b64', 112, 52), 0, 0.6, 0.27, false));
    const drops: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) { const d = mesh(sphere(0.06, 10), glow(0.5, 1.4, 2.2), 0, 0, 0, false); ctx.inner.add(d); drops.push(d); }
    ctx.idle.push((t) => drops.forEach((d, i) => { const k = (t * 0.7 + (i >> 1) * 0.5) % 1; const s = i % 2 ? 1 : -1; d.position.set(s * (0.8 + k * 0.4), 1.25 - k * k * 0.9, 0); }));
    ctx.height = 1.25;
  },

  // tee -a: a snowman scribe that keeps adding lines to the welcome sign
  'w3-scribe': (ctx) => {
    const snow = ctx.M('#f6f8fb', 0.7);
    ctx.inner.add(mesh(sphere(0.42, 20), snow, 0, 0.4, 0));
    ctx.inner.add(mesh(sphere(0.3, 18), snow, 0, 0.98, 0));
    const scarf = mesh(new THREE.TorusGeometry(0.24, 0.07, 8, 20), ctx.M('#4f8fe0', 0.5), 0, 0.76, 0); scarf.rotation.x = Math.PI / 2; ctx.inner.add(scarf);
    ctx.inner.add(mesh(cyl(0.2, 0.22, 0.04, 16), ctx.M('#2b3242', 0.4), 0, 1.25, 0));
    ctx.inner.add(mesh(cyl(0.14, 0.14, 0.24, 16), ctx.M('#2b3242', 0.4), 0, 1.38, 0));
    ctx.inner.add(ctx.eyes(0.1, 0.05, 1.04, 0.26));
    ctx.inner.add(mesh(new THREE.ConeGeometry(0.04, 0.18, 8), ctx.M('#ff9a52', 0.4), 0, 0.96, 0.34).rotateX(Math.PI / 2));
    const sheet = mesh(rbox(0.5, 0.62, 0.03, 0.02), label('>>', '#fff6e0', '#2b3a55', 96, 120), -0.35, 0.55, 0.38); sheet.rotation.y = 0.4; ctx.inner.add(sheet);
    const quill = new THREE.Group(); quill.position.set(0.38, 0.6, 0.35); ctx.inner.add(quill);
    const feather = mesh(sphere(0.12, 10), ctx.M('#7fc4ff', 0.5), 0, 0.2, 0); feather.scale.set(0.35, 1.4, 0.2); quill.add(feather);
    quill.add(mesh(cyl(0.012, 0.012, 0.3, 4), ctx.M('#2b3242', 0.4), 0, 0, 0));
    ctx.idle.push((t) => { quill.rotation.z = 0.4 + Math.sin(t * 6) * 0.2; quill.position.y = 0.6 + Math.sin(t * 1.5) * 0.05; });
    ctx.height = 1.0;
  },

  // chown apache: a web spider that can't reach a page owned by root
  'w3-spider': (ctx) => {
    const c = ctx.M('#46415e', 0.35);
    const body = mesh(sphere(0.38, 20), c, 0, 0.55, -0.1); body.scale.set(1, 0.85, 1.1); ctx.inner.add(body);
    ctx.inner.add(mesh(sphere(0.24, 16), c, 0, 0.55, 0.3));
    for (let i = 0; i < 4; i++) ctx.inner.add(mesh(sphere(0.04, 8), glow(2.4, 1.4, 0.5), -0.1 + (i % 2) * 0.2, 0.62 + Math.floor(i / 2) * 0.08, 0.52, false));
    const legs: THREE.Mesh[] = [];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const leg = mesh(capsule(0.035, 0.5), ctx.M('#5d5780', 0.4), s * 0.45, 0.35, -0.35 + i * 0.22); leg.rotation.set(0, 0, s * 0.9); ctx.inner.add(leg); legs.push(leg);
    }
    const web = mesh(new THREE.RingGeometry(0.2, 0.5, 8, 2), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.7 }), 0, 1.25, -0.2, false); ctx.inner.add(web);
    ctx.inner.add(mesh(new THREE.PlaneGeometry(0.4, 0.16), label('www', '#fff6e0', '#46415e', 112, 52), 0, 0.85, 0.02, false));
    ctx.idle.push((t) => legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 6 + i) * 0.18; }));
    ctx.height = 0.65;
  },

  // the boss: a root troll holding root's key ring, with a # (the root prompt) on its belly
  'w3-troll': (ctx) => {
    ctx.big = true;
    const skin = ctx.M('#8fb9a8', 0.55);
    const body = mesh(sphere(1.0, 32), skin, 0, 1.25, 0); body.scale.set(1.1, 1.05, 0.9); ctx.inner.add(body);
    ctx.inner.add(mesh(sphere(0.62, 28), skin, 0, 2.4, 0.15));
    const belly = mesh(sphere(0.6, 24), ctx.M('#d4e6dc', 0.6), 0, 1.15, 0.45); belly.scale.set(1, 1.1, 0.5); ctx.inner.add(belly);
    ctx.inner.add(mesh(new THREE.PlaneGeometry(0.5, 0.5), label('#', null, '#7a3c00', 96, 96), 0, 1.2, 0.76, false));
    ctx.inner.add(ctx.eyes(0.22, 0.1, 2.5, 0.68));
    for (const s of [-1, 1]) {
      const brow = mesh(rbox(0.3, 0.07, 0.06, 0.02), ctx.M('#3c5a4c', 0.4), s * 0.22, 2.68, 0.7); brow.rotation.z = s * 0.35; ctx.inner.add(brow);
      const tusk = mesh(new THREE.ConeGeometry(0.06, 0.22, 8), ctx.M('#fff7ea', 0.3), s * 0.2, 2.2, 0.66); ctx.inner.add(tusk);
      const ear = mesh(new THREE.ConeGeometry(0.16, 0.45, 10), skin, s * 0.62, 2.55, 0.1); ear.rotation.z = -s * 1.2; ctx.inner.add(ear);
      ctx.inner.add(mesh(capsule(0.22, 0.4), skin, s * 0.45, 0.25, 0.05));
      const arm = mesh(capsule(0.2, 0.7), skin, s * 1.1, 1.3, 0.2); arm.rotation.z = s * 0.5; ctx.inner.add(arm);
    }
    ctx.inner.add(mesh(sphere(0.12, 12), ctx.M('#6f9c88', 0.5), 0, 2.38, 0.76));
    // a crown made of padlocks, and root's key ring in one hand
    for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; const p = padlock(ctx, Math.sin(a) * 0.5, 2.95, Math.cos(a) * 0.35, 0.42, '#f0b43c'); p.rotation.y = a; ctx.inner.add(p); }
    const keys = new THREE.Group(); keys.position.set(1.45, 0.75, 0.45); ctx.inner.add(keys);
    keys.add(mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 24), ctx.M('#e6b955', 0.2), 0, 0, 0));
    for (let i = 0; i < 4; i++) {
      const k = new THREE.Group(); k.rotation.z = -0.6 + i * 0.4; keys.add(k);
      k.add(mesh(cyl(0.03, 0.03, 0.45, 6), ctx.M('#e6b955', 0.2), 0, -0.42, 0));
      k.add(mesh(rbox(0.12, 0.08, 0.03, 0.01), ctx.M('#e6b955', 0.2), 0.05, -0.6, 0));
    }
    ctx.idle.push((t) => { keys.rotation.z = Math.sin(t * 1.6) * 0.3; body.scale.y = 1.05 + Math.sin(t * 2) * 0.02; });
    ctx.height = 2.5;
  },
};

// World 4's enemy models, Seeker's Woods: woodland toys that each hint at their command. A moth
// that hides (find -name), an owl that hoots in mixed case (-iname), a snail shell with nobody home
// (-empty), a toad bloated with bytes (-size), a crow that says "not" (!), a firefly that lights up
// its word (grep), a magpie that keeps only names (grep -l) and, as the boss, a bramble hoarding
// leftover .tmp files and an old host name. Rounded shapes from primitives; see enemies.ts.
import * as THREE from 'three';
import { rbox, sphere, cyl, capsule, mesh, labelTexture } from './util.ts';
import type { EnemyBuilder, EnemyCtx } from './enemies.ts';

/** A small sign or tag with text on it (it doesn't flash, so it stays readable). */
function tag(text: string, w: number, h: number, colors: { bg: string; fg: string; border?: string } = { bg: '#fff6e0', fg: '#3b2a1a' }): THREE.Mesh {
  const tex = labelTexture(text, { bg: colors.bg, fg: colors.fg, border: colors.border, w: Math.round(256 * Math.max(1, w / h / 2.6)), h: 96 });
  return mesh(rbox(w, h, 0.04, Math.min(0.04, h / 3)), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }), 0, 0, 0, false);
}
/** A glowing material that ignores the lights (fireflies, lantern eyes). */
const glow = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });

/** A bird's beak: a cone pointing +z. */
function beak(ctx: EnemyCtx, c: string, r: number, len: number, y: number, z: number): THREE.Mesh {
  const b = mesh(new THREE.ConeGeometry(r, len, 12), ctx.M(c, 0.4), 0, y, z + len / 2);
  b.rotation.x = Math.PI / 2;
  return b;
}

const moth: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const fur = M('#c9b8e0', 0.85), wingC = M('#a996cf', 0.7), spot = M('#5b4a86', 0.5);
  inner.add(mesh(capsule(0.17, 0.4), fur, 0, 0.95, -0.05));
  inner.add(mesh(sphere(0.2, 18), fur, 0, 1.36, 0.04));
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.1, 1.05, -0.08); inner.add(pivot);
    const up = mesh(sphere(0.46, 20), wingC, s * 0.42, 0.12, 0); up.scale.set(1, 0.8, 0.1); pivot.add(up);
    const lo = mesh(sphere(0.3, 16), wingC, s * 0.3, -0.36, 0.02); lo.scale.set(1, 0.9, 0.1); pivot.add(lo);
    // a "*" eye spot on each wing: the glob it hides behind
    pivot.add(mesh(new THREE.IcosahedronGeometry(0.1, 0), spot, s * 0.5, 0.14, 0.06));
    idle.push((t) => { pivot.rotation.y = s * (0.35 + Math.sin(t * 6.5) * 0.45); });
    const ant = mesh(capsule(0.02, 0.34), M('#5b4a86', 0.5), s * 0.1, 1.62, 0.1); ant.rotation.z = -s * 0.45; inner.add(ant);
    inner.add(mesh(sphere(0.05, 10), M('#e8dcff', 0.4), s * 0.2, 1.8, 0.12));
  }
  inner.add(ctx.eyes(0.09, 0.06, 1.4, 0.2));
  ctx.height = 1.36; ctx.float = 0.2;
};

const sprite: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  inner.add(mesh(rbox(0.62, 0.82, 0.07, 0.04), M('#fffaf0', 0.6), 0, 1.0, 0));
  const ear = mesh(new THREE.ConeGeometry(0.13, 0.02, 3), M('#e8dcc4', 0.6), 0.26, 1.36, 0.05); ear.rotation.set(Math.PI / 2, 0, Math.PI / 4); inner.add(ear);
  for (let i = 0; i < 3; i++) inner.add(mesh(rbox(0.38 - i * 0.06, 0.04, 0.02, 0.01), M('#9bb3c9', 0.6), -0.04, 0.84 - i * 0.1, 0.05));
  // a wisp of green-gold light circling above it
  const wisp = mesh(sphere(0.12, 14), glow(1.6, 1.9, 0.9), 0, 1.6, 0, false); inner.add(wisp);
  idle.push((t) => { wisp.position.set(Math.sin(t * 2.2) * 0.12, 1.6 + Math.sin(t * 3.1) * 0.05, Math.cos(t * 2.2) * 0.12); });
  // the tiny map it lost track of, held out to one side
  const map = tag('map.txt', 0.5, 0.2, { bg: '#f3e2b5', fg: '#5b3b22', border: '#b88a56' }); map.position.set(0.55, 0.7, 0.1); map.rotation.z = -0.25; inner.add(map);
  for (const s of [-1, 1]) inner.add(mesh(capsule(0.035, 0.2), M('#fffaf0', 0.6), s * 0.36, 0.78, 0.02).rotateZ(s * 0.9));
  inner.add(ctx.eyes(0.13, 0.065, 1.12, 0.06));
  ctx.height = 1.1; ctx.float = 0.16;
};

const owl: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const body = M('#a07a58', 0.75), belly = M('#e7d2b3', 0.8);
  const b = mesh(sphere(0.5, 24), body, 0, 0.62, 0); b.scale.set(1, 1.12, 0.92); inner.add(b);
  const bl = mesh(sphere(0.36, 20), belly, 0, 0.52, 0.2); bl.scale.set(1, 1.1, 0.7); inner.add(bl);
  const head = new THREE.Group(); head.position.y = 1.05; inner.add(head);
  head.add(mesh(sphere(0.38, 22), body, 0, 0.08, 0));
  for (const s of [-1, 1]) { const tuft = mesh(new THREE.ConeGeometry(0.1, 0.3, 10), body, s * 0.24, 0.42, 0); tuft.rotation.z = -s * 0.35; head.add(tuft); }
  // one big eye and one small one: upper case and lower case
  for (const [s, r] of [[-1, 0.15], [1, 0.09]] as const) {
    head.add(mesh(cyl(r * 1.35, r * 1.35, 0.04, 18), M('#fff6d8', 0.5), s * 0.15, 0.12, 0.33).rotateX(Math.PI / 2));
    const p = mesh(sphere(r, 14), M('#1d1a22', 0.15), s * 0.15, 0.12, 0.34); p.scale.z = 0.4; head.add(p);
  }
  head.add(beak(ctx, '#f2b84b', 0.05, 0.12, -0.04, 0.33));
  idle.push((t) => { head.rotation.z = Math.sin(t * 1.4) * 0.22; head.rotation.y = Math.sin(t * 0.7) * 0.3; });
  const sign = tag('Aa', 0.34, 0.2, { bg: '#fff6e0', fg: '#6b4a2e' }); sign.position.set(0, 0.48, 0.47); inner.add(sign);
  for (const s of [-1, 1]) inner.add(mesh(sphere(0.07, 10), M('#f2b84b', 0.4), s * 0.16, 0.06, 0.18));
  ctx.height = 1.17;
};

const nest: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const twig = M('#9a7350', 0.9);
  const ring = mesh(new THREE.TorusGeometry(0.5, 0.18, 10, 22), twig, 0, 0.3, 0); ring.rotation.x = Math.PI / 2; inner.add(ring);
  inner.add(mesh(cyl(0.48, 0.3, 0.2, 18), twig, 0, 0.18, 0));
  // folders sit in the nest instead of eggs
  ['#f4c86a', '#8cc4ef', '#f29a7c'].forEach((c, i) => {
    const f = new THREE.Group(); f.position.set(-0.28 + i * 0.28, 0.42, -0.12 + (i % 2) * 0.1); f.rotation.set(-0.3, (i - 1) * 0.4, 0);
    f.add(mesh(rbox(0.24, 0.18, 0.05, 0.02), M(c, 0.45)));
    f.add(mesh(rbox(0.1, 0.05, 0.05, 0.02), M(c, 0.45), -0.06, 0.1, 0));
    inner.add(f);
  });
  const bird = new THREE.Group(); bird.position.set(0, 0.62, 0.18); inner.add(bird);
  bird.add(mesh(sphere(0.26, 18), M('#7fb7a4', 0.5), 0, 0.12, 0));
  bird.add(beak(ctx, '#f2b84b', 0.06, 0.16, 0.12, 0.22));
  bird.add(ctx.eyes(0.1, 0.05, 0.2, 0.22));
  idle.push((t) => { bird.position.y = 0.62 + Math.max(0, Math.sin(t * 1.8)) * 0.12; });
  ctx.height = 0.82;
};

const stump: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const bark = M('#8a6040', 0.85);
  inner.add(mesh(cyl(0.48, 0.58, 0.9, 20), bark, 0, 0.45, 0));
  inner.add(mesh(cyl(0.44, 0.44, 0.04, 20), M('#e7c99a', 0.7), 0, 0.91, 0));
  inner.add(mesh(new THREE.TorusGeometry(0.26, 0.02, 6, 20), M('#c59f6c', 0.7), 0, 0.93, 0).rotateX(Math.PI / 2));
  for (let i = 0; i < 3; i++) { const r = mesh(capsule(0.08, 0.3), bark, Math.cos(i * 2.1) * 0.55, 0.06, Math.sin(i * 2.1) * 0.55); r.rotation.set(Math.PI / 2, 0, i * 2.1); inner.add(r); }
  // the hollow, with papers sticking out
  const hole = mesh(sphere(0.16, 14), M('#2e2119', 0.9), -0.14, 0.32, 0.5); hole.scale.set(1, 1.3, 0.4); inner.add(hole);
  const paper = mesh(rbox(0.16, 0.22, 0.02, 0.01), M('#fffaf0', 0.6), -0.1, 0.38, 0.55); paper.rotation.z = 0.3; inner.add(paper);
  // a gnome's pointy cap
  const cap = mesh(new THREE.ConeGeometry(0.3, 0.6, 18), M('#d65a48', 0.5), 0.05, 1.22, 0); inner.add(cap);
  inner.add(mesh(sphere(0.06, 10), M('#fff2da', 0.5), 0.05, 1.53, 0));
  idle.push((t) => { cap.rotation.z = Math.sin(t * 1.6) * 0.12; });
  inner.add(ctx.eyes(0.15, 0.07, 0.66, 0.5));
  ctx.height = 0.7;
};

const compass: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const face = new THREE.Group(); face.position.y = 0.95; inner.add(face);
  face.add(mesh(cyl(0.5, 0.5, 0.14, 32), M('#fff6e0', 0.45), 0, 0, 0).rotateX(Math.PI / 2));
  face.add(mesh(new THREE.TorusGeometry(0.5, 0.07, 10, 32), M('#d9a441', 0.3)));
  const n = tag('N', 0.16, 0.16, { bg: '#fff6e0', fg: '#b33a2e' }); n.position.set(0, 0.36, 0.08); face.add(n);
  const needle = new THREE.Group(); needle.position.z = 0.1; face.add(needle);
  needle.add(mesh(new THREE.ConeGeometry(0.07, 0.36, 8), M('#d6453a', 0.4), 0, 0.18, 0));
  const white = mesh(new THREE.ConeGeometry(0.07, 0.36, 8), M('#e8e8f0', 0.4), 0, -0.18, 0); white.rotation.z = Math.PI; needle.add(white);
  needle.add(mesh(sphere(0.05, 10), M('#d9a441', 0.3)));
  idle.push((t) => { needle.rotation.z = t * 4 + Math.sin(t * 7) * 0.8; });
  face.add(mesh(sphere(0.09, 12), M('#d9a441', 0.3), 0, 0.58, 0));
  for (const s of [-1, 1]) inner.add(mesh(capsule(0.06, 0.32), M('#d9a441', 0.4), s * 0.2, 0.25, 0));
  inner.add(ctx.eyes(0.15, 0.06, 0.8, 0.14));
  ctx.height = 0.95; ctx.float = 0.08;
};

const shell: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  // a spiral of shrinking rings: the shell, with nobody inside
  const shellG = new THREE.Group(); shellG.position.set(0, 0.55, -0.1); inner.add(shellG);
  const cols = ['#f0c48a', '#e8a66c', '#f5d6a8'];
  for (let i = 0; i < 5; i++) {
    const r = 0.42 - i * 0.075;
    shellG.add(mesh(new THREE.TorusGeometry(r, 0.11 - i * 0.012, 10, 24), M(cols[i % 3], 0.45), 0, 0, -0.08 + i * 0.06));
  }
  shellG.add(mesh(sphere(0.08, 10), M('#e8a66c', 0.45), 0, 0, 0.2));
  // the empty opening at the bottom, and two shy eye stalks peeking from it
  const mouth = mesh(sphere(0.2, 14), M('#3a2a22', 0.9), 0, 0.2, 0.24); mouth.scale.set(1.3, 0.6, 0.6); inner.add(mouth);
  const peek = new THREE.Group(); peek.position.set(0, 0.22, 0.3); inner.add(peek);
  for (const s of [-1, 1]) {
    peek.add(mesh(capsule(0.03, 0.16), M('#b9c98f', 0.6), s * 0.08, 0.1, 0).rotateZ(-s * 0.3));
    peek.add(mesh(sphere(0.05, 10), M('#1d1a22', 0.2), s * 0.12, 0.22, 0.02));
  }
  idle.push((t) => { const k = Math.max(0, Math.sin(t * 1.3)); peek.scale.setScalar(0.2 + k * 0.8); });
  inner.add(ctx.eyes(0.14, 0.06, 0.62, 0.32));
  ctx.height = 0.6;
};

const toad: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const skin = M('#8aa65a', 0.55);
  const body = mesh(sphere(0.62, 26), skin, 0, 0.58, 0); body.scale.set(1.15, 0.9, 1); inner.add(body);
  const throat = mesh(sphere(0.3, 18), M('#e9e1a6', 0.5), 0, 0.42, 0.42); inner.add(throat);
  idle.push((t) => { const k = 1 + Math.max(0, Math.sin(t * 2.6)) * 0.35; throat.scale.set(k, k * 0.9, k); });
  for (const s of [-1, 1]) {
    inner.add(mesh(sphere(0.18, 14), skin, s * 0.3, 1.06, 0.18));
    inner.add(mesh(sphere(0.18, 12), skin, s * 0.55, 0.12, 0.25));
    for (let i = 0; i < 3; i++) inner.add(mesh(sphere(0.06, 8), M('#6d8a45', 0.6), s * (0.25 + i * 0.12), 0.75 + i * 0.07, 0.45 - i * 0.08));
  }
  inner.add(ctx.eyes(0.3, 0.09, 1.1, 0.33));
  const sz = tag('+2k', 0.42, 0.22, { bg: '#fff6e0', fg: '#4d6a2a' }); sz.position.set(0, 0.62, 0.66); inner.add(sz);
  ctx.height = 1.0;
};

const badge: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const shellM = M('#2f6f6a', 0.25);
  for (const s of [-1, 1]) { const half = mesh(sphere(0.42, 20), shellM, s * 0.17, 0.45, -0.05); half.scale.set(0.5, 0.62, 1); inner.add(half); }
  inner.add(mesh(sphere(0.22, 16), M('#1f3f3c', 0.3), 0, 0.5, 0.4));
  const legs: THREE.Mesh[] = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const l = mesh(capsule(0.035, 0.32), M('#1f3f3c', 0.4), s * 0.42, 0.18, -0.3 + i * 0.28); l.rotation.z = s * 1.1; inner.add(l); legs.push(l);
  }
  idle.push((t) => legs.forEach((l, i) => { l.position.y = 0.18 + Math.max(0, Math.sin(t * 8 + i * 2)) * 0.05; }));
  for (const s of [-1, 1]) { const a = mesh(capsule(0.02, 0.3), M('#1f3f3c', 0.4), s * 0.1, 0.78, 0.5); a.rotation.set(0.6, 0, -s * 0.4); inner.add(a); }
  inner.add(ctx.eyes(0.09, 0.05, 0.56, 0.6));
  // the name tag that isn't its own
  const name = tag('deploy', 0.56, 0.2, { bg: '#ffffff', fg: '#b33a2e', border: '#b33a2e' }); name.position.set(0, 0.62, 0.36); name.rotation.x = -0.35; inner.add(name);
  ctx.height = 0.6;
};

const spider: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  // the web behind it: rings and spokes on a vertical frame
  const web = new THREE.Group(); web.position.set(0, 1.0, -0.35); inner.add(web);
  const silk = M('#eef2f8', 0.3, { transparent: true, opacity: 0.75 });
  for (const r of [0.3, 0.55, 0.8]) web.add(mesh(new THREE.TorusGeometry(r, 0.012, 4, 8), silk));
  for (let i = 0; i < 8; i++) { const sp = mesh(rbox(0.018, 1.7, 0.018, 0.005), silk); sp.rotation.z = (i / 8) * Math.PI; web.add(sp); }
  const bodyM = M('#5c3f7a', 0.45);
  inner.add(mesh(sphere(0.34, 20), bodyM, 0, 0.7, -0.05));
  inner.add(mesh(sphere(0.2, 16), bodyM, 0, 0.72, 0.3));
  const legs = new THREE.Group(); legs.position.set(0, 0.7, 0.05); inner.add(legs);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = (i - 1.5) * 0.45;
    const leg = new THREE.Group(); leg.rotation.y = s === 1 ? a : Math.PI - a; legs.add(leg);
    const up = mesh(capsule(0.035, 0.36), bodyM, 0.28, 0.12, 0); up.rotation.z = -0.9; leg.add(up);
    const dn = mesh(capsule(0.03, 0.44), bodyM, 0.55, -0.24, 0); dn.rotation.z = 0.35; leg.add(dn);
  }
  idle.push((t) => { legs.rotation.y = Math.sin(t * 2) * 0.08; web.rotation.z = Math.sin(t * 0.8) * 0.05; });
  const mode = tag('-rw-rw-rw-', 0.7, 0.18, { bg: '#fff6e0', fg: '#5c3f7a' }); mode.position.set(0, 1.42, -0.3); inner.add(mode);
  inner.add(ctx.eyes(0.08, 0.05, 0.8, 0.46));
  ctx.height = 0.78;
};

const fern: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  inner.add(mesh(cyl(0.34, 0.28, 0.34, 18), M('#c27a55', 0.6), 0, 0.17, 0));
  inner.add(mesh(cyl(0.3, 0.3, 0.04, 18), M('#5a4030', 0.9), 0, 0.34, 0));
  const fronds = new THREE.Group(); fronds.position.y = 0.36; inner.add(fronds);
  const leaf = M('#5fa86a', 0.6);
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group(); g.rotation.y = (i / 7) * Math.PI * 2; fronds.add(g);
    const f = mesh(sphere(0.32, 12), leaf, 0, 0.36, 0.22); f.scale.set(0.28, 1.1, 0.12); f.rotation.x = 0.7; g.add(f);
  }
  idle.push((t) => { fronds.rotation.z = Math.sin(t * 1.1) * 0.06; fronds.rotation.x = Math.cos(t * 0.9) * 0.05; });
  inner.add(mesh(sphere(0.2, 16), M('#7fc47a', 0.5), 0, 0.62, 0.05));
  inner.add(ctx.eyes(0.08, 0.05, 0.66, 0.22));
  // depth 1: a label on the pot, roots that stop at the first step
  const d1 = tag('depth 1', 0.5, 0.16, { bg: '#fff6e0', fg: '#3e6b45' }); d1.position.set(0, 0.17, 0.36); inner.add(d1);
  ctx.height = 0.66;
};

const crow: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const ink = M('#2b2d3a', 0.35);
  const b = mesh(sphere(0.42, 22), ink, 0, 0.62, -0.05); b.scale.set(0.9, 1, 1.2); inner.add(b);
  const head = new THREE.Group(); head.position.set(0, 1.05, 0.15); inner.add(head);
  head.add(mesh(sphere(0.26, 18), ink));
  head.add(beak(ctx, '#3d3f4d', 0.07, 0.3, -0.02, 0.2));
  head.add(ctx.eyes(0.12, 0.055, 0.06, 0.2));
  idle.push((t) => { head.rotation.z = Math.sin(t * 1.7) * 0.3; });
  const tail = mesh(rbox(0.3, 0.06, 0.4, 0.03), ink, 0, 0.45, -0.55); tail.rotation.x = -0.5; inner.add(tail);
  for (const s of [-1, 1]) {
    const w = mesh(sphere(0.3, 14), ink, s * 0.36, 0.66, -0.05); w.scale.set(0.25, 0.8, 1); inner.add(w);
    inner.add(mesh(capsule(0.03, 0.18), M('#c9a24a', 0.5), s * 0.12, 0.14, 0));
  }
  // the sign it waves: "not"
  const no = tag('! not', 0.48, 0.22, { bg: '#fff6e0', fg: '#b33a2e', border: '#b33a2e' }); no.position.set(0, 1.55, 0.1); inner.add(no);
  idle.push((t) => { no.rotation.z = Math.sin(t * 2.4) * 0.15; });
  ctx.height = 1.06;
};

const shroom: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const stalk = M('#f3ead6', 0.6);
  inner.add(mesh(cyl(0.18, 0.24, 0.6, 16), stalk, 0, 0.3, 0));
  const caps: THREE.Group[] = [];
  for (const [s, c] of [[-1, '#d9534a'], [1, '#5a8fd6']] as const) {
    const arm = mesh(cyl(0.09, 0.12, 0.5, 12), stalk, s * 0.2, 0.75, 0); arm.rotation.z = -s * 0.5; inner.add(arm);
    const cap = new THREE.Group(); cap.position.set(s * 0.38, 1.02, 0); inner.add(cap); caps.push(cap);
    const top = mesh(sphere(0.34, 20), M(c, 0.45)); top.scale.y = 0.6; cap.add(top);
    for (let i = 0; i < 4; i++) cap.add(mesh(sphere(0.05, 8), M('#ffffff', 0.5), Math.cos(i * 1.6) * 0.2, 0.15, Math.sin(i * 1.6) * 0.2 + 0.05));
  }
  idle.push((t) => caps.forEach((c, i) => { c.position.y = 1.02 + Math.sin(t * 2 + i * Math.PI) * 0.05; }));
  const or = tag('-o', 0.26, 0.18, { bg: '#fff6e0', fg: '#3b2a1a' }); or.position.set(0, 0.38, 0.25); inner.add(or);
  inner.add(ctx.eyes(0.08, 0.05, 0.6, 0.2));
  ctx.height = 0.62;
};

const firefly: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const shellM = M('#3d4a5c', 0.4);
  inner.add(mesh(capsule(0.16, 0.3), shellM, 0, 1.1, 0).rotateX(Math.PI / 2.6));
  inner.add(mesh(sphere(0.17, 16), shellM, 0, 1.25, 0.24));
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.1, 0.7) });
  inner.add(mesh(sphere(0.22, 18), lamp, 0, 0.92, -0.28, false));
  idle.push((t) => { const k = 0.55 + Math.max(0, Math.sin(t * 3)) * 0.45; lamp.color.setRGB(2.4 * k, 2.1 * k, 0.7 * k); });
  const wingM = M('#e6f0ff', 0.2, { transparent: true, opacity: 0.55 });
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 0.08, 1.24, 0); inner.add(piv);
    const w = mesh(sphere(0.3, 12), wingM, s * 0.28, 0.06, -0.06); w.scale.set(1, 0.18, 0.55); piv.add(w);
    idle.push((t) => { piv.rotation.z = s * Math.sin(t * 18) * 0.5; });
    const ant = mesh(capsule(0.015, 0.22), shellM, s * 0.07, 1.46, 0.34); ant.rotation.set(0.6, 0, -s * 0.4); inner.add(ant);
  }
  const word = tag('lantern', 0.6, 0.18, { bg: '#fff3c4', fg: '#7a5a12' }); word.position.set(0, 0.62, 0.1); inner.add(word);
  inner.add(ctx.eyes(0.08, 0.05, 1.3, 0.39));
  ctx.height = 1.25; ctx.float = 0.22;
};

const magpie: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const ink = M('#252836', 0.3), white = M('#f4f6fb', 0.4);
  const b = mesh(sphere(0.36, 20), ink, 0, 0.66, 0); b.scale.set(0.85, 1, 1.15); inner.add(b);
  const belly = mesh(sphere(0.26, 16), white, 0, 0.6, 0.14); belly.scale.set(1, 1, 0.8); inner.add(belly);
  for (const s of [-1, 1]) { const w = mesh(sphere(0.26, 14), white, s * 0.3, 0.7, -0.05); w.scale.set(0.25, 0.7, 1); inner.add(w); }
  const tail = mesh(rbox(0.14, 0.05, 0.7, 0.02), M('#2d4a7a', 0.25), 0, 0.5, -0.62); tail.rotation.x = -0.45; inner.add(tail);
  const head = new THREE.Group(); head.position.set(0, 1.0, 0.15); inner.add(head);
  head.add(mesh(sphere(0.21, 16), ink));
  head.add(beak(ctx, '#252836', 0.05, 0.2, -0.02, 0.17));
  head.add(ctx.eyes(0.1, 0.045, 0.05, 0.17));
  // the names it collects, dangling from its beak
  const names = new THREE.Group(); names.position.set(0, -0.12, 0.42); head.add(names);
  ['notes.txt', 'logbook.txt'].forEach((n, i) => { const t = tag(n, 0.5, 0.13, { bg: '#ffffff', fg: '#2d4a7a' }); t.position.set(i * 0.12, -i * 0.17, 0); names.add(t); });
  idle.push((t) => { head.rotation.x = Math.sin(t * 2) * 0.12; names.rotation.z = Math.sin(t * 2.6) * 0.15; });
  for (const s of [-1, 1]) inner.add(mesh(capsule(0.025, 0.2), M('#3d3f4d', 0.5), s * 0.1, 0.16, 0));
  ctx.height = 1.02;
};

const pecker: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  // the log it pecks line numbers into
  inner.add(mesh(cyl(0.3, 0.32, 1.3, 16), M('#8a6040', 0.85), -0.25, 0.65, -0.32));
  const nums = tag('1: 2: 3:', 0.46, 0.5, { bg: '#e7c99a', fg: '#5b3b22' }); nums.position.set(-0.25, 0.7, -0.01); inner.add(nums);
  const bird = new THREE.Group(); bird.position.set(0.3, 0.75, 0.15); inner.add(bird);
  const body = mesh(sphere(0.24, 16), M('#3b3e4a', 0.4)); body.scale.set(0.85, 1.2, 0.9); bird.add(body);
  bird.add(mesh(sphere(0.17, 14), M('#f4f6fb', 0.4), 0, -0.05, 0.1));
  const head = new THREE.Group(); head.position.set(0, 0.34, 0); bird.add(head);
  head.add(mesh(sphere(0.17, 14), M('#f4f6fb', 0.45)));
  head.add(mesh(sphere(0.12, 12), M('#d9433a', 0.4), 0, 0.1, -0.06));
  head.add(beak(ctx, '#e8c56a', 0.04, 0.22, 0, 0.14));
  head.add(ctx.eyes(0.09, 0.04, 0.03, 0.14));
  idle.push((t) => { head.rotation.x = Math.max(0, Math.sin(t * 9)) * 0.35; });
  bird.add(mesh(rbox(0.1, 0.36, 0.04, 0.02), M('#3b3e4a', 0.4), 0, -0.32, -0.12));
  ctx.height = 1.1;
};

const fox: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const fur = M('#e98a3e', 0.6), cream = M('#fbefdc', 0.6), dark = M('#3a2a24', 0.5);
  const b = mesh(sphere(0.38, 20), fur, 0, 0.55, -0.1); b.scale.set(0.9, 1, 1.2); inner.add(b);
  inner.add(mesh(sphere(0.24, 16), cream, 0, 0.5, 0.18));
  const head = new THREE.Group(); head.position.set(0, 0.98, 0.15); inner.add(head);
  head.add(mesh(sphere(0.28, 18), fur));
  const snout = mesh(new THREE.ConeGeometry(0.15, 0.3, 14), cream, 0, -0.06, 0.32); snout.rotation.x = Math.PI / 2; head.add(snout);
  head.add(mesh(sphere(0.045, 8), dark, 0, -0.06, 0.47));
  for (const s of [-1, 1]) { const ear = mesh(new THREE.ConeGeometry(0.1, 0.24, 10), fur, s * 0.15, 0.28, 0); ear.rotation.z = -s * 0.25; head.add(ear); }
  head.add(ctx.eyes(0.11, 0.05, 0.06, 0.23));
  const tail = new THREE.Group(); tail.position.set(0, 0.45, -0.5); inner.add(tail);
  const tb = mesh(sphere(0.22, 14), fur, 0, 0.2, -0.15); tb.scale.set(0.8, 0.8, 1.6); tail.add(tb);
  tail.add(mesh(sphere(0.14, 12), cream, 0, 0.3, -0.45));
  idle.push((t) => { tail.rotation.y = Math.sin(t * 2.2) * 0.5; });
  for (const s of [-1, 1]) inner.add(mesh(capsule(0.06, 0.2), dark, s * 0.16, 0.14, 0.05));
  // the three ways it spells itself, circling its head
  const ring = new THREE.Group(); ring.position.y = 1.5; inner.add(ring);
  ['fox', 'Fox', 'FOX'].forEach((w, i) => { const t = tag(w, 0.32, 0.15, { bg: '#fff6e0', fg: '#b05a1e' }); const a = (i / 3) * Math.PI * 2; t.position.set(Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42); t.rotation.y = a; ring.add(t); });
  idle.push((t) => { ring.rotation.y = t * 0.9; });
  ctx.height = 1.0;
};

const hedgehog: EnemyBuilder = (ctx) => {
  const { inner, M } = ctx;
  const dome = mesh(sphere(0.5, 22), M('#8a6a52', 0.8), 0, 0.42, -0.05); dome.scale.set(1, 0.8, 1.1); inner.add(dome);
  const spineM = M('#5e4636', 0.7);
  const spine = new THREE.ConeGeometry(0.05, 0.28, 5);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 * 3.3, el = 0.25 + (i / 26) * 1.1;
    const dir = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), -Math.abs(Math.sin(a)) * Math.cos(el) - 0.2).normalize();
    const s = mesh(spine, spineM, dir.x * 0.48, 0.42 + dir.y * 0.4, -0.05 + dir.z * 0.52);
    s.quaternion.setFromUnitVectors(up, dir); inner.add(s);
  }
  const face = mesh(sphere(0.24, 16), M('#f1dcc0', 0.6), 0, 0.36, 0.42); face.scale.set(1, 0.9, 0.9); inner.add(face);
  inner.add(mesh(sphere(0.05, 8), M('#2a1f24', 0.3), 0, 0.34, 0.66));
  inner.add(ctx.eyes(0.1, 0.045, 0.44, 0.6));
  const n = tag('wc -l', 0.42, 0.18, { bg: '#fff6e0', fg: '#5e4636' }); n.position.set(0, 0.95, 0.1); inner.add(n);
  ctx.height = 0.48; ctx.spin = 0.5;
};

const beaver: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const fur = M('#8c5e3c', 0.7);
  const b = mesh(sphere(0.42, 20), fur, 0, 0.6, 0); b.scale.set(0.95, 1.15, 0.95); inner.add(b);
  inner.add(mesh(sphere(0.28, 16), M('#c9976a', 0.7), 0, 0.5, 0.22));
  inner.add(mesh(sphere(0.27, 18), fur, 0, 1.12, 0.06));
  inner.add(mesh(sphere(0.13, 12), M('#c9976a', 0.6), 0, 1.04, 0.27));
  inner.add(mesh(rbox(0.12, 0.12, 0.04, 0.02), M('#ffffff', 0.4), 0, 0.93, 0.36));
  for (const s of [-1, 1]) inner.add(mesh(sphere(0.07, 10), fur, s * 0.2, 1.33, 0.02));
  inner.add(ctx.eyes(0.1, 0.05, 1.2, 0.27));
  const tail = mesh(rbox(0.4, 0.07, 0.6, 0.06), M('#5b4636', 0.6), 0, 0.12, -0.5); tail.rotation.x = 0.25; inner.add(tail);
  // the log it carries to every file, with {} carved on it
  const log = new THREE.Group(); log.position.set(0, 0.72, 0.42); inner.add(log);
  log.add(mesh(cyl(0.12, 0.12, 0.95, 14), M('#a67a52', 0.8)).rotateZ(Math.PI / 2));
  const brace = tag('{}', 0.24, 0.2, { bg: '#e7c99a', fg: '#5b3b22' }); brace.position.set(0, 0, 0.13); log.add(brace);
  idle.push((t) => { log.position.y = 0.72 + Math.sin(t * 3) * 0.04; log.rotation.z = Math.sin(t * 1.5) * 0.08; });
  ctx.height = 1.2;
};

const bramble: EnemyBuilder = (ctx) => {
  const { inner, M, idle } = ctx;
  const S = 2.0;
  const wood = M('#5a3b46', 0.7), thornM = M('#3a2530', 0.6);
  const core = mesh(sphere(0.62 * S, 26), M('#6b4552', 0.75), 0, 0.85 * S, 0); core.scale.set(1, 0.95, 0.9); inner.add(core);
  const knots: THREE.Mesh[] = [];
  for (const [x, y, z, r, rot] of [[0, 0.9, 0, 0.68, 0], [0.15, 1.05, -0.05, 0.6, 1.2], [-0.12, 0.75, 0.05, 0.64, 2.3]] as const) {
    const k = mesh(new THREE.TorusKnotGeometry(r * S * 0.75, 0.07 * S, 90, 8, 2, 3), wood, x * S, y * S, z * S); k.rotation.set(rot, rot * 0.7, 0); inner.add(k); knots.push(k);
  }
  idle.push((t) => knots.forEach((k, i) => { k.rotation.y = t * (0.25 + i * 0.1) * (i % 2 ? -1 : 1); }));
  const thorn = new THREE.ConeGeometry(0.06 * S, 0.22 * S, 6);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4, el = -0.6 + (i / 18) * 1.9;
    const dir = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
    const th = mesh(thorn, thornM, dir.x * 0.72 * S, 0.85 * S + dir.y * 0.7 * S, dir.z * 0.66 * S);
    th.quaternion.setFromUnitVectors(up, dir); inner.add(th);
  }
  // roots for feet
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const r = mesh(capsule(0.08 * S, 0.5 * S), wood, Math.cos(a) * 0.5 * S, 0.12 * S, Math.sin(a) * 0.5 * S); r.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); inner.add(r); }
  // glowing eyes and a scowl
  for (const s of [-1, 1]) {
    inner.add(mesh(sphere(0.1 * S, 14), glow(2.6, 1.9, 0.6), s * 0.22 * S, 1.02 * S, 0.55 * S, false));
    const brow = mesh(rbox(0.3 * S, 0.06 * S, 0.06 * S, 0.02 * S), thornM, s * 0.22 * S, 1.17 * S, 0.56 * S); brow.rotation.z = s * 0.4; inner.add(brow);
  }
  const grin = mesh(new THREE.TorusGeometry(0.16 * S, 0.03 * S, 6, 16, Math.PI), thornM, 0, 0.78 * S, 0.58 * S); grin.rotation.z = Math.PI; inner.add(grin);
  // the hoard: leftover .tmp files caught in the thorns, swinging
  const hoard: THREE.Object3D[] = [];
  ['stew.tmp', 'scan.tmp', 'path.tmp'].forEach((n, i) => {
    const a = -0.9 + i * 0.9;
    const t = tag(n, 0.6, 0.2, { bg: '#fffaf0', fg: '#6b4552' });
    const holder = new THREE.Group(); holder.position.set(Math.sin(a) * 0.72 * S, (0.5 + (i % 2) * 0.35) * S, Math.cos(a) * 0.62 * S); holder.rotation.y = a; inner.add(holder);
    t.position.y = -0.24; holder.add(t); hoard.push(holder);
  });
  idle.push((t) => hoard.forEach((h, i) => { h.rotation.z = Math.sin(t * 2 + i) * 0.25; }));
  // and the old host name it won't let go of
  const old = tag('old.example.lab', 1.3, 0.24, { bg: '#e7c99a', fg: '#5b3b22', border: '#8a6040' });
  old.position.set(0, 1.85 * S, 0.1 * S); inner.add(old);
  idle.push((t) => { old.rotation.z = Math.sin(t * 1.2) * 0.08; });
  ctx.height = 1.0 * S; ctx.big = true;
};

export const ENEMIES_W4: Record<string, EnemyBuilder> = {
  w4moth: moth, w4sprite: sprite, w4owl: owl, w4nest: nest, w4stump: stump, w4compass: compass,
  w4shell: shell, w4toad: toad, w4badge: badge, w4spider: spider, w4fern: fern, w4crow: crow, w4shroom: shroom,
  w4firefly: firefly, w4magpie: magpie, w4pecker: pecker, w4fox: fox, w4hedgehog: hedgehog, w4beaver: beaver,
  w4bramble: bramble,
};

// World 2's enemy models: the critters of Pipe Works, each a hint at its command. Rounded toy
// shapes from primitives, brass, teal, copper and water colours; the boss is the Great Clog.
import * as THREE from 'three';
import { rbox, sphere, cyl, capsule, mesh, labelTexture } from './util.ts';
import type { EnemyBuilder, EnemyCtx } from './enemies.ts';

const BRASS = '#e0ae4f', TEAL = '#3fb7a8', COPPER = '#d07f4e', WATER = '#7fd0f0', SLUDGE = '#8a8f45', IRON = '#7d8794';

/** A flat label on a small plate, facing +z. */
const tag = (text: string, w: number, h: number, x: number, y: number, z: number, fg = '#3a2a12', bg = '#fff3dc') =>
  mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: labelTexture(text, { bg, fg, w: 192, h: 80 }), transparent: true }), x, y, z, false);

/** Eyes placed somewhere other than the middle (eyes() centres them on x = 0). */
const eyesAt = (ctx: EnemyCtx, x: number, y: number, z: number, spread: number, r: number) => {
  const g = new THREE.Group(); g.position.x = x; g.add(ctx.eyes(spread, r, y, z)); return g;
};

/** A pipe flange: a short fat ring. */
const flange = (m: THREE.Material, r: number) => mesh(cyl(r * 1.35, r * 1.35, r * 0.5, 20), m);

export const ENEMIES_W2: Record<string, EnemyBuilder> = {
  // ---------------------------------------------------------------- Level 1: grep
  drip(ctx) {
    // a water drop with a little drop of its own falling off the chin: lines dripping out of the log
    const m = ctx.M(WATER, 0.15, { transparent: true, opacity: 0.85 });
    ctx.inner.add(mesh(sphere(0.48, 26), m, 0, 0.75, 0));
    ctx.inner.add(mesh(new THREE.ConeGeometry(0.42, 0.7, 24), m, 0, 1.3, 0));
    ctx.inner.add(ctx.eyes(0.15, 0.08, 0.85, 0.42));
    const shine = mesh(sphere(0.09, 10), ctx.M('#ffffff', 0.1), -0.22, 1.0, 0.34); ctx.inner.add(shine);
    const red = mesh(rbox(0.36, 0.1, 0.04, 0.03), ctx.M('#e0423a', 0.4), 0, 0.55, 0.47); ctx.inner.add(red); // an ERROR stripe
    const drop = mesh(sphere(0.09, 12), m, 0.1, 0.3, 0.3); ctx.inner.add(drop);
    ctx.idle.push((t) => { const p = (t * 0.8) % 1; drop.position.y = 0.32 - p * 0.32; drop.scale.setScalar(1 - p * 0.6); });
    ctx.height = 0.85; ctx.float = 0.1;
  },
  eel(ctx) {
    // a two-tone eel: big letters and small letters in alternating stripes (grep -i)
    const dark = ctx.M('#246b86', 0.35), light = ctx.M('#bfe9f2', 0.35);
    const segs: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) { const s = mesh(sphere(0.24 - i * 0.022, 16), i % 2 ? light : dark, 0, 0.9 - i * 0.12, -i * 0.2); segs.push(s); ctx.inner.add(s); }
    const head = mesh(sphere(0.32, 22), dark, 0, 1.15, 0.15); head.scale.set(1, 0.9, 1.15); ctx.inner.add(head);
    ctx.inner.add(ctx.eyes(0.14, 0.075, 1.22, 0.47));
    ctx.inner.add(tag('Aa', 0.36, 0.16, 0, 0.98, 0.42, '#246b86'));
    const fin = mesh(new THREE.ConeGeometry(0.12, 0.35, 4), light, 0, 1.45, 0.05); fin.scale.z = 0.3; ctx.inner.add(fin);
    ctx.idle.push((t) => segs.forEach((s, i) => { s.position.x = Math.sin(t * 3 - i * 0.8) * 0.12 * (i + 1) * 0.4; }));
    ctx.height = 1.2; ctx.float = 0.14;
  },
  gauge(ctx) {
    // a brass pressure gauge whose needle won't settle: it can't keep count (grep -c)
    const brass = ctx.M(BRASS, 0.3);
    const rim = mesh(cyl(0.55, 0.55, 0.22, 32), brass, 0, 0.95, 0); rim.rotation.x = Math.PI / 2; ctx.inner.add(rim);
    const face = mesh(cyl(0.47, 0.47, 0.05, 32), ctx.M('#fffaf0', 0.5), 0, 0.95, 0.1); face.rotation.x = Math.PI / 2; ctx.inner.add(face);
    for (let i = 0; i < 7; i++) { const a = -2.2 + i * (4.4 / 6); const k = mesh(rbox(0.03, 0.09, 0.02, 0.01), ctx.M('#3a2a12', 0.5), Math.sin(a) * 0.37, 0.95 + Math.cos(a) * 0.37, 0.14, false); k.rotation.z = -a; ctx.inner.add(k); }
    const needle = new THREE.Group(); needle.position.set(0, 0.95, 0.15); ctx.inner.add(needle);
    needle.add(mesh(rbox(0.04, 0.34, 0.02, 0.01), ctx.M('#e0423a', 0.4), 0, 0.15, 0, false));
    needle.add(mesh(sphere(0.05, 10), brass, 0, 0, 0.01, false));
    ctx.idle.push((t) => { needle.rotation.z = Math.sin(t * 2.3) * 1.6 + Math.sin(t * 7.1) * 0.2; });
    ctx.inner.add(ctx.eyes(0.15, 0.06, 0.78, 0.15));
    ctx.inner.add(mesh(cyl(0.08, 0.08, 0.45, 12), brass, 0, 0.25, 0));
    ctx.inner.add(mesh(cyl(0.3, 0.34, 0.1, 18), ctx.M(IRON, 0.5), 0, 0.05, 0));
    ctx.height = 0.95;
  },
  backflow(ctx) {
    // water flowing the wrong way round a curled arrow (grep -v: everything except)
    const m = ctx.M('#5fb8d8', 0.2, { transparent: true, opacity: 0.88 });
    const body = mesh(sphere(0.5, 26), m, 0, 0.6, 0); body.scale.set(1, 0.8, 1); ctx.inner.add(body);
    ctx.inner.add(ctx.eyes(0.16, 0.08, 0.7, 0.42));
    const arrow = new THREE.Group(); arrow.position.y = 1.25; ctx.inner.add(arrow);
    const am = ctx.M('#ffffff', 0.4);
    arrow.add(mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 24, Math.PI * 1.5), am));
    const head = mesh(new THREE.ConeGeometry(0.12, 0.22, 12), am, 0.3, -0.05, 0); head.rotation.z = Math.PI; arrow.add(head);
    ctx.idle.push((t) => { arrow.rotation.z = -t * 1.6; body.scale.set(1 + Math.sin(t * 3) * 0.04, 0.8 - Math.sin(t * 3) * 0.03, 1); });
    ctx.height = 0.7; ctx.float = 0.08;
  },
  pipeworm(ctx) {
    // a worm of numbered brass pipe segments (grep -n)
    const segs: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(); g.position.set(0, 0.32, -i * 0.42 + 0.3); ctx.inner.add(g); segs.push(g);
      const p = mesh(cyl(0.26, 0.26, 0.36, 18), ctx.M(i % 2 ? TEAL : BRASS, 0.35)); p.rotation.x = Math.PI / 2; g.add(p);
      const r = mesh(new THREE.TorusGeometry(0.27, 0.05, 8, 20), ctx.M(BRASS, 0.3), 0, 0, 0.18); g.add(r);
      g.add(tag(String(i + 1), 0.22, 0.14, 0.27, 0.05, 0, '#3a2a12').rotateY(Math.PI / 2));
    }
    const head = mesh(sphere(0.3, 20), ctx.M('#e9a0a8', 0.45), 0, 0.42, 0.6); ctx.inner.add(head);
    ctx.inner.add(ctx.eyes(0.12, 0.07, 0.5, 0.86));
    ctx.idle.push((t) => segs.forEach((g, i) => { g.position.y = 0.32 + Math.max(0, Math.sin(t * 4 - i)) * 0.12; g.position.x = Math.sin(t * 2 - i * 0.7) * 0.06; }));
    ctx.height = 0.5;
  },
  fork(ctx) {
    // one pipe, two branches: water out of one, a plug of sludge in the other ("leak|clog")
    const m = ctx.M(COPPER, 0.35);
    ctx.inner.add(mesh(cyl(0.2, 0.2, 0.8, 16), m, 0, 0.4, 0));
    for (const s of [-1, 1]) {
      const b = mesh(cyl(0.17, 0.17, 0.75, 16), m, s * 0.3, 1.05, 0); b.rotation.z = -s * 0.7; ctx.inner.add(b);
      const f = flange(ctx.M(BRASS, 0.3), 0.17); f.position.set(s * 0.56, 1.33, 0); f.rotation.z = -s * 0.7; ctx.inner.add(f);
    }
    ctx.inner.add(mesh(sphere(0.32, 20), m, 0, 0.8, 0));
    ctx.inner.add(ctx.eyes(0.12, 0.07, 0.86, 0.28));
    ctx.inner.add(mesh(sphere(0.15, 12), ctx.M(SLUDGE, 0.8), 0.6, 1.42, 0)); // the clog
    const drops: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) { const d = mesh(sphere(0.07, 10), ctx.M(WATER, 0.15), -0.62, 1.4, 0, false); drops.push(d); ctx.inner.add(d); }
    ctx.idle.push((t) => drops.forEach((d, i) => { const p = (t * 0.9 + i / 3) % 1; d.position.set(-0.62 - p * 0.35, 1.45 + p * 0.2 - p * p * 1.2, 0); }));
    ctx.height = 0.86;
  },
  // ---------------------------------------------------------------- Level 2: sort, uniq, wc
  stack(ctx) {
    // washers piled big-small-big: begging to be sorted
    const sizes = [0.3, 0.5, 0.22, 0.42, 0.36];
    const cols = [BRASS, TEAL, COPPER, IRON, '#c3a6ee'];
    const ws: THREE.Mesh[] = [];
    sizes.forEach((r, i) => { const w = mesh(cyl(r, r, 0.16, 22), ctx.M(cols[i], 0.35), 0, 0.1 + i * 0.18, 0); ws.push(w); ctx.inner.add(w); });
    ctx.inner.add(ctx.eyes(0.1, 0.06, 0.98, 0.33));
    ctx.idle.push((t) => ws.forEach((w, i) => { w.position.x = Math.sin(t * 2.4 + i * 1.3) * 0.05 * i; }));
    ctx.height = 0.98;
  },
  bubbles(ctx) {
    // pairs of identical bubbles (uniq): two blue, two teal, two gold
    const pairs: [string, number][] = [['#8fd0ff', 0.36], ['#8be6d4', 0.24], ['#ffd98a', 0.18]];
    const all: THREE.Mesh[] = [];
    pairs.forEach(([c, r], i) => {
      const m = ctx.M(c, 0.1, { transparent: true, opacity: 0.75 });
      for (const s of [-1, 1]) { const b = mesh(sphere(r, 20), m, s * (0.25 + i * 0.18), 0.7 + i * 0.35, -i * 0.1); all.push(b); ctx.inner.add(b); }
    });
    ctx.inner.add(eyesAt(ctx, -0.25, 0.75, 0.33, 0.1, 0.055), eyesAt(ctx, 0.25, 0.75, 0.33, 0.1, 0.055));
    const base = all.map((b) => b.position.y);
    ctx.idle.push((t) => all.forEach((b, i) => { b.position.y = base[i] + Math.sin(t * 2 + i) * 0.04; }));
    ctx.height = 0.75; ctx.float = 0.16;
  },
  toad(ctx) {
    // a teal toad with tally marks on its back (uniq -c)
    const m = ctx.M('#4fae8a', 0.45);
    const body = mesh(sphere(0.5, 24), m, 0, 0.42, 0); body.scale.set(1.15, 0.75, 1); ctx.inner.add(body);
    for (const s of [-1, 1]) {
      ctx.inner.add(mesh(sphere(0.16, 14), m, s * 0.22, 0.78, 0.18));
      const leg = mesh(sphere(0.18, 12), m, s * 0.5, 0.12, 0.15); leg.scale.set(1.2, 0.5, 1.4); ctx.inner.add(leg);
    }
    ctx.inner.add(ctx.eyes(0.22, 0.085, 0.82, 0.3));
    const mouth = mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16, Math.PI), ctx.M('#2b4a3a', 0.4), 0, 0.5, 0.48); mouth.rotation.z = Math.PI; ctx.inner.add(mouth);
    const white = ctx.M('#fffaf0', 0.5);
    for (let i = 0; i < 4; i++) ctx.inner.add(mesh(rbox(0.04, 0.03, 0.26, 0.01), white, -0.18 + i * 0.1, 0.78, -0.12));
    const slash = mesh(rbox(0.46, 0.03, 0.04, 0.01), white, 0, 0.79, -0.12); slash.rotation.y = 0.5; ctx.inner.add(slash);
    ctx.idle.push((t) => { const h = Math.max(0, Math.sin(t * 2.2)); body.position.y = 0.42 + h * 0.08; });
    ctx.height = 0.8;
  },
  meter(ctx) {
    // a water meter with mite legs, chewing the digits off its own counter (wc -l)
    const m = ctx.M(BRASS, 0.3);
    const body = mesh(cyl(0.42, 0.42, 0.4, 26), m, 0, 0.6, 0); body.rotation.x = Math.PI / 2; ctx.inner.add(body);
    const glass = mesh(cyl(0.34, 0.34, 0.05, 26), ctx.M('#e8f6ff', 0.1), 0, 0.6, 0.2); glass.rotation.x = Math.PI / 2; ctx.inner.add(glass);
    ctx.inner.add(tag('00005', 0.46, 0.16, 0, 0.55, 0.235, '#ffffff', '#24323d'));
    ctx.inner.add(ctx.eyes(0.12, 0.06, 0.78, 0.24));
    const legs: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1, k = i % 3; const l = mesh(capsule(0.035, 0.3), ctx.M('#5a4630', 0.5), s * 0.42, 0.25, -0.15 + k * 0.15); l.rotation.z = s * 0.6; legs.push(l); ctx.inner.add(l); }
    for (const s of [-1, 1]) { const a = mesh(capsule(0.02, 0.3), ctx.M('#5a4630', 0.5), s * 0.15, 1.1, 0); a.rotation.z = -s * 0.4; ctx.inner.add(a); }
    ctx.idle.push((t) => legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 10 + i * 2) * 0.3; }));
    ctx.height = 0.78;
  },
  ladder(ctx) {
    // a lizard with a ladder on its back, rungs from widest to narrowest (sort -nr)
    const m = ctx.M('#e3895a', 0.45);
    const body = mesh(capsule(0.22, 0.6), m, 0, 0.32, 0); body.rotation.x = Math.PI / 2; ctx.inner.add(body);
    ctx.inner.add(mesh(sphere(0.25, 18), m, 0, 0.42, 0.5));
    ctx.inner.add(ctx.eyes(0.12, 0.065, 0.52, 0.72));
    const tail = mesh(new THREE.ConeGeometry(0.15, 0.7, 12), m, 0, 0.28, -0.75); tail.rotation.x = -Math.PI / 2; ctx.inner.add(tail);
    for (const [x, z] of [[-0.25, 0.25], [0.25, 0.25], [-0.25, -0.25], [0.25, -0.25]]) ctx.inner.add(mesh(sphere(0.09, 10), m, x, 0.1, z));
    const wood = ctx.M(BRASS, 0.4);
    const lad = new THREE.Group(); lad.position.set(0, 0.55, 0); lad.rotation.x = -0.35; ctx.inner.add(lad);
    for (const s of [-1, 1]) lad.add(mesh(rbox(0.05, 1.0, 0.05, 0.02), wood, s * 0.2, 0.5, 0));
    for (let i = 0; i < 4; i++) lad.add(mesh(rbox(0.5 - i * 0.1, 0.05, 0.05, 0.02), wood, 0, 0.15 + i * 0.25, 0));
    ctx.idle.push((t) => { tail.rotation.y = Math.sin(t * 3) * 0.4; });
    ctx.height = 0.52;
  },
  hydra(ctx) {
    // a pipe hydra with five heads, but only three different colours (sort -u | wc -l)
    const bm = ctx.M(TEAL, 0.4);
    const body = mesh(sphere(0.45, 22), bm, 0, 0.45, 0); body.scale.set(1.1, 0.8, 1); ctx.inner.add(body);
    const cols = [BRASS, COPPER, BRASS, TEAL, COPPER];
    const necks: THREE.Group[] = [];
    cols.forEach((c, i) => {
      const a = (i - 2) * 0.42;
      const g = new THREE.Group(); g.position.set(Math.sin(a) * 0.3, 0.6, 0.1); g.rotation.z = -a * 0.9; ctx.inner.add(g); necks.push(g);
      g.add(mesh(cyl(0.07, 0.09, 0.6, 10), bm, 0, 0.3, 0));
      g.add(mesh(sphere(0.15, 14), ctx.M(c, 0.4), 0, 0.65, 0.04));
      g.add(ctx.eyes(0.06, 0.035, 0.68, 0.17));
    });
    ctx.idle.push((t) => necks.forEach((g, i) => { g.rotation.x = Math.sin(t * 2 + i * 1.1) * 0.15; }));
    ctx.height = 1.2;
  },
  // ---------------------------------------------------------------- Level 3: head, tail, cut, >, >>, tee
  periscope(ctx) {
    // a periscope that only ever looks at the top (head)
    const m = ctx.M(IRON, 0.35);
    const hump = mesh(sphere(0.45, 22), ctx.M(TEAL, 0.4), 0, 0.2, 0); hump.scale.set(1.2, 0.6, 1); ctx.inner.add(hump);
    ctx.inner.add(mesh(cyl(0.12, 0.12, 1.1, 14), m, 0, 0.8, 0));
    const top = new THREE.Group(); top.position.y = 1.4; ctx.inner.add(top);
    top.add(mesh(rbox(0.3, 0.3, 0.5, 0.08), m, 0, 0, 0.1));
    const lens = mesh(cyl(0.12, 0.12, 0.06, 18), ctx.M('#1d1a22', 0.15), 0, 0, 0.36); lens.rotation.x = Math.PI / 2; top.add(lens);
    top.add(mesh(sphere(0.04, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0.04, 0.04, 0.39, false));
    top.add(mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 20), ctx.M(BRASS, 0.3), 0, 0, 0.36));
    ctx.inner.add(ctx.eyes(0.16, 0.06, 0.32, 0.44));
    ctx.idle.push((t) => { top.rotation.y = Math.sin(t * 0.9) * 0.6; });
    ctx.height = 1.4;
  },
  tadpole(ctx) {
    // all tail (tail)
    const m = ctx.M('#5a6fb8', 0.35);
    ctx.inner.add(mesh(sphere(0.36, 22), m, 0, 0.6, 0.2));
    ctx.inner.add(ctx.eyes(0.13, 0.075, 0.68, 0.5));
    const segs: THREE.Mesh[] = [];
    for (let i = 0; i < 7; i++) { const s = mesh(sphere(0.22 - i * 0.027, 14), m, 0, 0.6 - i * 0.02, -0.15 - i * 0.17); s.scale.x = 0.7; segs.push(s); ctx.inner.add(s); }
    ctx.idle.push((t) => segs.forEach((s, i) => { s.position.x = Math.sin(t * 5 - i * 0.7) * 0.04 * (i + 1); }));
    ctx.height = 0.68; ctx.float = 0.12;
  },
  snipcrab(ctx) {
    // a copper crab whose claws are scissors (cut)
    const m = ctx.M(COPPER, 0.4);
    const body = mesh(sphere(0.45, 22), m, 0, 0.45, 0); body.scale.set(1.25, 0.6, 0.9); ctx.inner.add(body);
    for (const s of [-1, 1]) {
      ctx.inner.add(mesh(cyl(0.03, 0.03, 0.3, 8), m, s * 0.14, 0.82, 0.2));
      for (let k = 0; k < 3; k++) { const l = mesh(capsule(0.04, 0.3), m, s * 0.55, 0.22, -0.2 + k * 0.2); l.rotation.z = s * 0.9; ctx.inner.add(l); }
      const claw = new THREE.Group(); claw.position.set(s * 0.62, 0.55, 0.35); ctx.inner.add(claw);
      const blade = ctx.M('#d8dde4', 0.2);
      const a = mesh(rbox(0.06, 0.4, 0.04, 0.02), blade, 0, 0.18, 0), b = mesh(rbox(0.06, 0.4, 0.04, 0.02), blade, 0, 0.18, 0.05);
      const ja = new THREE.Group(), jb = new THREE.Group(); ja.add(a); jb.add(b); claw.add(ja, jb);
      claw.add(mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 14), ctx.M(BRASS, 0.3), 0, -0.05, 0.02));
      ctx.idle.push((t) => { const o = 0.15 + Math.max(0, Math.sin(t * 4 + s)) * 0.4; ja.rotation.z = o; jb.rotation.z = -o; });
    }
    ctx.inner.add(eyesAt(ctx, -0.14, 0.98, 0.2, 0, 0.065), eyesAt(ctx, 0.14, 0.98, 0.2, 0, 0.065));
    ctx.height = 0.95;
  },
  tank(ctx) {
    // an empty water tank on legs, lid flapping open (>): fill me
    const m = ctx.M('#cfd6de', 0.35);
    ctx.inner.add(mesh(cyl(0.45, 0.45, 0.8, 26), m, 0, 0.95, 0));
    for (const y of [0.6, 1.3]) ctx.inner.add(mesh(new THREE.TorusGeometry(0.46, 0.03, 6, 26), ctx.M(BRASS, 0.3), 0, y, 0).rotateX(Math.PI / 2));
    const water = mesh(cyl(0.46, 0.46, 0.08, 26), ctx.M(WATER, 0.15), 0, 0.6, 0); ctx.inner.add(water); // nearly empty
    const lid = new THREE.Group(); lid.position.set(0, 1.36, -0.45); ctx.inner.add(lid);
    lid.add(mesh(cyl(0.47, 0.47, 0.06, 26), ctx.M(TEAL, 0.4), 0, 0, 0.45));
    ctx.idle.push((t) => { lid.rotation.x = -Math.max(0, Math.sin(t * 2.6)) * 0.6; });
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) ctx.inner.add(mesh(cyl(0.04, 0.04, 0.6, 8), ctx.M(IRON, 0.5), x, 0.3, z));
    ctx.inner.add(ctx.eyes(0.15, 0.08, 1.05, 0.44));
    ctx.height = 1.05;
  },
  hopper(ctx) {
    // a funnel that gulps one more line at a time (>>)
    const m = ctx.M(TEAL, 0.35);
    const cone = mesh(new THREE.ConeGeometry(0.6, 0.8, 26, 1, true), m, 0, 0.95, 0); cone.rotation.x = Math.PI; ctx.inner.add(cone);
    const lip = mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 28), ctx.M(BRASS, 0.3), 0, 1.35, 0); lip.rotation.x = Math.PI / 2; ctx.inner.add(lip);
    ctx.inner.add(mesh(cyl(0.12, 0.12, 0.4, 14), m, 0, 0.35, 0));
    ctx.inner.add(mesh(cyl(0.22, 0.26, 0.12, 16), ctx.M(IRON, 0.5), 0, 0.06, 0));
    ctx.inner.add(ctx.eyes(0.14, 0.07, 1.05, 0.42));
    const strips: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) { const s = mesh(rbox(0.32, 0.05, 0.12, 0.02), ctx.M('#fffaf0', 0.5), 0, 1.8, 0, false); strips.push(s); ctx.inner.add(s); }
    ctx.idle.push((t) => strips.forEach((s, i) => { const p = (t * 0.6 + i / 3) % 1; s.position.y = 2.0 - p * 0.8; s.rotation.y = p * 3; s.visible = p < 0.9; }));
    ctx.height = 1.05;
  },
  teejunction(ctx) {
    // a T-shaped pipe troll: flow in the bottom, out both arms (tee)
    const m = ctx.M(BRASS, 0.3);
    const bar = mesh(cyl(0.22, 0.22, 1.5, 18), m, 0, 1.0, 0); bar.rotation.z = Math.PI / 2; ctx.inner.add(bar);
    ctx.inner.add(mesh(cyl(0.22, 0.22, 0.9, 18), m, 0, 0.45, 0));
    for (const s of [-1, 1]) { const f = flange(ctx.M(COPPER, 0.35), 0.22); f.position.set(s * 0.75, 1.0, 0); f.rotation.z = Math.PI / 2; ctx.inner.add(f); }
    ctx.inner.add(mesh(sphere(0.34, 20), m, 0, 1.0, 0));
    ctx.inner.add(ctx.eyes(0.13, 0.075, 1.08, 0.3));
    const valve = new THREE.Group(); valve.position.y = 1.42; ctx.inner.add(valve);
    valve.add(mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 20), ctx.M('#d6453c', 0.4)).rotateX(Math.PI / 2));
    for (let i = 0; i < 2; i++) valve.add(mesh(rbox(0.4, 0.03, 0.03, 0.01), ctx.M('#d6453c', 0.4)).rotateY(i * Math.PI / 2));
    const drops: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) { const d = mesh(sphere(0.06, 8), ctx.M(WATER, 0.15), 0, 1, 0, false); drops.push(d); ctx.inner.add(d); }
    ctx.idle.push((t) => {
      valve.rotation.y = t * 1.2;
      drops.forEach((d, i) => { const s = i % 2 ? 1 : -1, p = (t * 0.9 + Math.floor(i / 2) / 3) % 1; d.position.set(s * (0.85 + p * 0.5), 1.0 - p * p * 0.9, 0); });
    });
    ctx.height = 1.08;
  },
  // ---------------------------------------------------------------- Boss
  greatclog(ctx) {
    // a huge plug of sludge stuck in a giant pipe ring, studded with log scraps and IP tags
    const sl = ctx.M('#7d8a3e', 0.7);
    const blob = mesh(sphere(1.25, 32), sl, 0, 1.25, 0); blob.scale.set(1.05, 0.95, 0.9); ctx.inner.add(blob);
    const ring = mesh(new THREE.TorusGeometry(1.35, 0.28, 14, 40), ctx.M(BRASS, 0.3), 0, 1.25, -0.1); ctx.inner.add(ring);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.inner.add(mesh(sphere(0.12, 10), ctx.M(COPPER, 0.35), Math.cos(a) * 1.35, 1.25 + Math.sin(a) * 1.35, 0.2)); }
    ctx.inner.add(ctx.eyes(0.42, 0.17, 1.55, 1.18));
    for (const s of [-1, 1]) { const brow = mesh(rbox(0.42, 0.09, 0.08, 0.03), ctx.M('#2f3418', 0.5), s * 0.42, 1.86, 1.16); brow.rotation.z = s * 0.35; ctx.inner.add(brow); }
    const mouth = mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 20, Math.PI), ctx.M('#2f3418', 0.5), 0, 0.98, 1.12); ctx.inner.add(mouth);
    ['203.0.113.7', '198.51.100.23', '192.0.2.10'].forEach((ip, i) => {
      const t = tag(ip, 0.85, 0.22, [-0.6, 0.55, -0.1][i], [0.5, 0.62, 0.3][i], 1.12 - i * 0.04, '#2f3418', '#f4ecd0');
      t.rotation.z = [0.25, -0.2, 0.05][i]; ctx.inner.add(t);
    });
    for (let i = 0; i < 6; i++) { const c = mesh(rbox(0.22, 0.22, 0.22, 0.05), ctx.M([IRON, '#fffaf0', COPPER][i % 3], 0.6), Math.cos(i * 1.1) * 0.95, 1.25 + Math.sin(i * 1.7) * 0.85, 0.65); c.rotation.set(i, i * 0.7, 0); ctx.inner.add(c); }
    const wheel = new THREE.Group(); wheel.position.y = 2.9; ctx.inner.add(wheel);
    wheel.add(mesh(new THREE.TorusGeometry(0.4, 0.06, 8, 24), ctx.M('#d6453c', 0.4)).rotateX(Math.PI / 2));
    for (let i = 0; i < 3; i++) wheel.add(mesh(rbox(0.8, 0.05, 0.05, 0.02), ctx.M('#d6453c', 0.4)).rotateY(i * Math.PI / 3));
    ctx.inner.add(mesh(cyl(0.07, 0.07, 0.3, 10), ctx.M(IRON, 0.4), 0, 2.72, 0));
    const puffs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) { const p = mesh(sphere(0.18, 12), ctx.M('#f4f4f4', 0.8, { transparent: true, opacity: 0.7 }), 0, 3, 0, false); puffs.push(p); ctx.inner.add(p); }
    ctx.idle.push((t) => {
      blob.scale.set(1.05 + Math.sin(t * 2) * 0.03, 0.95 - Math.sin(t * 2) * 0.03, 0.9);
      wheel.rotation.y = Math.sin(t * 0.7) * 1.2;
      puffs.forEach((p, i) => { const k = (t * 0.4 + i / 4) % 1; p.position.set(Math.sin(i * 2.3) * 0.5 + k * 0.3, 3.0 + k * 1.2, -0.2); p.scale.setScalar(0.6 + k * 1.2); });
    });
    ctx.height = 1.55; ctx.big = true;
  },
};

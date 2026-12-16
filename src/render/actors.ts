// The hero (an original sculpted model), the enemies and the power-up props (rounded toys from primitives).
import * as THREE from 'three';
import { toy, ownToy, rbox, sphere, cyl, capsule, mesh, eyes, labelTexture, damp } from './util.ts';
import type { EnemyKind, PowerKind } from '../game/types.ts';
import { ENEMY_BUILDERS, type EnemyCtx } from './enemies.ts';
import { parseGlb, decodeBase64 } from './glb.ts';
import operatorGlb from 'virtual:operator-glb';

// ------------------------------------------------------------------ the Operator
// An original sculpted, textured and rigged toy figure (assets/operator.glb), posed by hand
// every frame: no baked animation clips, so the walk, idle, cast and fall stay ours to tune.
export interface Hero {
  group: THREE.Group;
  /** 0 idle … 1 full walk cycle speed */
  walk: number;
  /** The cursor the hero holds; projectiles start at its tip. */
  tip: THREE.Object3D;
  cast(): void;
  fall(): void;
  reset(): void;
  update(t: number, dt: number): void;
}

const HERO_HEIGHT = 2.35; // world units, hat top to sole (the model is 1 unit tall)

/** Rotation helpers in the model's own frame: +X forward, +Y up, Z across the shoulders. */
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
const rot = (axis: THREE.Vector3, a: number, out = new THREE.Quaternion()) => out.setFromAxisAngle(axis, a);

interface Joint { bone: THREE.Bone; rest: THREE.Quaternion; pw: THREE.Quaternion; pwInv: THREE.Quaternion }

export function buildHero(): Hero {
  const group = new THREE.Group();
  const body = new THREE.Group(); group.add(body);
  const glb = parseGlb(decodeBase64(operatorGlb));
  const model = glb.root;
  model.rotation.y = -Math.PI / 2; // the model looks down +X; the game's hero looks down +Z
  model.scale.setScalar(HERO_HEIGHT);
  body.add(model);
  for (const m of glb.meshes) {
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    const mat = m.material as THREE.MeshStandardMaterial;
    mat.roughness = 0.62; // a soft vinyl sheen instead of chalk
    m.visible = false;
  }
  const show = () => {
    for (const m of glb.meshes) {
      const mat = m.material as THREE.MeshStandardMaterial;
      // a faint glow from his own colours keeps him readable at dusk and under the combat dimming
      if (mat.map) { mat.emissiveMap = mat.map; mat.emissive.setRGB(0.16, 0.16, 0.16); mat.needsUpdate = true; }
      m.visible = true;
    }
  };
  glb.ready.then(show, show);

  // rest pose (T-pose) of every bone we drive, with its parent's rest rotation in the model frame
  const joints = new Map<string, Joint>();
  const want = {
    spine0: 'tripo::Spine_0', spine1: 'tripo::Spine_1', neck: 'tripo::Head_0', head: 'tripo::Head_1',
    // arm on the model's -Z side (the hero's left) and +Z side (the hero's right, the casting hand)
    lUp: 'tripo::0_Right_Limb_0', lFore: 'tripo::0_Right_Limb_1', lHand: 'tripo::0_Right_Limb_2',
    rUp: 'tripo::1_Left_Limb_0', rFore: 'tripo::1_Left_Limb_1', rHand: 'tripo::1_Left_Limb_2',
    lThigh: 'tripo::0_Left_Limb_0', lShin: 'tripo::0_Left_Limb_1', lFoot: 'tripo::0_Left_Limb_2',
    rThigh: 'tripo::1_Right_Limb_0', rShin: 'tripo::1_Right_Limb_1', rFoot: 'tripo::1_Right_Limb_2',
  } as const;
  type Name = keyof typeof want;
  const saved = { r: model.rotation.y, s: model.scale.x };
  model.rotation.y = 0; model.scale.setScalar(1); model.updateMatrixWorld(true);
  for (const [k, name] of Object.entries(want)) {
    const bone = glb.bones.get(name);
    if (!bone) continue;
    const pw = new THREE.Quaternion();
    bone.parent!.getWorldQuaternion(pw);
    joints.set(k, { bone, rest: bone.quaternion.clone(), pw, pwInv: pw.clone().invert() });
  }
  model.rotation.y = saved.r; model.scale.setScalar(saved.s);
  /** Set a bone to its rest pose turned by `delta`, given in the model frame. */
  const pose = (k: Name, delta: THREE.Quaternion) => {
    const j = joints.get(k);
    if (!j) return;
    j.bone.quaternion.copy(j.pwInv).multiply(delta).multiply(j.pw).multiply(j.rest);
  };
  const handPos = new THREE.Vector3();

  // a glowing cursor held in the right hand: the hero's "wand"
  const cursor = new THREE.Group();
  const stick = mesh(rbox(0.065, 0.24, 0.065, 0.025), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.2) }), 0, 0, 0, false);
  cursor.add(stick);
  const tip = new THREE.Object3D(); tip.position.y = 0.14; cursor.add(tip);
  group.add(cursor);

  let fallT = -1, phase = 0, castHold = 0, lift = 0;
  const hero: Hero = {
    group, walk: 0, tip,
    cast() { castHold = 0.45; },
    fall() { fallT = 0; },
    reset() { fallT = -1; castHold = 0; lift = 0; body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); },
    update(t, dt) {
      const w = hero.walk;
      phase += dt * 8.5 * w;
      const s = Math.sin(phase), c = Math.cos(phase);
      const idle = 1 - w;
      const breathe = Math.sin(t * 2.1);

      // legs: swing from the hip, bend the knee on the way forward, keep the sole flat-ish
      const sw = s * 0.62 * w;
      const kneeL = Math.max(0, c) * 0.9 * w, kneeR = Math.max(0, -c) * 0.9 * w;
      pose('lThigh', rot(AZ, sw, qa)); pose('lShin', rot(AZ, -kneeL, qa)); pose('lFoot', rot(AZ, kneeL * 0.5 - sw * 0.3, qa));
      pose('rThigh', rot(AZ, -sw, qa)); pose('rShin', rot(AZ, -kneeR, qa)); pose('rFoot', rot(AZ, kneeR * 0.5 + sw * 0.3, qa));

      // arms down from the T-pose, swinging against the legs; elbows soft
      const drop = 1.18 + breathe * 0.025 * idle;
      const armSw = s * 0.55 * w;
      rot(AZ, -armSw, qb); rot(AX, -drop, qc); pose('lUp', qa.copy(qb).multiply(qc));
      pose('lFore', rot(AY, -(0.32 + Math.max(0, -s) * 0.4 * w), qa));
      pose('lHand', rot(AX, -0.15, qa));
      // the casting arm: snaps forward with the cursor, holds a beat, then eases back down
      castHold = Math.max(0, castHold - dt);
      lift = damp(lift, castHold > 0 ? 1.5 : 0, castHold > 0 ? 22 : 6, dt);
      rot(AZ, armSw * (1 - lift / 1.5) + lift, qb); rot(AX, drop + lift * 0.12, qc); pose('rUp', qa.copy(qb).multiply(qc));
      pose('rFore', rot(AY, (0.38 - lift * 0.2) + Math.max(0, s) * 0.4 * w, qa));
      pose('rHand', rot(AX, 0.15, qa));

      // body: lean into the walk, breathe when standing, a little head bob and tilt
      pose('spine0', rot(AZ, -0.07 * w - lift * 0.04, qa));
      pose('spine1', rot(AY, s * 0.08 * w + lift * 0.12, qb).multiply(rot(AZ, breathe * 0.015 * idle, qc)));
      pose('neck', rot(AX, Math.sin(t * 1.3) * 0.05 * idle, qa));
      pose('head', rot(AZ, Math.sin(t * 0.9) * 0.04 * idle + 0.05 * w, qa));
      body.position.y = Math.abs(s) * 0.07 * w + breathe * 0.01 * idle;

      // cursor follows the right hand (in the hero group's frame), upright and a little ahead
      const hj = joints.get('rHand');
      if (hj) {
        group.updateMatrixWorld(true);
        hj.bone.getWorldPosition(handPos);
        group.worldToLocal(handPos);
        cursor.position.copy(handPos).add(new THREE.Vector3(0, 0.05, 0.08));
        cursor.rotation.x = 0.35 + lift * 0.5;
      }
      cursor.visible = fallT < 0 && (Math.sin(t * 6) > -0.2 || castHold > 0);

      if (fallT >= 0) { fallT = Math.min(1, fallT + dt * 2.2); body.rotation.x = -fallT * 1.45; body.position.y = -fallT * 0.1; }
    },
  };
  hero.update(0, 0);
  return hero;
}

/** Where the hero's cursor tip is in world space (projectiles start there). */
export function castOrigin(hero: Hero): THREE.Vector3 {
  hero.group.updateMatrixWorld(true);
  return hero.tip.getWorldPosition(new THREE.Vector3());
}

// ------------------------------------------------------------------ enemies
export interface EnemyActor {
  group: THREE.Group;
  /** height of the face, for aiming */
  height: number;
  flash(): void;
  update(t: number, dt: number): void;
}

const flashable = (m: THREE.MeshStandardMaterial) => { m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = 0; return m; };

/** Enemy kinds that stand further back (bosses). */
export const bigKinds = new Set<string>(['logblob']);

export function buildEnemy(kind: EnemyKind): EnemyActor {
  const group = new THREE.Group();
  const inner = new THREE.Group(); group.add(inner);
  const mats: THREE.MeshStandardMaterial[] = [];
  const M = (c: string, rough = 0.4, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => { const m = flashable(ownToy(c, rough, extra)); mats.push(m); return m; };
  let height = 1;
  let float = 0; // hover amplitude
  let spin = 0;
  const idle: ((t: number) => void)[] = [];

  const ghostBody = (c: string, opacity: number, size = 1) => {
    const m = M(c, 0.3, { transparent: opacity < 1, opacity });
    inner.add(mesh(sphere(0.5 * size, 28), m, 0, 1.0 * size, 0));
    const skirt = mesh(cyl(0.5 * size, 0.56 * size, 0.6 * size, 28, ), m, 0, 0.7 * size, 0); inner.add(skirt);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; inner.add(mesh(sphere(0.12 * size, 10), m, Math.cos(a) * 0.46 * size, 0.42 * size, Math.sin(a) * 0.46 * size)); }
    inner.add(eyes(0.16 * size, 0.08 * size, 1.05 * size, 0.46 * size));
    height = 1.05 * size;
  };

  switch (kind) {
    case 'echo': {
      const m = M('#8fe9ff', 0.2, { transparent: true, opacity: 0.8, emissive: new THREE.Color('#4fd6ff') });
      m.emissiveIntensity = 0.35;
      inner.add(mesh(sphere(0.42, 26), m, 0, 1.1, 0));
      const tail = mesh(new THREE.ConeGeometry(0.34, 0.8, 20), m, 0, 0.55, 0); tail.rotation.x = Math.PI; inner.add(tail);
      inner.add(eyes(0.14, 0.075, 1.15, 0.38));
      const q = mesh(rbox(0.12, 0.3, 0.12, 0.04), M('#ffffff'), 0, 1.75, 0); inner.add(q); // "?" stem
      inner.add(mesh(sphere(0.07, 10), M('#ffffff'), 0, 1.5, 0));
      height = 1.15; float = 0.18; break;
    }
    case 'fog': {
      const m = M('#d9dde6', 0.8);
      for (const [x, y, z, r] of [[0, 0.9, 0, 0.55], [0.45, 0.75, 0.1, 0.4], [-0.45, 0.78, 0.05, 0.42], [0.2, 1.25, -0.1, 0.38], [-0.25, 1.2, 0.1, 0.35]]) inner.add(mesh(sphere(r, 20), m, x, y, z));
      inner.add(eyes(0.16, 0.08, 0.95, 0.52));
      height = 1; float = 0.12; break;
    }
    case 'letter': {
      inner.add(mesh(rbox(1.1, 0.75, 0.22, 0.08), M('#fff2da', 0.5), 0, 0.8, 0));
      const flap = mesh(new THREE.ConeGeometry(0.62, 0.42, 4), M('#f3dfbd', 0.5), 0, 0.95, 0.1); flap.rotation.set(Math.PI / 2, Math.PI / 4, 0); flap.scale.set(1, 1, 0.25); inner.add(flap);
      inner.add(mesh(cyl(0.12, 0.12, 0.06, 18), M('#d6332f', 0.3), 0, 0.8, 0.16).rotateX(Math.PI / 2));
      inner.add(eyes(0.24, 0.07, 0.62, 0.13));
      height = 0.8; float = 0.1; break;
    }
    case 'signpost': {
      inner.add(mesh(cyl(0.08, 0.1, 1.8, 10), M('#8a5d3b', 0.7), 0, 0.9, 0));
      const arrows = new THREE.Group(); arrows.position.y = 1.2; inner.add(arrows);
      ['#ffd36b', '#8cc4ef', '#f29a7c'].forEach((c, i) => {
        const a = mesh(rbox(0.9, 0.24, 0.07, 0.05), M(c, 0.5), 0.25, i * 0.3 - 0.3, 0); a.rotation.y = i * 1.9; arrows.add(a);
      });
      idle.push((t) => { arrows.rotation.y = t * 1.8; });
      inner.add(eyes(0.1, 0.06, 1.7, 0.1));
      height = 1.4; break;
    }
    case 'dust': {
      inner.add(mesh(new THREE.IcosahedronGeometry(0.5, 2), M('#b7b0a8', 0.95, { flatShading: true }), 0, 0.55, 0));
      inner.add(eyes(0.15, 0.08, 0.62, 0.44));
      height = 0.6; spin = 0.4; break;
    }
    case 'stair': case 'gremlin': {
      const c = kind === 'stair' ? '#7fc77a' : '#ff9a52';
      inner.add(mesh(sphere(0.42, 24), M(c, 0.45), 0, 0.55, 0));
      for (const s of [-1, 1]) {
        const ear = mesh(new THREE.ConeGeometry(0.16, 0.5, 12), M(c, 0.45), s * 0.38, 0.85, 0); ear.rotation.z = -s * 0.9; inner.add(ear);
        inner.add(mesh(capsule(0.08, 0.15), M(c, 0.45), s * 0.18, 0.12, 0));
      }
      inner.add(eyes(0.13, 0.09, 0.62, 0.36));
      const grin = mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 16, Math.PI), M('#3b1d1d', 0.4), 0, 0.45, 0.4); grin.rotation.z = Math.PI; inner.add(grin);
      if (kind === 'stair') for (let i = 0; i < 3; i++) inner.add(mesh(rbox(0.5, 0.16, 0.3, 0.04), M('#d8b98c', 0.6), 0.7, 0.08 + i * 0.16, -0.1 + i * 0.12));
      height = 0.65; break;
    }
    case 'dotghost': {
      ghostBody('#f4f6ff', 0.62);
      for (let i = 0; i < 3; i++) inner.add(mesh(sphere(0.07, 10), M('#7b8cff', 0.3), -0.25 + i * 0.25, 1.65, 0));
      float = 0.15; break;
    }
    case 'scroll': {
      const sc = mesh(cyl(0.3, 0.3, 1.0, 24), M('#f6e7c6', 0.55), 0, 0.75, 0); sc.rotation.z = Math.PI / 2; sc.position.y = 0.6; inner.add(sc);
      inner.add(mesh(rbox(0.9, 0.7, 0.04, 0.02), M('#fff5dd', 0.6), 0, 0.2 + 0.4, 0.28));
      for (const s of [-1, 1]) { const k = mesh(cyl(0.34, 0.34, 0.08, 20), M('#c9945e', 0.5), s * 0.52, 0.6, 0); k.rotation.z = Math.PI / 2; inner.add(k); }
      inner.add(eyes(0.18, 0.07, 0.7, 0.31));
      height = 0.7; float = 0.08; break;
    }
    case 'fragile': {
      inner.add(mesh(rbox(0.8, 1.0, 0.12, 0.05), M('#ffffff', 0.5), 0, 0.75, 0));
      const crack = mesh(rbox(0.04, 0.6, 0.02, 0.01), M('#555566', 0.5), 0.15, 0.85, 0.07); crack.rotation.z = 0.5; inner.add(crack);
      const tape = mesh(rbox(0.5, 0.12, 0.02, 0.01), M('#ffd36b', 0.4), -0.1, 0.5, 0.07); tape.rotation.z = -0.3; inner.add(tape);
      inner.add(eyes(0.16, 0.07, 0.95, 0.07));
      height = 0.95; float = 0.1; break;
    }
    case 'wraith': {
      const m = M('#6a4fb3', 0.35, { emissive: new THREE.Color('#3a1f73') });
      const robe = mesh(new THREE.ConeGeometry(0.6, 1.6, 24, 1, true), m, 0, 0.8, 0); inner.add(robe);
      inner.add(mesh(sphere(0.4, 24), m, 0, 1.55, 0));
      const face = mesh(sphere(0.3, 20), M('#1a1230', 0.6), 0, 1.52, 0.18); face.scale.z = 0.6; inner.add(face);
      for (const s of [-1, 1]) inner.add(mesh(sphere(0.06, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.2, 2.6) }), s * 0.12, 1.55, 0.36, false));
      const tag = mesh(rbox(0.6, 0.26, 0.04, 0.04), new THREE.MeshStandardMaterial({ map: labelTexture('rwx', { bg: '#fff3dc', fg: '#3a1f73', w: 128, h: 56 }), roughness: 0.5 }), 0, 0.9, 0.48, false);
      inner.add(tag);
      height = 1.55; float = 0.14; break;
    }
    case 'root': {
      const m = M('#8a5a3c', 0.7);
      const k = mesh(new THREE.TorusKnotGeometry(0.38, 0.12, 80, 12, 2, 3), m, 0, 0.8, 0); inner.add(k);
      idle.push((t) => { k.rotation.y = t * 0.6; });
      for (let i = 0; i < 4; i++) { const r = mesh(capsule(0.07, 0.5), m, Math.cos(i * 1.6) * 0.4, 0.2, Math.sin(i * 1.6) * 0.4); r.rotation.z = Math.cos(i) * 0.8; inner.add(r); }
      inner.add(mesh(rbox(0.5, 0.22, 0.16, 0.05), M('#9fd36b', 0.5), 0, 1.35, 0));
      inner.add(eyes(0.14, 0.08, 0.85, 0.5));
      height = 0.85; break;
    }
    case 'keyhole': {
      const plate = mesh(cyl(0.55, 0.55, 0.16, 32), M('#e6b955', 0.25), 0, 0.95, 0); plate.rotation.x = Math.PI / 2; inner.add(plate);
      inner.add(mesh(sphere(0.12, 14), M('#2a1f24', 0.4), 0, 1.02, 0.08));
      inner.add(mesh(new THREE.ConeGeometry(0.1, 0.28, 12), M('#2a1f24', 0.4), 0, 0.84, 0.08));
      const eye = mesh(sphere(0.07, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 1) }), 0, 1.03, 0.14, false); inner.add(eye);
      idle.push((t) => { eye.position.x = Math.sin(t * 1.7) * 0.03; });
      inner.add(mesh(cyl(0.08, 0.1, 0.5, 10), M('#8a5d3b', 0.7), 0, 0.25, 0));
      height = 1.0; float = 0.06; break;
    }
    case 'mimic': {
      inner.add(mesh(rbox(1.0, 0.55, 0.7, 0.12), M('#c98b4f', 0.5), 0, 0.3, 0));
      const lid = mesh(rbox(1.04, 0.24, 0.74, 0.1), M('#b5753b', 0.5), 0, 0.68, -0.05); inner.add(lid);
      inner.add(mesh(rbox(0.6, 0.24, 0.04, 0.04), new THREE.MeshStandardMaterial({ map: labelTexture('todo', { bg: '#ffffff', fg: '#333', w: 128, h: 56 }), roughness: 0.5 }), 0, 0.3, 0.36, false));
      const tongue = mesh(rbox(0.3, 0.06, 0.4, 0.03), M('#ff7a8a', 0.4), 0, 0.58, 0.35); inner.add(tongue);
      idle.push((t) => { lid.rotation.x = -0.25 - Math.max(0, Math.sin(t * 2.5)) * 0.35; lid.position.y = 0.68 + Math.max(0, Math.sin(t * 2.5)) * 0.08; });
      inner.add(eyes(0.2, 0.07, 0.86, 0.3));
      height = 0.8; break;
    }
    case 'mole': {
      const m = M('#8c6a55', 0.6);
      const b = mesh(sphere(0.5, 24), m, 0, 0.5, 0); b.scale.set(1, 1.1, 1); inner.add(b);
      inner.add(mesh(sphere(0.12, 12), M('#ff9eb8', 0.3), 0, 0.55, 0.5));
      for (const s of [-1, 1]) inner.add(mesh(sphere(0.14, 12), M('#f3c9a5', 0.5), s * 0.4, 0.2, 0.32));
      inner.add(eyes(0.15, 0.06, 0.78, 0.43));
      inner.add(mesh(cyl(0.7, 0.8, 0.12, 24), M('#7a5a3c', 0.9), 0, 0.03, 0));
      height = 0.8; break;
    }
    case 'drake': {
      const m = M('#5fa8e8', 0.4);
      inner.add(mesh(sphere(0.45, 24), m, 0, 0.6, 0));
      inner.add(mesh(sphere(0.32, 22), m, 0, 1.15, 0.12));
      inner.add(mesh(sphere(0.16, 14), M('#bfe0ff', 0.4), 0, 1.07, 0.4));
      for (const s of [-1, 1]) {
        const w = mesh(new THREE.ConeGeometry(0.3, 0.7, 4), M('#9ad0ff', 0.4), s * 0.55, 0.85, -0.1); w.rotation.z = -s * 1.2; w.scale.z = 0.2; inner.add(w);
        idle.push((t) => { w.rotation.z = -s * (1.2 + Math.sin(t * 6) * 0.25); });
        const horn = mesh(new THREE.ConeGeometry(0.06, 0.22, 8), M('#ffe6a8', 0.4), s * 0.15, 1.45, 0.05); inner.add(horn);
      }
      inner.add(eyes(0.13, 0.07, 1.22, 0.38));
      height = 1.2; float = 0.1; break;
    }
    case 'hollow': {
      const m = M('#e8c48f', 0.55);
      inner.add(mesh(rbox(1.0, 0.1, 1.0, 0.05), m, 0, 0.05, 0));
      for (const [x, z, w, d] of [[0, -0.45, 1, 0.1], [-0.45, 0, 0.1, 1], [0.45, 0, 0.1, 1], [0, 0.45, 1, 0.1]]) inner.add(mesh(rbox(w, 0.8, d, 0.04), m, x, 0.45, z));
      inner.add(eyes(0.16, 0.08, 0.45, 0.1));
      height = 0.5; break;
    }
    case 'blobling': case 'logblob': {
      const big = kind === 'logblob';
      const s = big ? 2.1 : 0.9;
      const m = M('#7ed957', 0.18, { transparent: true, opacity: 0.88 });
      const blob = mesh(sphere(0.6 * s, 36), m, 0, 0.5 * s, 0); blob.scale.set(1, 0.85, 1); inner.add(blob);
      const lines = labelTexture('ERROR WARN', { fg: '#1f5a1a', w: 256, h: 64, font: '700 26px ui-monospace, monospace' });
      for (let i = 0; i < (big ? 4 : 2); i++) {
        const strip = mesh(new THREE.PlaneGeometry(0.7 * s, 0.14 * s), new THREE.MeshBasicMaterial({ map: lines, transparent: true }), (i % 2 ? 0.1 : -0.1) * s, (0.35 + i * 0.14) * s, 0.53 * s, false);
        inner.add(strip);
      }
      inner.add(eyes(0.2 * s, 0.09 * s, 0.72 * s, 0.5 * s));
      if (big) {
        for (const sx of [-1, 1]) { const brow = mesh(rbox(0.3, 0.06, 0.05, 0.02), M('#1f5a1a', 0.4), sx * 0.42, 1.78, 1.02); brow.rotation.z = sx * 0.4; inner.add(brow); }
        for (let i = 0; i < 6; i++) { const b = mesh(sphere(0.12 + (i % 3) * 0.05, 12), m, Math.cos(i) * 1.4, 0.15, Math.sin(i) * 1.4); inner.add(b); idle.push((t) => { b.position.y = 0.12 + Math.abs(Math.sin(t * 2 + i)) * 0.15; }); }
      }
      idle.push((t) => { blob.scale.set(1 + Math.sin(t * 3) * 0.04, 0.85 - Math.sin(t * 3) * 0.04, 1 + Math.sin(t * 3) * 0.04); });
      height = 0.75 * s; break;
    }
    default: {
      // later worlds' enemies live in src/render/enemies-wN.ts
      const ctx: EnemyCtx = { inner, M, eyes, ghostBody, idle, height: 1, float: 0, spin: 0, big: false };
      const b = ENEMY_BUILDERS[kind];
      if (b) b(ctx); else { ghostBody(`hsl(${[...kind].reduce((a, c) => a + c.charCodeAt(0), 0) % 360}, 60%, 70%)`, 0.9); ctx.height = height; }
      height = ctx.height; float = ctx.float; spin = ctx.spin; bigKinds.add(ctx.big ? kind : '');
    }
  }

  let flashT = 0, shake = 0;
  return {
    group, height: height + 0.0,
    flash() { flashT = 1; shake = 1; },
    update(t, dt) {
      inner.position.y = float ? Math.sin(t * 2.4) * float + float : 0;
      inner.rotation.y = spin ? Math.sin(t * spin * 3) * 0.3 : Math.sin(t * 0.9) * 0.08;
      for (const f of idle) f(t);
      if (flashT > 0) { flashT = Math.max(0, flashT - dt * 4); for (const m of mats) m.emissiveIntensity = Math.max(m === mats[0] && kind === 'echo' ? 0.35 : 0, flashT * 1.6); }
      if (shake > 0) { shake = Math.max(0, shake - dt * 5); inner.position.x = Math.sin(t * 70) * 0.08 * shake; }
    },
  };
}

// ------------------------------------------------------------------ pickups
export function buildPickup(kind: PowerKind): THREE.Group {
  const g = new THREE.Group();
  const item = new THREE.Group(); item.name = 'item'; item.position.y = 0.9; g.add(item);
  switch (kind) {
    case 'coffee': {
      item.add(mesh(cyl(0.22, 0.18, 0.4, 20), toy('#ffffff', 0.3), 0, 0, 0));
      item.add(mesh(cyl(0.19, 0.19, 0.02, 20), toy('#6b3f24', 0.2), 0, 0.19, 0));
      const h = mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 16), toy('#ffffff', 0.3), 0.24, 0, 0); item.add(h);
      for (let i = 0; i < 2; i++) { const s = mesh(sphere(0.05, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 }), -0.05 + i * 0.1, 0.35 + i * 0.1, 0, false); item.add(s); }
      break;
    }
    case 'tab': {
      item.add(mesh(rbox(0.7, 0.24, 0.42, 0.08), toy('#f4f1ea', 0.35), 0, 0, 0));
      const top = mesh(new THREE.PlaneGeometry(0.56, 0.3), new THREE.MeshBasicMaterial({ map: labelTexture('Tab ⇥', { fg: '#333', w: 192, h: 96 }), transparent: true }), 0, 0.125, 0, false);
      top.rotation.x = -Math.PI / 2; item.add(top);
      item.rotation.x = 0.5;
      break;
    }
    case 'man': {
      item.add(mesh(rbox(0.5, 0.64, 0.14, 0.04), toy('#3e6fd8', 0.4), 0, 0, 0));
      item.add(mesh(rbox(0.44, 0.58, 0.12, 0.02), toy('#fffaf0', 0.6), 0.04, 0, 0));
      const cover = mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshBasicMaterial({ map: labelTexture('man', { fg: '#ffffff', w: 128, h: 64 }), transparent: true }), 0, 0.12, 0.072, false);
      item.add(cover);
      break;
    }
    case 'sudo': {
      const sh = mesh(cyl(0.34, 0.34, 0.1, 6), toy('#f0b43c', 0.25), 0, 0, 0); sh.rotation.x = Math.PI / 2; sh.scale.y = 1; item.add(sh);
      const face = mesh(new THREE.PlaneGeometry(0.42, 0.3), new THREE.MeshBasicMaterial({ map: labelTexture('#', { fg: '#7a3c00', w: 96, h: 96 }), transparent: true }), 0, 0, 0.056, false);
      item.add(face);
      break;
    }
  }
  const glow = mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.0) }), 0, 0.08, 0, false);
  glow.rotation.x = Math.PI / 2; g.add(glow);
  return g;
}

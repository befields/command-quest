// The game view: Shell Street, the Operator walking the path, enemies stepping out, the camera
// (high three-quarter, pushing in for combat), warm late-afternoon light (dusk in dark theme) and
// the world dimming while a fight is on.
import * as THREE from 'three';
import type { View, Stage } from './stage.ts';
import { buildTown, LEVEL_SPANS, type Town } from './town.ts';
import { THEMES } from './themes.ts';
import { buildHero, buildEnemy, buildPickup, castOrigin, bigKinds, type Hero, type EnemyActor } from './actors.ts';
import { Fx, HIT_COLORS } from './fx.ts';
import { damp, easeOutBack, disposeTree } from './util.ts';
import type { EnemyKind, PowerKind } from '../game/types.ts';

type CamMode = 'title' | 'walk' | 'combat' | 'practice';

/** A house's corners reach this far past its footprint radius (its height comes from the theme). */
const HOUSE_CORNER = 0.6;
/** Combat camera direction from the fight: from one side of the street, swung `toward` the enemy
 *  (negative: toward the hero), from above. */
function combatOffset(side: THREE.Vector3, dir: THREE.Vector3, toward: number): THREE.Vector3 {
  return side.clone().multiplyScalar(0.9).addScaledVector(dir, toward).setY(0.72).normalize();
}

export class World implements View {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.5, 240);
  town: Town;
  readonly hero: Hero;
  readonly fx = new Fx();
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private spot: THREE.SpotLight;
  private dark = false;
  private aspect = 1;
  private w = 1; private h = 1;
  mode: CamMode = 'title';
  /** 0 = normal world, 1 = fully dimmed combat. */
  private dim = 0;
  private camPos = new THREE.Vector3(30, 40, 40);
  private camLook = new THREE.Vector3();
  /** fraction of the path the hero is at */
  heroU = 0;
  private walkTarget: number | null = null;
  private onArrive: (() => void) | null = null;
  walkSpeed = 3.4;
  enemy: EnemyActor | null = null;
  private enemyAnim: { kind: 'rise' | 'die'; t: number; done?: () => void } | null = null;
  private pickups: { u: number; kind: PowerKind; obj: THREE.Group; taken: boolean }[] = [];
  onPickup: ((k: PowerKind) => void) | null = null;
  /** fraction of screen height the action is lifted (the terminal covers the bottom) */
  private shift = 0;
  private shiftTarget = 0;
  reducedMotion = false;
  /** true once the camera has arrived where it is heading (tests wait for this before screenshots) */
  settled = false;
  private shakeT = 0;

  private stage: Stage;

  constructor(stage: Stage) {
    this.stage = stage;
    this.town = buildTown(THEMES.w1);
    this.scene.add(this.town.group);
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1);
    this.sun = new THREE.DirectionalLight('#fff', 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -18; sc.near = 1; sc.far = 90;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 4;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.spot = new THREE.SpotLight('#ffe2b0', 0, 26, 0.5, 0.6, 1.2);
    this.scene.add(this.spot, this.spot.target);
    this.hero = buildHero();
    this.scene.add(this.hero.group);
    this.scene.add(this.fx.group);
    this.scene.fog = new THREE.Fog('#fff', 70, 150);
    this.setTheme(false);
    this.placeHero(0);
  }

  /** Show another world's island (rebuilds the scenery; the path is the same shape in every world). */
  setWorld(id: string) {
    if (this.town.theme.id === id || !THEMES[id]) return;
    this.scene.remove(this.town.group);
    this.town.dispose();
    this.town = buildTown(THEMES[id]);
    this.scene.add(this.town.group);
    this.setTheme(this.dark);
  }
  get worldId() { return this.town.theme.id; }

  setTheme(dark: boolean) {
    this.dark = dark;
    const s = dark ? this.town.theme.sky.dark : this.town.theme.sky.light;
    this.scene.background = new THREE.Color(s.bg);
    (this.scene.fog as THREE.Fog).color.set(s.fog);
    this.hemi.color.set(s.hemiSky); this.hemi.groundColor.set(s.hemiGround);
    this.sun.color.set(s.sun);
    this.town.windows.emissiveIntensity = s.win;
    this.town.lamps.emissiveIntensity = s.lamp;
  }
  get isDark() { return this.dark; }

  // ------------------------------------------------------------ hero and path
  levelStartU(level: number) { return LEVEL_SPANS[level][0] + 0.012; }
  /** Where the hero stops for enemy i of n on this level. */
  encounterU(level: number, i: number, n: number) {
    const [a, b] = LEVEL_SPANS[level];
    if (n === 1) return b - 0.03;
    return a + ((i + 1) / (n + 0.4)) * (b - a);
  }
  /** Where pickup "before enemy i" sits. */
  pickupU(level: number, i: number, n: number) {
    const prev = i === 0 ? this.levelStartU(level) : this.encounterU(level, i - 1, n);
    return (prev + this.encounterU(level, i, n)) / 2;
  }

  placeHero(u: number) {
    this.heroU = u; this.walkTarget = null; this.onArrive = null;
    this.hero.reset();
    this.poseHero();
    this.snapCamera();
  }

  walkTo(u: number, onArrive: () => void) { this.walkTarget = u; this.onArrive = onArrive; }
  get walking() { return this.walkTarget !== null; }

  private poseHero() {
    const c = this.town.curve;
    const p = c.getPointAt(Math.min(0.999, Math.max(0, this.heroU)));
    this.hero.group.position.set(p.x, 0.18, p.z);
    let look: THREE.Vector3;
    if (this.enemy && this.walkTarget === null) look = this.enemy.group.position;
    else look = c.getPointAt(Math.min(0.999, this.heroU + 0.004));
    const yaw = Math.atan2(look.x - p.x, look.z - p.z);
    this.hero.group.rotation.y = this.hero.group.rotation.y + angleDelta(this.hero.group.rotation.y, yaw) * 0.25;
  }

  setPickups(list: { u: number; kind: PowerKind }[]) {
    for (const p of this.pickups) { this.scene.remove(p.obj); disposeTree(p.obj); }
    this.pickups = list.map((l) => {
      const obj = buildPickup(l.kind);
      const pt = this.town.curve.getPointAt(l.u);
      obj.position.set(pt.x, 0.15, pt.z);
      this.scene.add(obj);
      return { ...l, obj, taken: false };
    });
  }

  // ------------------------------------------------------------ enemies
  spawnEnemy(kind: EnemyKind, u: number, done: () => void) {
    this.removeEnemy();
    const e = buildEnemy(kind);
    this.enemy = e;
    const p = this.town.curve.getPointAt(Math.min(0.999, u + 0.028 * (bigKinds.has(kind) ? 1.6 : 1)));
    e.group.position.set(p.x, 0.18, p.z);
    const h = this.hero.group.position;
    e.group.rotation.y = Math.atan2(h.x - p.x, h.z - p.z);
    e.group.scale.setScalar(0.01);
    this.scene.add(e.group);
    this.enemyAnim = { kind: 'rise', t: 0, done };
    this.fx.burst(new THREE.Vector3(p.x, 0.3, p.z), new THREE.Color(1.6, 1.5, 1.3), 10, 2);
  }
  killEnemy(done: () => void) {
    if (!this.enemy || this.enemyAnim?.kind === 'die') { done(); return; }
    const at = this.enemy.group.position.clone(); at.y += this.enemy.height * 0.8;
    this.fx.burst(at, HIT_COLORS.finish, 34, 4.5, true);
    this.enemyAnim = { kind: 'die', t: 0, done };
    this.shakeT = 0.35;
  }
  removeEnemy() { if (this.enemy) { this.scene.remove(this.enemy.group); disposeTree(this.enemy.group); } this.enemy = null; this.enemyAnim = null; }

  /** A glowing hit from the hero's cursor to the enemy. */
  cast(kind: keyof typeof HIT_COLORS, onHit?: () => void) {
    const target = this.enemy;
    if (!target) return;
    this.hero.cast();
    this.hero.group.updateMatrixWorld();
    const from = castOrigin(this.hero);
    const to = target.group.position.clone(); to.y += target.height * 0.85;
    const big = kind === 'finish';
    this.fx.bolt(from, to, HIT_COLORS[kind], () => {
      if (this.enemy !== target) return; // that enemy is already gone
      target.flash();
      this.fx.burst(to, HIT_COLORS[kind], big ? 18 : 7, big ? 3.2 : 1.8);
      onHit?.();
    }, big);
  }

  // ------------------------------------------------------------ camera
  setMode(m: CamMode) {
    this.mode = m;
    this.shiftTarget = m === 'combat' ? (this.aspect < 0.8 ? 0.2 : 0.13) : m === 'walk' ? (this.aspect < 0.8 ? 0.06 : 0.03) : 0;
  }

  private desiredCamera(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } {
    const portrait = this.aspect < 1 ? Math.min(2.1, 1 + (1 - this.aspect) * 1.15) : 1;
    const hp = this.hero.group.position;
    if (this.mode === 'title' || this.mode === 'practice') {
      const a = t * 0.035 + 0.6;
      const r = 44 * portrait, look = new THREE.Vector3(0, 0, 1);
      return { pos: new THREE.Vector3(Math.sin(a) * r * 0.55, 36 * portrait, Math.cos(a) * r * 0.75), look };
    }
    if (this.mode === 'combat' && this.enemy) {
      const ep = this.enemy.group.position;
      const look = new THREE.Vector3().addVectors(hp, ep).multiplyScalar(0.5); look.y += 0.9;
      const sep = hp.distanceTo(ep);
      const dist = (6.6 + sep * 0.9) * portrait * (this.enemy.height > 1.3 ? 1.25 : 1);
      const dir = new THREE.Vector3().subVectors(ep, hp).setY(0).normalize();
      const off = this.combatView(look, dir, dist * 1.3, hp, ep).clone();
      return { pos: look.clone().add(off.multiplyScalar(dist * 1.3)), look };
    }
    const look = hp.clone(); look.y += 0.6;
    const dist = 31 * portrait;
    return { pos: look.clone().add(new THREE.Vector3(0, 0.86, 0.62).normalize().multiplyScalar(dist)), look };
  }

  /** One view per enemy, picked when the fight starts, so the camera never swings mid-fight. */
  private sideCache: { key: object; off: THREE.Vector3 } | null = null;
  /** Which way the combat camera looks at the fight from: side-on from the near side of the street
   *  when that view is clear of houses, else the first clear one of a few angles swung toward the
   *  enemy (so the hero's face shows) or, last, toward the hero; else the least blocked. */
  private combatView(look: THREE.Vector3, dir: THREE.Vector3, reach: number, hero: THREE.Vector3, foe: THREE.Vector3): THREE.Vector3 {
    const key: object = this.enemy ?? this;
    if (this.sideCache?.key === key) return this.sideCache.off;
    const a = new THREE.Vector3(-dir.z, 0, dir.x);
    const sides = a.z >= 0 ? [a, a.clone().negate()] : [a.clone().negate(), a];
    // trace sight lines from the camera to the hero (feet, chest, hat) and the enemy against each
    // house as a cylinder as wide as its corners and as tall as three floors and a roof; the
    // clearance is how far the closest line stays outside any house while low enough to hit it
    const targets = [hero.clone().setY(0.4), hero.clone().setY(1.3), hero.clone().setY(2.3), foe.clone().setY(0.6), foe.clone().setY(1.4)];
    const clearance = (off: THREE.Vector3) => {
      const cam = look.clone().addScaledVector(off, reach);
      let m = Infinity;
      for (const t of targets) {
        const n = Math.ceil(cam.distanceTo(t) / 0.5);
        for (let i = 1; i < n; i++) {
          const f = i / n, py = t.y + (cam.y - t.y) * f;
          if (py > this.town.houseTop) break;
          const px = t.x + (cam.x - t.x) * f, pz = t.z + (cam.z - t.z) * f;
          for (const hs of this.town.houses) m = Math.min(m, Math.hypot(hs.x - px, hs.z - pz) - hs.r - HOUSE_CORNER);
        }
      }
      return m;
    };
    let best: THREE.Vector3 | null = null, bestC = -Infinity;
    for (const toward of [0.32, 0.9, 1.6, -0.5]) {
      for (const s of sides) {
        const off = combatOffset(s, dir, toward), c = clearance(off);
        if (c >= 0.3) { best = off; bestC = Infinity; break; }
        if (c > bestC) { best = off; bestC = c; }
      }
      if (bestC === Infinity) break;
    }
    this.sideCache = { key, off: best! };
    return best!;
  }

  snapCamera() { const d = this.desiredCamera(0); this.camPos.copy(d.pos); this.camLook.copy(d.look); }

  layout(w: number, h: number) {
    this.w = w; this.h = h; this.aspect = w / h;
    this.camera.aspect = this.aspect;
    this.camera.fov = this.aspect < 1 ? 38 : 30;
    this.setMode(this.mode);
    this.applyViewOffset();
  }
  private applyViewOffset() {
    this.camera.setViewOffset(this.w, this.h, 0, this.h * this.shift, this.w, this.h);
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------ frame
  update(t: number, dt: number) {
    // walking
    if (this.walkTarget !== null) {
      const len = this.town.curve.getLength();
      const step = (this.walkSpeed * dt) / len;
      const dir = Math.sign(this.walkTarget - this.heroU);
      this.heroU += dir * step;
      this.hero.walk = damp(this.hero.walk, 1, 10, dt);
      if ((dir > 0 && this.heroU >= this.walkTarget) || (dir < 0 && this.heroU <= this.walkTarget) || dir === 0) {
        this.heroU = this.walkTarget; this.walkTarget = null;
        const cb = this.onArrive; this.onArrive = null; cb?.();
      }
    } else this.hero.walk = damp(this.hero.walk, 0, 10, dt);
    this.poseHero();
    // pickups bob, and are collected as the hero passes
    for (const p of this.pickups) {
      if (p.taken) {
        p.obj.position.y += dt * 3; p.obj.scale.multiplyScalar(Math.max(0, 1 - dt * 3));
        if (p.obj.scale.x < 0.05) p.obj.visible = false;
        continue;
      }
      const item = p.obj.getObjectByName('item')!;
      item.position.y = 0.9 + Math.sin(t * 2.5 + p.u * 40) * 0.12;
      item.rotation.y = t * 1.5;
      if (this.heroU >= p.u - 0.002) {
        p.taken = true;
        this.fx.burst(p.obj.position.clone().setY(1), new THREE.Color(2.6, 2.3, 1.2), 12, 2.4);
        this.onPickup?.(p.kind);
      }
    }
    // enemy rise / die
    if (this.enemy) {
      this.enemy.update(t, dt);
      const a = this.enemyAnim;
      if (a) {
        a.t += dt * (a.kind === 'rise' ? 2.2 : 2.6);
        const k = Math.min(1, a.t);
        if (a.kind === 'rise') this.enemy.group.scale.setScalar(Math.max(0.01, easeOutBack(k)));
        else { this.enemy.group.scale.setScalar(Math.max(0.01, 1 - k)); this.enemy.group.rotation.y += dt * 14; this.enemy.group.position.y = 0.18 + Math.sin(k * Math.PI) * 0.8; }
        if (k >= 1) {
          const done = a.done; this.enemyAnim = null;
          if (a.kind === 'die') this.removeEnemy();
          done?.();
        }
      }
    }
    this.hero.update(t, dt);
    this.fx.update(dt);
    this.town.update(t);

    // combat dims the world; a warm spot stays on the fighters
    const wantDim = this.mode === 'combat' ? 1 : 0;
    this.dim = damp(this.dim, wantDim, 4, dt || 0.016);
    const s = this.dark ? this.town.theme.sky.dark : this.town.theme.sky.light;
    this.hemi.intensity = s.hemi * (1 - this.dim * 0.55);
    this.sun.intensity = s.sunI * (1 - this.dim * 0.5);
    const hp = this.hero.group.position;
    const sp = this.sunPos(s.sunPos as number[]);
    this.sun.position.set(hp.x + sp[0], sp[1], hp.z + sp[2]);
    this.sun.target.position.copy(hp);
    this.spot.intensity = this.dim * (this.dark ? 60 : 45);
    const focus = this.enemy ? new THREE.Vector3().addVectors(hp, this.enemy.group.position).multiplyScalar(0.5) : hp;
    this.spot.position.set(focus.x + 2, 9, focus.z + 5);
    this.spot.target.position.copy(focus);

    // camera
    const d = this.desiredCamera(t);
    const k = this.mode === 'title' || this.mode === 'practice' ? 2 : 3.2;
    this.camPos.x = damp(this.camPos.x, d.pos.x, k, dt || 0.016); this.camPos.y = damp(this.camPos.y, d.pos.y, k, dt || 0.016); this.camPos.z = damp(this.camPos.z, d.pos.z, k, dt || 0.016);
    this.camLook.x = damp(this.camLook.x, d.look.x, k * 1.3, dt || 0.016); this.camLook.y = damp(this.camLook.y, d.look.y, k * 1.3, dt || 0.016); this.camLook.z = damp(this.camLook.z, d.look.z, k * 1.3, dt || 0.016);
    this.settled = this.camPos.distanceTo(d.pos) < 0.08 && this.camLook.distanceTo(d.look) < 0.05 && Math.abs(this.shift - this.shiftTarget) < 0.003;
    this.camera.position.copy(this.camPos);
    if (this.shakeT > 0 && !this.reducedMotion) { this.shakeT = Math.max(0, this.shakeT - dt); this.camera.position.x += Math.sin(t * 90) * this.shakeT * 0.25; }
    this.camera.lookAt(this.camLook);
    const prevShift = this.shift;
    this.shift = damp(this.shift, this.shiftTarget, 4, dt || 0.016);
    if (Math.abs(prevShift - this.shift) > 1e-4) this.applyViewOffset();
    // tilt-shift: keep the action sharp
    const band = this.mode === 'combat' ? 0.2 : this.mode === 'walk' ? 0.17 : 0.2;
    this.stage.setFocus(0.5 + this.shift, band);
  }

  private sunPos(p: number[]) { return p; }

  /** Screen position (CSS px) of the enemy's head, for floating labels. */
  enemyScreen(): { x: number; y: number } | null {
    if (!this.enemy) return null;
    const v = this.enemy.group.position.clone(); v.y += this.enemy.height + 0.9;
    v.project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h };
  }
}

function angleDelta(a: number, b: number) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }

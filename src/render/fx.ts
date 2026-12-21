// Magic: glowing hits that fly from the Operator's cursor to the enemy, sparks, and the finishing
// burst. Colors above 1.0 so the bloom pass picks them up.
import * as THREE from 'three';
import { sphere } from './util.ts';

// shared by every effect, so a long attract session doesn't keep making geometry (or new sphere-cache entries)
const SPARK_BOX = new THREE.BoxGeometry(0.14, 0.14, 0.04);
const RING = new THREE.TorusGeometry(0.4, 0.06, 8, 48);

interface Bolt { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; onHit: () => void; trail: THREE.Mesh[] }
interface Spark { mesh: THREE.Mesh; v: THREE.Vector3; life: number; max: number; gravity: number; spin: number }

export const HIT_COLORS = { command: new THREE.Color(3.0, 2.3, 0.9), option: new THREE.Color(0.9, 2.6, 3.0), path: new THREE.Color(3.0, 1.2, 2.2), finish: new THREE.Color(3.2, 2.8, 1.6) };

export class Fx {
  readonly group = new THREE.Group();
  private bolts: Bolt[] = [];
  private sparks: Spark[] = [];
  private rings: { mesh: THREE.Mesh; t: number }[] = [];
  reduced = false;

  bolt(from: THREE.Vector3, to: THREE.Vector3, color: THREE.Color, onHit: () => void, big = false) {
    const m = new THREE.Mesh(sphere(big ? 0.22 : 0.13, 14), new THREE.MeshBasicMaterial({ color }));
    m.position.copy(from);
    const trail: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const tm = new THREE.Mesh(sphere((big ? 0.16 : 0.09) * (1 - i * 0.16), 10), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(0.7), transparent: true, opacity: 0.7 - i * 0.12 }));
      tm.position.copy(from); trail.push(tm); this.group.add(tm);
    }
    this.group.add(m);
    this.bolts.push({ mesh: m, from: from.clone(), to: to.clone(), t: 0, dur: big ? 0.42 : 0.3, onHit, trail });
  }

  burst(at: THREE.Vector3, color: THREE.Color, n = 14, speed = 3, big = false) {
    const count = this.reduced ? Math.ceil(n / 2) : n;
    const palette = [color, new THREE.Color(2.6, 1.4, 2.4), new THREE.Color(1.0, 2.6, 2.2), new THREE.Color(2.8, 2.6, 1.0)];
    for (let i = 0; i < count; i++) {
      const geo = big && i % 2 ? SPARK_BOX : sphere(0.06 + Math.round(Math.random() * 5) / 100, 8); // six cached sizes
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: big ? palette[i % palette.length] : color, transparent: true }));
      m.position.copy(at);
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.3, Math.random() - 0.5).normalize();
      this.sparks.push({ mesh: m, v: dir.multiplyScalar(speed * (0.6 + Math.random() * 0.8)), life: 0, max: big ? 1.3 : 0.6, gravity: big ? 6 : 2, spin: (Math.random() - 0.5) * 12 });
      this.group.add(m);
    }
    if (big) {
      const r = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color, transparent: true }));
      r.position.copy(at); r.rotation.x = Math.PI / 2;
      this.group.add(r); this.rings.push({ mesh: r, t: 0 });
    }
  }

  get busy() { return this.bolts.length > 0; }

  update(dt: number) {
    for (const b of [...this.bolts]) {
      b.t += dt / b.dur;
      const k = Math.min(1, b.t);
      const p = new THREE.Vector3().lerpVectors(b.from, b.to, k);
      p.y += Math.sin(k * Math.PI) * 0.9;
      for (let i = b.trail.length - 1; i > 0; i--) b.trail[i].position.lerp(b.trail[i - 1].position, 0.6);
      b.trail[0].position.lerp(b.mesh.position, 0.6);
      b.mesh.position.copy(p);
      if (k >= 1) {
        this.group.remove(b.mesh, ...b.trail);
        (b.mesh.material as THREE.Material).dispose(); for (const t of b.trail) (t.material as THREE.Material).dispose();
        this.bolts.splice(this.bolts.indexOf(b), 1);
        b.onHit();
      }
    }
    for (const s of [...this.sparks]) {
      s.life += dt;
      s.v.y -= s.gravity * dt;
      s.mesh.position.addScaledVector(s.v, dt);
      s.mesh.rotation.x += s.spin * dt; s.mesh.rotation.y += s.spin * dt;
      if (s.mesh.position.y < 0.08) { s.mesh.position.y = 0.08; s.v.multiplyScalar(0.5); s.v.y = Math.abs(s.v.y) * 0.4; }
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - s.life / s.max;
      if (s.life >= s.max) { this.group.remove(s.mesh); (s.mesh.material as THREE.Material).dispose(); this.sparks.splice(this.sparks.indexOf(s), 1); }
    }
    for (const r of [...this.rings]) {
      r.t += dt * 1.8;
      r.mesh.scale.setScalar(1 + r.t * 6);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - r.t);
      if (r.t >= 1) { this.group.remove(r.mesh); (r.mesh.material as THREE.Material).dispose(); this.rings.splice(this.rings.indexOf(r), 1); }
    }
  }

  clear() {
    for (const b of this.bolts) { this.group.remove(b.mesh, ...b.trail); for (const m of [b.mesh, ...b.trail]) (m.material as THREE.Material).dispose(); }
    for (const s of this.sparks) { this.group.remove(s.mesh); (s.mesh.material as THREE.Material).dispose(); }
    for (const r of this.rings) { this.group.remove(r.mesh); (r.mesh.material as THREE.Material).dispose(); }
    this.bolts = []; this.sparks = []; this.rings = [];
  }
}

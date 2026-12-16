// One WebGL renderer for the whole game: soft shadows, ACES tone mapping, bloom on magic (only very
// bright, emissive things pass the threshold), and a tilt-shift blur at the top and bottom of the
// screen for the toy-diorama look. Low graphics turns off blur, shadows and bloom.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const TiltShift = (horizontal: boolean) => ({
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    texel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
    focus: { value: 0.5 }, // screen y (0 bottom, 1 top) that stays sharp
    band: { value: 0.22 }, // half-height of the sharp band
    amount: { value: 3.2 }, // blur radius in pixels at the edges
    dir: { value: horizontal ? new THREE.Vector2(1, 0) : new THREE.Vector2(0, 1) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 texel; uniform float focus; uniform float band; uniform float amount; uniform vec2 dir;
    varying vec2 vUv;
    void main(){
      float d = abs(vUv.y - focus);
      float k = smoothstep(band, band + 0.32, d) * amount;
      if (k < 0.05) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
      vec2 st = dir * texel * k;
      vec4 c = texture2D(tDiffuse, vUv) * 0.2270270270;
      c += texture2D(tDiffuse, vUv + st * 1.3846153846) * 0.3162162162;
      c += texture2D(tDiffuse, vUv - st * 1.3846153846) * 0.3162162162;
      c += texture2D(tDiffuse, vUv + st * 3.2307692308) * 0.0702702703;
      c += texture2D(tDiffuse, vUv - st * 3.2307692308) * 0.0702702703;
      gl_FragColor = c;
    }`,
});

export interface View {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  layout(w: number, h: number): void;
  update(t: number, dt: number): void;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bloom: UnrealBloomPass;
  private tiltH: ShaderPass;
  private tiltV: ShaderPass;
  private view: View | null = null;
  private timer = new THREE.Timer();
  private t = 0;
  timeScale = 1;
  paused = false;
  frames = 0;
  low: boolean;
  onFrame: ((dt: number) => void) | null = null;

  readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, low: boolean) {
    this.canvas = canvas;
    this.low = low;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.shadowMap.enabled = !low;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    this.composer = new EffectComposer(r);
    this.renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.45, 0.92);
    this.composer.addPass(this.bloom);
    this.tiltH = new ShaderPass(TiltShift(true));
    this.tiltV = new ShaderPass(TiltShift(false));
    this.composer.addPass(this.tiltH);
    this.composer.addPass(this.tiltV);
    this.composer.addPass(new OutputPass());
    this.applyLow();
    const onResize = () => this.resize();
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    this.resize();
    r.setAnimationLoop(() => this.frame());
  }

  private applyLow() {
    this.bloom.enabled = !this.low;
    this.tiltH.enabled = !this.low;
    this.tiltV.enabled = !this.low;
    this.renderer.shadowMap.enabled = !this.low;
  }

  setLow(low: boolean) {
    if (low === this.low) return;
    this.low = low; this.applyLow();
    this.renderer.shadowMap.needsUpdate = true;
    this.view?.scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true; });
    this.resize();
  }

  /** Where the sharp band sits (0 bottom … 1 top) and how wide it is. */
  setFocus(focus: number, band: number) {
    for (const p of [this.tiltH, this.tiltV]) { p.uniforms.focus.value = focus; p.uniforms.band.value = band; }
  }

  get quality() { return { bloom: this.bloom.enabled, blur: this.tiltH.enabled, shadows: this.renderer.shadowMap.enabled }; }

  setView(v: View) { this.view = v; this.renderPass.scene = v.scene; this.renderPass.camera = v.camera; this.resize(); }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    // keep big screens affordable: cap the drawing buffer near 2.4 million pixels
    let pr = this.low ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    pr = Math.min(pr, Math.sqrt(2_400_000 / (w * h)));
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    for (const p of [this.tiltH, this.tiltV]) p.uniforms.texel.value.set(1 / (w * pr), 1 / (h * pr));
    this.tiltH.uniforms.amount.value = this.tiltV.uniforms.amount.value = Math.max(1.6, Math.min(4, (h * pr) / 300));
    this.view?.layout(w, h);
  }

  private frame() {
    this.timer.update();
    const raw = Math.min(this.timer.getDelta(), 0.1);
    const dt = this.paused ? 0 : raw * this.timeScale;
    if (!this.view) return;
    this.t += dt;
    this.view.update(this.t, dt);
    this.composer.render();
    this.frames++;
    this.onFrame?.(raw);
  }
}

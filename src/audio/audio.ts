// Relaxing procedural music (one theme per world) and small sound effects, all made with Web Audio
// nodes at run time. No samples, no files. The context starts on the first key press or tap.

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface WorldTheme { bpm: number; chords: number[][]; scale: number[]; bassOct: number }
/** Shell Street: F major, soft electric piano, brushed drums, a wandering pentatonic pluck. */
const THEMES: Record<string, WorldTheme> = {
  w1: {
    bpm: 76,
    chords: [[53, 57, 60, 64], [57, 60, 64, 67], [50, 53, 57, 60], [46, 50, 53, 57]], // Fmaj7 Am7 Dm7 Bbmaj7
    scale: [65, 67, 69, 72, 74, 77, 79, 81],
    bassOct: -24,
  },
  /** Pipe Works: D dorian, a little quicker, a clockwork pluck. */
  w2: { bpm: 84, chords: [[50, 53, 57, 60], [55, 59, 62, 65], [57, 60, 64, 67], [48, 52, 55, 59]], scale: [62, 64, 65, 67, 69, 71, 72, 74], bassOct: -24 },
  /** Permission Peak: airy A minor, slow, high bells. */
  w3: { bpm: 70, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 64]], scale: [69, 72, 74, 76, 79, 81, 84, 86], bassOct: -24 },
  /** Seeker's Woods: E minor, hushed and curious. */
  w4: { bpm: 66, chords: [[52, 55, 59, 62], [48, 52, 55, 59], [57, 60, 64, 67], [47, 50, 54, 57]], scale: [64, 66, 67, 71, 72, 74, 76, 79], bassOct: -24 },
  /** Service Harbor: breezy G major. */
  w5: { bpm: 90, chords: [[55, 59, 62, 66], [52, 55, 59, 62], [48, 52, 55, 59], [50, 54, 57, 62]], scale: [67, 69, 71, 74, 76, 79, 81, 83], bassOct: -24 },
};

export class Audio {
  private ctx: AudioContext | null = null;
  private music!: GainNode;
  private sfx!: GainNode;
  private padFilter!: BiquadFilterNode;
  private reverb!: ConvolverNode;
  private delay!: DelayNode;
  private noise!: AudioBuffer;
  private nextBeat = 0;
  private beat = 0;
  private theme: WorldTheme = THEMES.w1;
  private intensity = 0;
  private musicVol = 0.6;
  private soundVol = 0.8;
  private seed = 7;

  /** Call from a user gesture. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const AC = window.AudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const master = ctx.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 3; master.connect(ctx.destination);
    this.music = ctx.createGain(); this.music.connect(master);
    this.sfx = ctx.createGain(); this.sfx.connect(master);
    this.reverb = ctx.createConvolver(); this.reverb.buffer = this.impulse(2.6);
    const wet = ctx.createGain(); wet.gain.value = 0.32; this.reverb.connect(wet).connect(this.music);
    this.delay = ctx.createDelay(1); this.delay.delayTime.value = (60 / this.theme.bpm) * 0.75;
    const fb = ctx.createGain(); fb.gain.value = 0.32; const dl = ctx.createGain(); dl.gain.value = 0.22;
    this.delay.connect(fb).connect(this.delay); this.delay.connect(dl).connect(this.music);
    this.padFilter = ctx.createBiquadFilter(); this.padFilter.type = 'lowpass'; this.padFilter.frequency.value = 2200; this.padFilter.connect(this.music); this.padFilter.connect(this.reverb);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.setVolumes(this.musicVol, this.soundVol);
    this.nextBeat = ctx.currentTime + 0.1;
    window.setInterval(() => this.schedule(), 60);
  }

  /** Switch to another world's music (takes effect from the next beat). */
  setWorld(id: string) {
    const th = THEMES[id];
    if (!th || th === this.theme) return;
    this.theme = th;
    if (this.ctx) this.delay.delayTime.setTargetAtTime((60 / th.bpm) * 0.75, this.ctx.currentTime, 0.3);
  }

  get running() { return !!this.ctx && this.ctx.state === 'running'; }

  setVolumes(music: number, sound: number) {
    this.musicVol = music; this.soundVol = sound;
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(music * 0.55, this.ctx.currentTime, 0.2);
    this.sfx.gain.setTargetAtTime(sound * 0.7, this.ctx.currentTime, 0.05);
  }

  /** 0 = walking, 1 = combat (busier hats, darker pad). */
  setIntensity(x: number) {
    this.intensity = x;
    if (this.ctx) this.padFilter.frequency.setTargetAtTime(x > 0 ? 1100 : 2200, this.ctx.currentTime, 0.4);
  }

  suspend(on: boolean) { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }

  private impulse(sec: number) {
    const ctx = this.ctx!; const n = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    return b;
  }
  private rand() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  private schedule() {
    const ctx = this.ctx!; if (ctx.state !== 'running') return;
    const spb = 60 / this.theme.bpm / 2; // eighth notes
    while (this.nextBeat < ctx.currentTime + 0.25) {
      this.playStep(this.beat, this.nextBeat, spb);
      this.nextBeat += spb; this.beat++;
    }
  }

  private playStep(step: number, t: number, spb: number) {
    const th = this.theme;
    const bar = Math.floor(step / 8), inBar = step % 8;
    const chord = th.chords[Math.floor(bar / 2) % th.chords.length];
    if (inBar === 0 && bar % 2 === 0) for (const n of chord) this.epiano(mtof(n), t, spb * 15, 0.06);
    if (inBar === 4 && bar % 2 === 1) for (const n of chord.slice(1)) this.epiano(mtof(n + 12), t, spb * 6, 0.03);
    if (inBar === 0 || inBar === 5) this.bass(mtof(chord[0] + th.bassOct + 12), t, spb * 3);
    if (inBar === 0 || inBar === 4) this.kick(t, 0.32);
    if (inBar === 2 || inBar === 6) this.brush(t, 0.1);
    this.shaker(t, inBar % 2 ? 0.025 : 0.04);
    if (this.intensity > 0) { this.shaker(t + spb / 2, 0.03); }
    if (this.rand() < (inBar % 2 ? 0.25 : 0.45) && bar % 4 !== 3) {
      const n = th.scale[Math.floor(this.rand() * th.scale.length)];
      this.pluck(mtof(n), t, 0.05);
    }
  }

  // ---------------------------------------------------------------- voices
  private env(g: GainNode, t: number, a: number, peak: number, dur: number) {
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
  }
  private epiano(f: number, t: number, dur: number, v: number) {
    const ctx = this.ctx!;
    for (const [type, mul, vol] of [['sine', 1, 1], ['triangle', 2, 0.25]] as [OscillatorType, number, number][]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * mul; o.detune.value = (Math.random() - 0.5) * 6;
      const g = ctx.createGain(); this.env(g, t, 0.03, v * vol, dur);
      o.connect(g).connect(this.padFilter); o.start(t); o.stop(t + dur + 0.1);
    }
  }
  private bass(f: number, t: number, dur: number) {
    const ctx = this.ctx!; const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const g = ctx.createGain(); this.env(g, t, 0.02, 0.16, dur); o.connect(g).connect(this.music); o.start(t); o.stop(t + dur + 0.1);
  }
  private pluck(f: number, t: number, v: number) {
    const ctx = this.ctx!; const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(600, t + 0.4);
    const g = ctx.createGain(); this.env(g, t, 0.005, v, 0.55);
    o.connect(lp).connect(g); g.connect(this.music); g.connect(this.delay); g.connect(this.reverb); o.start(t); o.stop(t + 0.7);
  }
  private kick(t: number, v: number) {
    const ctx = this.ctx!; const o = ctx.createOscillator(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const g = ctx.createGain(); this.env(g, t, 0.003, v, 0.28); o.connect(g).connect(this.music); o.start(t); o.stop(t + 0.35);
  }
  private noiseHit(t: number, v: number, dur: number, type: BiquadFilterType, f: number, dest: AudioNode) {
    const ctx = this.ctx!; const s = ctx.createBufferSource(); s.buffer = this.noise;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
    const g = ctx.createGain(); this.env(g, t, 0.004, v, dur);
    s.connect(fl).connect(g).connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  private brush(t: number, v: number) { this.noiseHit(t, v, 0.18, 'bandpass', 2400, this.music); this.noiseHit(t, v * 0.5, 0.25, 'bandpass', 2400, this.reverb); }
  private shaker(t: number, v: number) { this.noiseHit(t, v, 0.04, 'highpass', 7000, this.music); }

  private tone(f: number, t: number, dur: number, v: number, type: OscillatorType = 'sine', slide?: number) {
    const ctx = this.ctx!; const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = ctx.createGain(); this.env(g, t, 0.005, v, dur); o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
    return g;
  }

  /** Sound effects. */
  play(name: 'key' | 'hit' | 'finish' | 'miss' | 'death' | 'pickup' | 'tick' | 'level' | 'shield' | 'spawn' | 'coffee' | 'tab') {
    const ctx = this.ctx; if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.005;
    switch (name) {
      case 'key': this.noiseHit(t, 0.05, 0.025, 'highpass', 3500, this.sfx); break;
      case 'hit': this.tone(880, t, 0.12, 0.12, 'triangle', 1760); this.tone(1320, t + 0.04, 0.15, 0.06, 'sine'); break;
      case 'finish': [72, 76, 79, 84, 88].forEach((n, i) => this.tone(mtof(n), t + i * 0.06, 0.5, 0.1, 'triangle')); break;
      case 'miss': this.tone(220, t, 0.3, 0.18, 'square', 110); break;
      case 'death': [67, 63, 60, 55].forEach((n, i) => this.tone(mtof(n), t + i * 0.16, 0.4, 0.13, 'triangle')); break;
      case 'pickup': this.tone(mtof(84), t, 0.12, 0.1, 'sine'); this.tone(mtof(91), t + 0.08, 0.25, 0.1, 'sine'); break;
      case 'coffee': this.tone(mtof(77), t, 0.1, 0.1); this.tone(mtof(81), t + 0.07, 0.1, 0.1); this.tone(mtof(84), t + 0.14, 0.25, 0.1); break;
      case 'tab': this.tone(mtof(79), t, 0.08, 0.1, 'square'); this.tone(mtof(86), t + 0.05, 0.12, 0.07, 'square'); break;
      case 'tick': this.tone(1500, t, 0.04, 0.08, 'square'); break;
      case 'level': [65, 69, 72, 77, 81].forEach((n, i) => this.tone(mtof(n), t + i * 0.11, 0.6, 0.1, 'triangle')); break;
      case 'shield': this.tone(660, t, 0.5, 0.12, 'sawtooth', 330); this.noiseHit(t, 0.1, 0.3, 'bandpass', 5000, this.sfx); break;
      case 'spawn': this.tone(330, t, 0.25, 0.08, 'sine', 660); break;
    }
  }
}

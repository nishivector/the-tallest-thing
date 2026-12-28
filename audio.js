// Rain, thunder and a low string band, made by hand with WebAudio. Nothing here is needed for the game to run.
const mtof = m => 440 * 2 ** ((m - 69) / 12), ROOTS = [38, 38, 41, 36, 38, 43, 34, 36], RIFF = [0, 7, 12, 7, 15, 7, 12, 10], SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
export class Audio {
  constructor() { this.ac = null; this.muted = false; this.n = 0; this.next = 0; }
  start() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); return; }
    try {
      const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); this.out = ac.createGain(); this.out.gain.value = this.muted ? 0 : 0.85; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.2; lim.connect(this.out); this.out.connect(ac.destination);
      this.noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const a = this.noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      const ir = ac.createBuffer(2, ac.sampleRate * 2.4, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.6; }
      const rev = ac.createConvolver(), lp = ac.createBiquadFilter(), wet = ac.createGain(); rev.buffer = ir; lp.frequency.value = 1500; wet.gain.value = 0.45; this.valley = ac.createGain(); this.valley.connect(rev); rev.connect(lp); lp.connect(wet); wet.connect(lim);
      this.fx = ac.createGain(); this.fx.connect(lim); this.music = ac.createGain(); this.music.gain.value = 0.7; this.music.connect(lim); this.music.connect(this.valley);
      const loop = (f, q, type) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(this.fx); s.start(0, Math.random() * 2); return { f: b.frequency, g: g.gain }; };
      this.rain = loop(5200, 0.4, 'bandpass'); this.wind = loop(420, 1.6, 'bandpass'); this.growl = loop(90, 1.2, 'lowpass'); this.fizz = loop(6800, 6, 'bandpass');
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; const f = ac.createBiquadFilter(); f.frequency.value = 500; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(this.fx); o.start(); this.hum = { o: o.frequency, g: g.gain, f: f.frequency }; this.next = ac.currentTime + 0.1; ac.resume().catch(() => {});
    } catch { this.ac = null; }
  }
  mute(m) { this.muted = m; if (this.ac) this.out.gain.setTargetAtTime(m ? 0 : 0.85, this.ac.currentTime, 0.02); }
  pause(p) { if (this.ac) (p ? this.ac.suspend() : this.ac.resume()).catch(() => {}); }
  tone({ t = this.ac.currentTime, f = 220, to = f, type = 'sine', a = 0.003, d = 0.2, g = 0.2, bus = this.fx, far = 0, lp = 0 }) { const o = this.ac.createOscillator(), v = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + a + d); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0004, t + a + d); if (lp) { const b = this.ac.createBiquadFilter(); b.frequency.value = lp; o.connect(b); b.connect(v); } else o.connect(v); v.connect(bus); if (far) v.connect(this.valley); o.start(t); o.stop(t + a + d + 0.03); }
  hiss({ t = this.ac.currentTime, f = 1200, to = f, q = 1, a = 0.002, d = 0.2, g = 0.3, type = 'bandpass', bus = this.fx, far = 0 }) { const s = this.ac.createBufferSource(), b = this.ac.createBiquadFilter(), v = this.ac.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + a + d); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0004, t + a + d); s.connect(b); b.connect(v); v.connect(bus); if (far) v.connect(this.valley); s.start(t, Math.random() * 2); s.stop(t + a + d + 0.03); }
  thunder(level) {   // the crack, the tear, and the long roll away down the valley
    const t = this.ac.currentTime, k = 0.6 + level * 0.25; this.hiss({ t, f: 5200, to: 900, q: 0.4, d: 0.09, g: 0.9 * k, far: 1 }); for (let i = 0; i < 3 + level * 2; i++) this.hiss({ t: t + 0.03 + i * 0.035 + Math.random() * 0.02, f: 2600 - i * 200, q: 0.8, d: 0.06, g: 0.4 * k, far: 1 });
    this.tone({ t, f: 140, to: 32, d: 0.55 + level * 0.2, g: 0.8 * k }); for (let i = 0; i < 4 + level * 2; i++) this.hiss({ t: t + 0.1 + i * (0.16 + Math.random() * 0.12), type: 'lowpass', f: 420 - i * 30, to: 60, d: 0.7 + level * 0.2, g: 0.55 * k / (1 + i * 0.35), a: 0.03, far: 1 });
  }
  tick(s) {
    const ac = this.ac; if (!ac || ac.state !== 'running') return; const now = ac.currentTime, set = (p, v, k = 0.08) => p.setTargetAtTime(v, now, k), c = s.charge, dawn = s.state === 'win';
    set(this.rain.g, dawn ? 0.004 : 0.045, 0.6); set(this.wind.g, dawn ? 0.015 : 0.05 + 0.03 * Math.sin(now * 0.7), 0.4); set(this.wind.f, 380 + 160 * Math.sin(now * 0.43), 0.4); set(this.growl.g, dawn ? 0 : c * 0.55); set(this.growl.f, 70 + c * 120); set(this.fizz.g, dawn ? 0 : c > 0.5 ? (c - 0.5) * 0.12 : 0, 0.03); set(this.hum.g, dawn ? 0 : c * 0.05); set(this.hum.o, 55 + c * 55); set(this.hum.f, 200 + c * 900);
    if (this.next < now - 0.4) this.next = now + 0.05; const eighth = 60 / (dawn ? 96 : 100 + s.squall * 7) / 2; while (this.next < now + 0.14) { this.note(this.n++, this.next, eighth, s); this.next += eighth; }
  }
  cello(m, t, d, g) { for (const x of [0.996, 1.005]) this.tone({ t, f: mtof(m) * x, type: 'sawtooth', a: 0.05, d, g: g * 0.6, lp: 620, bus: this.music }); }
  pluck(m, t, g) { this.tone({ t, f: mtof(m), type: 'triangle', d: 0.24, g, bus: this.music }); this.tone({ t, f: mtof(m) * 2.01, d: 0.09, g: g * 0.4, bus: this.music }); }
  note(n, t, e, s) {
    const k = n % 8, bar = Math.floor(n / 8), q = s.squall;
    if (s.state === 'win') { const r = [50, 55, 57, 50, 47, 55, 57, 62][bar % 8], M = [0, 4, 7, 12, 16, 12, 7, 4]; this.pluck(r + 12 + M[k], t, 0.14); if (k === 0) { this.cello(r, t, e * 7, 0.09); this.cello(r + 7, t, e * 7, 0.06); this.cello(r + 16, t, e * 7, 0.05); } if (k === 6 && bar % 2) this.pluck(r + 28, t, 0.08); return; }
    if (s.state === 'lose') { if (k === 0) this.cello(26 + (bar % 2 ? -2 : 0) + 12, t, e * 7, 0.08); return; }
    const r = ROOTS[bar % 8]; if (k === 0) this.cello(r, t, e * 6.5, 0.12); if (s.state === 'title') { if (k % 4 === 2) this.pluck(r + 24 + RIFF[(n * 3) % 8], t, 0.06); return; }
    this.pluck(r + 12 + RIFF[k], t, k % 4 === 0 ? 0.13 : 0.08); if (k === 0 || (q > 0 && k === 5) || (q > 2 && k === 3)) { this.tone({ t, f: 92, to: 58, d: 0.28, g: 0.4, bus: this.music }); }
    if (q > 0 && k % 2) this.hiss({ t, f: 7000, q: 2, d: 0.03, g: 0.05, bus: this.music }); if (q > 1 && k === 4) this.cello(r + 19, t, e * 3.4, 0.07); if (q > 2 && bar % 2) this.pluck(r + 24 + RIFF[(k + 3) % 8], t, 0.05); if (q === 4) this.cello(r - 12 + (k % 2 ? 1 : 0), t, e * 0.8, 0.09);
  }
  on(type, e = {}) {
    if (!this.ac) return; const t = this.ac.currentTime;
    if (type === 'rumble') { this.hiss({ type: 'lowpass', f: 160 + e.level * 60, to: 50, a: 0.04, d: 0.5, g: 0.35 + e.level * 0.15, far: 1 }); if (e.level) this.tone({ f: mtof(50 + e.level * 7), type: 'triangle', d: 0.3, g: 0.12, far: 1 }); }
    if (type === 'loose') for (let i = 0; i < 5; i++) this.hiss({ t: t + i * 0.05, f: 2000 + i * 900, q: 4, d: 0.025, g: 0.1 });
    if (['hit', 'own', 'tree', 'ground', 'drink', 'kitehit', 'ironhit', 'shrug', 'arm'].includes(type)) this.thunder(e.level || 0);
    if (type === 'hit') { const b = 62 + SCALE[Math.min(6, e.streak - 1)]; for (let i = 0; i <= e.n; i++) this.tone({ t: t + 0.05 + i * 0.07, f: mtof(b + [0, 7, 12, 15, 19][Math.min(4, i)]), type: 'triangle', d: 0.5, g: 0.16, far: 1 }); for (let i = 0; i < 6; i++) this.tone({ t: t + 0.35 + Math.random() * 0.4, f: 500 + Math.random() * 1400, type: 'square', d: 0.05, g: 0.05, far: 1 }); }
    if (type === 'own' || type === 'dark' || type === 'arm') { this.tone({ t: t + 0.08, f: 233, to: 110, type: 'sawtooth', d: 0.7, g: 0.12, lp: 900, far: 1 }); this.tone({ t: t + 0.08, f: 247, to: 117, type: 'sawtooth', d: 0.7, g: 0.1, lp: 900 }); this.hiss({ t: t + 0.15, f: 900, to: 200, d: 0.5, g: 0.3 }); }
    if (type === 'kitehit') this.tone({ f: 1400, to: 200, type: 'triangle', d: 0.8, g: 0.2, far: 1 });
    if (type === 'drink' || type === 'shrug') for (const f of [196, 311, 523]) this.tone({ f, type: 'square', d: 0.9, g: 0.06, lp: 1800, far: 1 });
    if (type === 'grab') for (let i = 0; i < 4; i++) this.tone({ t: t + i * 0.12, f: 180 - i * 15, to: 120, type: 'sawtooth', d: 0.1, g: 0.09, lp: 1200 });
    if (type === 'arrive') this.tone({ f: e.kind === 'rod' ? 98 : 147, type: 'square', d: 0.35, g: 0.05, lp: 700, far: 1 }); if (type === 'step') this.tone({ f: 130, to: 60, d: 0.07, g: 0.1 * e.g }); if (type === 'stomp') { this.tone({ f: 80, to: 30, d: 0.4, g: 0.5, far: 1 }); }
    if (type === 'boing') this.tone({ f: 190, to: 420, type: 'triangle', d: 0.16, g: 0.06 }); if (type === 'kitesafe') [74, 78, 81].forEach((m, i) => this.tone({ t: t + i * 0.09, f: mtof(m), type: 'triangle', d: 0.35, g: 0.12, far: 1 }));
    if (type === 'relit') [62, 69, 74].forEach((m, i) => this.tone({ t: t + i * 0.1, f: mtof(m), d: 0.6, g: 0.12, far: 1 }));
    if (type === 'ironhit') for (const f of [73, 110, 147]) this.tone({ t: t + 0.05, f, to: f * 0.7, type: 'sawtooth', d: 1.6, g: 0.14, lp: 900, far: 1 }); if (type === 'ironfall') for (let i = 0; i < 9; i++) { this.tone({ t: t + 0.6 + i * 0.27, f: 100, to: 28, d: 0.5, g: 0.6, far: 1 }); this.hiss({ t: t + 0.6 + i * 0.27, f: 700, to: 150, d: 0.4, g: 0.4, far: 1 }); }
    if (type === 'sprout') this.tone({ f: mtof(74 + SCALE[Math.floor(Math.random() * 6)]), d: 0.3, g: 0.05, far: 1 });
  }
}

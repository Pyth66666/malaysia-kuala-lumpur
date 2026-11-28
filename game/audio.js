// Procedural WebAudio. No samples, no copyrighted music. Starts on the first user gesture.
export class GameAudio {
  constructor(){ this.ctx = null; this.master = null; this.volume = 0.7; this.eng = null; this.amb = null; }
  start(){
    if (this.ctx){ if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(this.ctx.destination);
  }
  setVolume(v){ this.volume = v; if (this.master) this.master.gain.value = v; }
  _env(node, t, a, d, peak){ node.gain.cancelScheduledValues(t); node.gain.setValueAtTime(0.0001, t); node.gain.exponentialRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  tone(freq, dur = 0.12, type = 'sine', peak = 0.25, slide = 0){
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    this._env(g, t, 0.005, dur, peak); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur = 0.2, hp = 800, peak = 0.2){
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, n = c.sampleRate * dur | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'highpass'; f.frequency.value = hp;
    this._env(g, t, 0.005, dur, peak); s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
  }
  click(){ this.tone(900, 0.05, 'square', 0.08); }
  open(){ this.tone(520, 0.08, 'triangle', 0.15); setTimeout(() => this.tone(780, 0.1, 'triangle', 0.15), 70); }
  close(){ this.tone(780, 0.08, 'triangle', 0.12); setTimeout(() => this.tone(520, 0.1, 'triangle', 0.12), 70); }
  coin(){ this.tone(1318, 0.09, 'square', 0.12); setTimeout(() => this.tone(1760, 0.18, 'square', 0.12), 80); }
  good(){ [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'triangle', 0.2), i * 90)); }
  bad(){ this.tone(220, 0.25, 'sawtooth', 0.15, -80); }
  fanfare(stars){ const n = [523, 659, 784, 1047]; for (let i = 0; i < 2 + stars; i++) setTimeout(() => this.tone(n[Math.min(i, 3)], 0.2, 'triangle', 0.22), i * 130); }
  thud(){ this.noise(0.18, 60, 0.4); this.tone(70, 0.2, 'sine', 0.4, -30); }
  horn(){ this.tone(392, 0.35, 'sawtooth', 0.12); this.tone(494, 0.35, 'sawtooth', 0.1); }
  // continuous engine: sawtooth + low-pass, pitch from rpm; squeal noise gain from skid
  engineOn(){
    if (!this.ctx || this.eng) return; const c = this.ctx;
    const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master); o1.start(); o2.start();
    const sq = c.createOscillator(), sg = c.createGain(), sf = c.createBiquadFilter(); sq.type = 'sawtooth'; sq.frequency.value = 1200; sf.type = 'bandpass'; sf.frequency.value = 1800; sg.gain.value = 0;
    sq.connect(sf); sf.connect(sg); sg.connect(this.master); sq.start();
    this.eng = { o1, o2, f, g, sq, sg };
  }
  engine(rpm, load, skid){
    if (!this.eng) return; const t = this.ctx.currentTime, e = this.eng, hz = rpm / 60 * 2;      // 4-cyl: 2 firings/rev
    e.o1.frequency.setTargetAtTime(hz, t, 0.04); e.o2.frequency.setTargetAtTime(hz * 0.5, t, 0.04);
    e.f.frequency.setTargetAtTime(350 + rpm * 0.45 + load * 500, t, 0.05); e.g.gain.setTargetAtTime(0.05 + load * 0.07, t, 0.05);
    e.sg.gain.setTargetAtTime(Math.min(0.05, skid * 0.06), t, 0.05); e.sq.frequency.setTargetAtTime(1100 + skid * 500, t, 0.1);
  }
  engineOff(){ if (!this.eng) return; const e = this.eng; e.g.gain.value = 0; e.sg.gain.value = 0; try { e.o1.stop(); e.o2.stop(); e.sq.stop(); } catch {} this.eng = null; }
  // soft city ambience: filtered noise bed (traffic hum), louder by day
  ambienceOn(){
    if (!this.ctx || this.amb) return; const c = this.ctx, n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < n; i++){ l = 0.98 * l + 0.02 * (Math.random() * 2 - 1); d[i] = l * 8; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0.05;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(); this.amb = { s, g };
  }
  ambienceLevel(v){ if (this.amb) this.amb.g.gain.setTargetAtTime(v, this.ctx.currentTime, 0.3); }
}

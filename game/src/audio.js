// audio.js — every sound is synthesized with WebAudio: engine hum that
// follows speed, drift skid noise, pickup chime, boost whoosh, spin wobble,
// countdown beeps and a little podium fanfare. No audio files, no network.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.engine = null;
    this.skid = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch tracks speed.
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900;
    this.osc1 = this.ctx.createOscillator(); this.osc1.type = 'sawtooth';
    this.osc2 = this.ctx.createOscillator(); this.osc2.type = 'square';
    this.osc1.connect(filter); this.osc2.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.osc1.start(); this.osc2.start();
    // Skid: looped filtered noise, gain follows drift.
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 1.4;
    this.skidGain = this.ctx.createGain(); this.skidGain.gain.value = 0;
    src.connect(bp); bp.connect(this.skidGain); this.skidGain.connect(this.master);
    src.start();
  }

  update(speed01, drifting, boosting) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const base = 55 + speed01 * 165 + (boosting ? 40 : 0);
    this.osc1.frequency.setTargetAtTime(base, t, 0.05);
    this.osc2.frequency.setTargetAtTime(base * 1.5 + 3, t, 0.05);
    this.engineGain.gain.setTargetAtTime(0.028 + speed01 * 0.05, t, 0.08);
    this.skidGain.gain.setTargetAtTime(drifting ? 0.09 : 0, t, 0.06);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, freq, vol = 0.14, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(freq, t0);
    bp.frequency.exponentialRampToValueAtTime(freq * 2.6, t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(gain); gain.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  pickup() { this.tone(880, 0.12, 'triangle', 0.18); this.tone(1318, 0.18, 'triangle', 0.16, null, 0.07); }
  boost() { this.noise(0.55, 500, 0.2); this.tone(220, 0.5, 'sawtooth', 0.05, 660); }
  shield() { this.tone(520, 0.35, 'sine', 0.14, 1040); }
  banana() { this.tone(700, 0.16, 'square', 0.07, 320); }
  spin() { this.tone(600, 0.7, 'triangle', 0.16, 130); this.noise(0.5, 900, 0.1); }
  cone() { this.noise(0.16, 700, 0.16); this.tone(180, 0.14, 'square', 0.1, 90); }
  block() { this.tone(1040, 0.2, 'sine', 0.15, 1560); }
  beep(final) { this.tone(final ? 1046 : 587, final ? 0.55 : 0.22, 'square', 0.13); }
  lap() { this.tone(784, 0.14, 'triangle', 0.16); this.tone(1046, 0.22, 'triangle', 0.16, null, 0.11); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      this.tone(f, 0.34, 'triangle', 0.17, null, i * 0.16));
  }
}

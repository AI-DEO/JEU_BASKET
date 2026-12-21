// Sons fabriqués dans le navigateur (Web Audio) : aucun fichier audio, aucun droit à gérer.
// Le son ne démarre qu'après un premier toucher, comme l'exigent les téléphones.

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = loadSetting('sound', true);
    this.noiseBuf = null;
    this.ambience = null;
  }

  /** À appeler sur un geste de l'utilisateur. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.7 : 0;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setEnabled(on) {
    this.enabled = on;
    saveSetting('sound', on);
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.7 : 0, this.ctx.currentTime, 0.02);
  }

  get ready() {
    return this.ctx && this.ctx.state === 'running' && this.enabled;
  }

  // ───────── briques ─────────

  tone({ freq, to = freq, type = 'sine', dur = 0.1, vol = 0.3, attack = 0.002, delay = 0 }) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  noise({ dur = 0.2, vol = 0.3, type = 'bandpass', freq = 1000, q = 1, attack = 0.005, delay = 0, to = freq }) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }

  // ───────── sons du jeu ─────────

  dribble(vol = 1) {
    if (!this.ready) return;
    this.tone({ freq: 140, to: 60, dur: 0.09, vol: 0.45 * vol });
    this.noise({ dur: 0.04, vol: 0.12 * vol, freq: 900, q: 0.8 });
  }

  swish() {
    if (!this.ready) return;
    this.noise({ dur: 0.35, vol: 0.35, type: 'highpass', freq: 2500, to: 5000, attack: 0.03 });
    this.noise({ dur: 0.2, vol: 0.15, freq: 6000, q: 2, delay: 0.05 });
  }

  rim() {
    if (!this.ready) return;
    this.tone({ freq: 620, dur: 0.35, vol: 0.18, type: 'square' });
    this.tone({ freq: 935, dur: 0.25, vol: 0.12, type: 'triangle' });
    this.noise({ dur: 0.06, vol: 0.2, freq: 3000, q: 3 });
  }

  board() {
    if (!this.ready) return;
    this.tone({ freq: 180, to: 120, dur: 0.15, vol: 0.35, type: 'triangle' });
    this.noise({ dur: 0.08, vol: 0.2, freq: 700 });
  }

  squeak() {
    if (!this.ready) return;
    this.tone({ freq: 2400, to: 3300, dur: 0.07, vol: 0.08, type: 'sawtooth' });
    this.tone({ freq: 2600, to: 3100, dur: 0.06, vol: 0.06, type: 'square', delay: 0.05 });
  }

  pass() {
    if (!this.ready) return;
    this.noise({ dur: 0.14, vol: 0.18, freq: 900, to: 2200, q: 1.5 });
  }

  catchBall() {
    if (!this.ready) return;
    this.tone({ freq: 200, to: 110, dur: 0.06, vol: 0.3 });
  }

  jump() {
    if (!this.ready) return;
    this.noise({ dur: 0.06, vol: 0.08, freq: 400 });
  }

  slap() {
    if (!this.ready) return;
    this.noise({ dur: 0.09, vol: 0.4, freq: 1800, q: 0.7 });
    this.tone({ freq: 300, to: 120, dur: 0.08, vol: 0.25 });
  }

  whistle() {
    if (!this.ready) return;
    this.tone({ freq: 2900, dur: 0.18, vol: 0.12, type: 'square' });
    this.tone({ freq: 2950, dur: 0.28, vol: 0.12, type: 'square', delay: 0.2 });
  }

  buzzer() {
    if (!this.ready) return;
    this.tone({ freq: 196, dur: 1.0, vol: 0.22, type: 'sawtooth', attack: 0.01 });
    this.tone({ freq: 233, dur: 1.0, vol: 0.18, type: 'sawtooth', attack: 0.01 });
  }

  /** La foule : un souffle de bruit qui monte et retombe, plus fort pour les grandes actions. */
  crowd(intensity = 0.5, kind = 'cheer') {
    if (!this.ready) return;
    const dur = 0.8 + intensity * 1.4;
    if (kind === 'ooh') {
      this.noise({ dur, vol: 0.18 * intensity + 0.05, freq: 500, to: 300, q: 1.2, attack: 0.15 });
      this.tone({ freq: 330, to: 250, dur, vol: 0.03 * intensity, type: 'triangle', attack: 0.15 });
      return;
    }
    this.noise({ dur, vol: 0.22 * intensity + 0.06, freq: 1100, to: 800, q: 0.7, attack: 0.08 });
    this.noise({ dur: dur * 0.8, vol: 0.12 * intensity, freq: 2400, q: 1.5, attack: 0.1, delay: 0.05 });
    // quelques sifflets
    for (let i = 0; i < Math.round(intensity * 3); i++) {
      this.tone({ freq: 1800 + Math.random() * 900, to: 2600 + Math.random() * 600, dur: 0.25, vol: 0.04, delay: 0.1 + Math.random() * 0.5 });
    }
  }

  gull() {
    if (!this.ready) return;
    this.tone({ freq: 1500, to: 900, dur: 0.18, vol: 0.06, type: 'sawtooth' });
    this.tone({ freq: 1400, to: 950, dur: 0.16, vol: 0.05, type: 'sawtooth', delay: 0.22 });
  }

  /** Clapotis de l'eau en fond, très discret. */
  startAmbience() {
    if (!this.ctx || this.ambience) return;
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    const g = c.createGain();
    g.gain.value = 0.035;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.15;
    const lg = c.createGain();
    lg.gain.value = 0.02;
    lfo.connect(lg).connect(g.gain);
    s.connect(f).connect(g).connect(this.master);
    s.start();
    lfo.start();
    this.ambience = { s, lfo };
  }
}

export function loadSetting(key, fallback) {
  try {
    const v = localStorage.getItem(`bdb.${key}`);
    return v === null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}

export function saveSetting(key, value) {
  try {
    localStorage.setItem(`bdb.${key}`, JSON.stringify(value));
  } catch {
    // stockage indisponible : on garde le réglage pour la session
  }
}

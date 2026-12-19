// Fully synthesized sound effects and music (Web Audio, no asset files).

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

const TRACKS = {
  // [midi note | null, length in steps]
  lobby: {
    bpm: 112,
    bass: [36, null, 43, null, 36, null, 43, 41, 34, null, 41, null, 34, null, 41, 43],
    lead: [60, 63, null, 60, 58, null, 55, null, 58, 60, null, 63, 65, null, 63, null],
    wave: 'square',
  },
  arena: {
    bpm: 150,
    bass: [33, 33, 45, 33, 36, 36, 48, 36, 31, 31, 43, 31, 32, 32, 44, 34],
    lead: [69, null, 72, 69, 76, null, 74, 72, 67, null, 71, 67, 68, 71, 74, 76],
    wave: 'sawtooth',
  },
  // biome tracks
  kloake: {
    bpm: 140,
    bass: [33, null, 33, 45, 31, null, 31, 43, 29, null, 29, 41, 31, 32, 33, null],
    lead: [69, 72, null, 69, 67, null, 64, null, 65, 67, null, 69, 72, null, 71, 69],
    wave: 'square',
  },
  lava: {
    bpm: 156,
    bass: [28, 28, 40, 28, 31, 31, 43, 31, 26, 26, 38, 26, 27, 27, 39, 30],
    lead: [64, null, 67, 70, 69, null, 67, 64, 62, null, 65, 62, 63, 67, 70, 72],
    wave: 'sawtooth',
  },
  gift: {
    bpm: 128,
    bass: [35, null, 35, 38, null, 35, 41, null, 34, null, 34, 37, null, 34, 40, null],
    lead: [71, 70, null, 71, 74, null, 73, null, 70, 69, null, 70, 73, null, 74, 77],
    wave: 'triangle',
  },
  daemon: {
    bpm: 172,
    bass: [26, 26, 38, 26, 27, 27, 39, 27, 26, 26, 38, 26, 25, 25, 37, 29],
    lead: [62, 63, null, 62, 69, null, 68, null, 62, 63, null, 65, 68, 69, 71, 74],
    wave: 'sawtooth',
  },
  galaxie: {
    bpm: 120,
    bass: [36, null, null, 43, null, null, 40, null, 33, null, null, 40, null, null, 38, null],
    lead: [72, 76, 79, null, 83, null, 79, 76, 74, 77, 81, null, 84, null, 81, 77],
    wave: 'triangle',
  },
  boss: {
    bpm: 168,
    bass: [29, 29, 41, 29, 30, 30, 42, 30, 29, 29, 41, 29, 28, 28, 40, 31],
    lead: [65, 66, null, 65, 72, null, 71, null, 65, 66, null, 68, 71, 72, 74, 77],
    wave: 'sawtooth',
  },
};

export class AudioSystem {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.track = null;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
    this.lastPlay = {};
  }

  // must be called from a user gesture
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.sfx = this.ctx.createGain();
    this.sfx.connect(this.master);
    this.musicGain = this.ctx.createGain();
    this.musicGain.connect(this.master);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // sewer echo: a generated impulse (decaying noise with early slap-back) feeds a shared reverb send
    const rl = Math.floor(this.ctx.sampleRate * 2.4);
    const ir = this.ctx.createBuffer(2, rl, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const x = ir.getChannelData(ch);
      for (let i = 0; i < rl; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3.2) * (i % 4410 < 60 ? 2.2 : 1);
    }
    this.verb = this.ctx.createConvolver();
    this.verb.buffer = ir;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.32;
    this.verb.connect(wet);
    wet.connect(this.master);
    const sendS = this.ctx.createGain(); sendS.gain.value = 0.55; this.sfx.connect(sendS); sendS.connect(this.verb);
    const sendM = this.ctx.createGain(); sendM.gain.value = 0.4; this.musicGain.connect(sendM); sendM.connect(this.verb);
    this.applyVolume();
    if (this.pendingTrack) this.music(this.pendingTrack);
  }

  applyVolume() {
    if (!this.ctx) return;
    this.sfx.gain.value = this.settings.volume;
    this.musicGain.gain.value = this.settings.music * 0.35;
  }

  // throttle identical sounds (e.g. many hits in one frame)
  canPlay(name, gap = 0.04) {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime;
    if (this.lastPlay[name] && now - this.lastPlay[name] < gap) return false;
    this.lastPlay[name] = now;
    return true;
  }

  osc(type, f0, f1, dur, vol = 0.3, when = 0, dest = this.sfx) {
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.02);
    return o;
  }

  noiseBurst(dur, freq, q = 1, vol = 0.3, type = 'lowpass', when = 0, freqEnd = null) {
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  // the signature sound
  fart(power = 1) {
    const dur = 0.25 + power * 0.45 + Math.random() * 0.2;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    const base = 70 + Math.random() * 50;
    o.frequency.setValueAtTime(base * 1.4, t);
    o.frequency.exponentialRampToValueAtTime(base * 0.6, t + dur);
    // wobble
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 18 + Math.random() * 20;
    const lfoG = this.ctx.createGain();
    lfoG.gain.value = base * 0.35;
    lfo.connect(lfoG);
    lfoG.connect(o.frequency);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500 + power * 300;
    f.Q.value = 6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5 * Math.min(1.3, 0.6 + power * 0.5), t + 0.03);
    g.gain.setValueAtTime(0.45, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
    this.noiseBurst(dur * 0.8, 300, 2, 0.12 * power);
  }

  play(name, opts = {}) {
    if (!this.ctx || !this.canPlay(name, opts.gap ?? 0.04)) return;
    const r = () => 0.9 + Math.random() * 0.2;
    switch (name) {
      case 'fart': this.fart(opts.power ?? 1); break;
      case 'swing': this.noiseBurst(0.15, 900 * r(), 2, 0.18, 'bandpass', 0, 2500); break;
      case 'hit': this.osc('square', 220 * r(), 60, 0.12, 0.2); this.osc('sine', 140, 40, 0.14, 0.45); this.noiseBurst(0.08, 1200, 1, 0.2); this.noiseBurst(0.1, 500, 3, 0.15, 'lowpass', 0, 150); break;
      case 'crit': this.osc('square', 520, 90, 0.2, 0.25); this.osc('sine', 160, 35, 0.25, 0.6); this.noiseBurst(0.15, 2000, 1, 0.25); this.osc('triangle', 1760, 1760, 0.12, 0.08, 0.03); break;
      case 'squish': this.noiseBurst(0.12, 400 * r(), 4, 0.15, 'lowpass', 0, 150); break;
      case 'step': this.noiseBurst(0.07, 250 * r(), 3, 0.06, 'lowpass', 0, 120); break;
      case 'hurt': this.osc('sawtooth', 180, 70, 0.25, 0.28); break;
      case 'enemyDie': this.osc('square', 600 * r(), 80, 0.18, 0.16); this.noiseBurst(0.2, 800, 1, 0.15); this.noiseBurst(0.25, 500 * r(), 5, 0.22, 'lowpass', 0.04, 120); this.osc('sine', 300, 900, 0.1, 0.1, 0.12); break;
      case 'pickup': this.osc('sine', 660, 660, 0.07, 0.2); this.osc('sine', 990, 990, 0.1, 0.2, 0.06); break;
      case 'rarePickup':
        [0, 4, 7, 12, 16].forEach((n, i) => this.osc('triangle', NOTE(72 + n), NOTE(72 + n), 0.18, 0.22, i * 0.07));
        break;
      case 'coin': this.osc('square', 1320, 1320, 0.05, 0.12); this.osc('square', 1760, 1760, 0.1, 0.12, 0.05); break;
      case 'levelup': [0, 4, 7, 12].forEach((n, i) => this.osc('square', NOTE(64 + n), NOTE(64 + n), 0.2, 0.16, i * 0.09)); break;
      case 'special': this.osc('sawtooth', 120, 900, 0.5, 0.25); this.noiseBurst(0.6, 600, 1, 0.3, 'lowpass', 0, 3000); break;
      case 'explosion': this.noiseBurst(0.8, 1200, 0.5, 0.5, 'lowpass', 0, 60); this.osc('sine', 90, 30, 0.6, 0.5); break;
      case 'zap': for (let i = 0; i < 4; i++) this.osc('square', 1800 * r(), 200, 0.06, 0.12, i * 0.04); break;
      case 'freeze': this.osc('triangle', 2000, 500, 0.4, 0.15); this.noiseBurst(0.4, 5000, 1, 0.12, 'highpass'); break;
      case 'fire': this.noiseBurst(0.6, 700, 0.7, 0.3, 'lowpass', 0, 2500); break;
      case 'bossRoar': this.osc('sawtooth', 70, 40, 1.4, 0.4); this.osc('square', 55, 35, 1.4, 0.25); this.noiseBurst(1.2, 400, 1, 0.3); break;
      case 'bossSlam': this.osc('sine', 60, 25, 0.7, 0.6); this.noiseBurst(0.5, 300, 1, 0.4); break;
      case 'shoot': this.osc('square', 900, 300, 0.12, 0.12); break;
      case 'bubble': this.osc('sine', 300 * r(), 1200, 0.15, 0.15); break;
      case 'chomp': this.noiseBurst(0.09, 600, 2, 0.3, 'bandpass'); this.osc('square', 140, 90, 0.08, 0.15); break;
      case 'gurgle':
        for (let i = 0; i < 6; i++) this.osc('sine', 80 + Math.random() * 120, 40 + Math.random() * 60, 0.25, 0.25, i * 0.12);
        break;
      case 'plop': this.osc('sine', 400, 60, 0.3, 0.5); this.noiseBurst(0.5, 900, 1, 0.3, 'lowpass', 0.05, 200); for (let i = 0; i < 3; i++) this.osc('sine', 250 + i * 140, 900 + i * 200, 0.09, 0.12, 0.3 + i * 0.09); break;
      case 'flush': this.noiseBurst(1.6, 300, 0.7, 0.35, 'lowpass', 0, 2000); break;
      case 'evolve':
        this.osc('sawtooth', 110, 1760, 2.5, 0.18);
        [0, 4, 7, 11, 12, 16, 19, 24].forEach((n, i) => this.osc('triangle', NOTE(60 + n), NOTE(60 + n), 0.5, 0.15, 2.2 + i * 0.06));
        break;
      case 'evolveDone': [0, 4, 7, 12].forEach((n) => this.osc('square', NOTE(60 + n), NOTE(60 + n), 1.2, 0.12)); break;
      case 'click': this.osc('square', 800, 600, 0.04, 0.08); break;
      case 'deny': this.osc('square', 200, 150, 0.15, 0.15); this.osc('square', 150, 120, 0.15, 0.15, 0.12); break;
      case 'buy': this.play('coin'); this.osc('triangle', NOTE(76), NOTE(76), 0.2, 0.15, 0.1); break;
      case 'wave': [0, 7, 12].forEach((n, i) => this.osc('sawtooth', NOTE(57 + n), NOTE(57 + n), 0.25, 0.12, i * 0.12)); break;
      case 'secret': [0, 3, 7, 10, 14].forEach((n, i) => this.osc('triangle', NOTE(62 + n), NOTE(62 + n), 0.4, 0.15, i * 0.1)); break;
      case 'trap': this.osc('square', 300, 100, 0.1, 0.15); this.noiseBurst(0.1, 3000, 1, 0.1, 'highpass'); break;
      case 'geyser': this.noiseBurst(1.0, 500, 0.6, 0.3, 'lowpass', 0, 2500); break;
      case 'death': [12, 7, 3, 0, -5].forEach((n, i) => this.osc('square', NOTE(60 + n), NOTE(60 + n), 0.3, 0.15, i * 0.18)); this.fart(1.5); break;
      case 'rareBuy': [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.osc('triangle', NOTE(72 + n), NOTE(72 + n), 0.25, 0.18, i * 0.06)); this.play('coin'); break;
      case 'fusionStart': this.osc('sawtooth', 60, 480, 2.2, 0.2); this.osc('sine', 40, 240, 2.2, 0.3); this.noiseBurst(2.0, 300, 2, 0.15, 'bandpass', 0, 4000); break;
      case 'fusionSuccess': [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => this.osc('square', NOTE(60 + n), NOTE(60 + n), 0.22, 0.13, i * 0.08)); break;
      case 'fusionLegendary':
        [0, 4, 7, 12, 16, 19, 24, 28].forEach((n, i) => this.osc('square', NOTE(60 + n), NOTE(60 + n), 0.3, 0.12, i * 0.07));
        [0, 4, 7].forEach((n) => this.osc('sawtooth', NOTE(48 + n), NOTE(48 + n), 1.6, 0.1, 0.6));
        this.noiseBurst(1.2, 6000, 1, 0.08, 'highpass', 0.5);
        break;
      case 'discover': [0, 7, 12, 19].forEach((n, i) => this.osc('triangle', NOTE(67 + n), NOTE(67 + n), 0.35, 0.18, i * 0.11)); break;
      case 'newMutation': this.osc('sawtooth', 200, 1600, 0.6, 0.15); [0, 6, 12].forEach((n, i) => this.osc('square', NOTE(62 + n), NOTE(62 + n), 0.25, 0.12, 0.4 + i * 0.1)); break;
      case 'bossDefeated':
        [0, 4, 7, 12].forEach((n, i) => this.osc('square', NOTE(55 + n), NOTE(55 + n), 0.3, 0.16, i * 0.15));
        [12, 16, 19, 24].forEach((n) => this.osc('triangle', NOTE(55 + n), NOTE(55 + n), 1.4, 0.12, 0.65));
        break;
      case 'arenaEvent': [0, 12, 0, 12].forEach((n, i) => this.osc('square', NOTE(69 + n), NOTE(69 + n), 0.12, 0.14, i * 0.13)); break;
      case 'crystal': this.osc('sine', 1800, 2400, 0.25, 0.18); this.osc('triangle', 2700, 3600, 0.3, 0.12, 0.08); break;
      case 'drip': this.osc('sine', 1400 * r(), 500, 0.12, 0.06); break;
      case 'rumble': this.noiseBurst(1.8, 120, 0.8, 0.22, 'lowpass', 0, 50); this.osc('sine', 45, 30, 1.6, 0.18); break;
      case 'spark': this.noiseBurst(0.08, 5000, 2, 0.08, 'highpass'); this.osc('square', 2400 * r(), 900, 0.05, 0.05); break;
      case 'steam': this.noiseBurst(1.2, 2500, 0.6, 0.16, 'highpass', 0, 4000); break;
      case 'teleport': this.osc('sine', 300, 1800, 0.4, 0.2); this.noiseBurst(0.4, 3000, 2, 0.1, 'bandpass', 0, 800); break;
      default: break;
    }
  }

  music(name) {
    if (!this.ctx) { this.pendingTrack = name; return; }
    if (this.track === name) return;
    this.track = name;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    clearInterval(this.timer);
    if (!name || !TRACKS[name]) return;
    this.timer = setInterval(() => this.schedule(), 30);
  }

  schedule() {
    const tr = TRACKS[this.track];
    if (!tr || !this.ctx) return;
    const stepDur = 60 / tr.bpm / 2;
    // 8-bar song: the pattern is transposed per bar (a small chord progression), lead varies between bars
    const PROG = [0, 0, -4, -2, 0, 3, -4, -5];
    while (this.nextTime < this.ctx.currentTime + 0.15) {
      const i = this.step % 16;
      const bar = Math.floor(this.step / 16) % 8;
      const tp = PROG[bar];
      const when = this.nextTime - this.ctx.currentTime;
      const b = tr.bass[i];
      if (b) {
        this.osc('triangle', NOTE(b + tp), NOTE(b + tp), stepDur * 1.6, 0.5, when, this.musicGain);
        this.osc('square', NOTE(b + tp + 12), NOTE(b + tp + 12), stepDur * 0.5, 0.05, when, this.musicGain);
      }
      // pad: a soft minor triad at the start of each bar
      if (i === 0) for (const n of [0, 3, 7]) this.osc('sawtooth', NOTE(tr.bass[0] + 24 + tp + n), NOTE(tr.bass[0] + 24 + tp + n), stepDur * 14, 0.025, when, this.musicGain);
      const l = tr.lead[i];
      // lead: bars 1-2 plain, bar 3 an octave up, bars 4+ only every other note (breathing room)
      if (l && bar !== 1 && (bar < 4 || i % 2 === 0)) this.osc(tr.wave, NOTE(l + tp + (bar === 2 ? 12 : 0)), NOTE(l + tp + (bar === 2 ? 12 : 0)), stepDur * 0.9, 0.11, when, this.musicGain);
      if (i % 4 === 0) this.kick(when);
      if (i % 4 === 2) this.hat(when);
      if (i === 4 || i === 12) this.snare(when);
      if (bar === 7 && i >= 12) this.snare(when); // fill before the loop restarts
      this.step++;
      this.nextTime += stepDur;
    }
  }

  snare(when) {
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.15);
    this.osc('triangle', 190, 140, 0.08, 0.15, when, this.musicGain);
  }

  kick(when) {
    this.osc('sine', 120, 40, 0.15, 0.6, when, this.musicGain);
  }

  hat(when) {
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 6000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    src.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    src.start(t, Math.random() * 0.5);
    src.stop(t + 0.06);
  }
}

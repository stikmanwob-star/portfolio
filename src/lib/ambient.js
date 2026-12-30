// A tiny generative ambient engine. Everything is synthesized live with Web Audio —
// no audio downloads, no licensing issues, and each "track" has its own mood.

export const MUSIC_TRACKS = [
  {
    id: 'tungi',
    name: 'Tungi Fokus',
    note: 'Sokin pad va mayin dutor ohanglari',
    color: '#D7FF3F',
    root: 146.83, // D3
    chord: [0, 7, 12, 15, 19, 24],
    pattern: [12, 19, 24, 15, 19, 22, 12, 17],
    lead: 'sine',
    bpm: 64,
  },
  {
    id: 'kod',
    name: 'Kod Ritmi',
    note: 'Lofi kayfiyatdagi yengil arpeggio',
    color: '#8FA8FF',
    root: 174.61, // F3
    chord: [0, 4, 7, 11, 14, 16],
    pattern: [12, 16, 19, 23, 21, 16, 19, 14],
    lead: 'triangle',
    bpm: 84,
  },
  {
    id: 'ilhom',
    name: 'Ilhom',
    note: 'Yorqin, havodor va dalda beruvchi',
    color: '#FF8A5B',
    root: 196.0, // G3
    chord: [0, 5, 7, 12, 14, 16],
    pattern: [12, 19, 24, 26, 19, 21, 24, 17],
    lead: 'sine',
    bpm: 74,
  },
];

class AmbientEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.echo = null;
    this.echoSend = null;
    this.padBus = null;
    this.padNodes = [];
    this.timer = null;
    this.step = 0;
    this.playing = false;
    this.track = MUSIC_TRACKS[0];
    this.volume = 0.6;
    this.generation = 0;
  }

  ensure() {
    if (this.ctx) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) throw new Error('Brauzeringiz audio bilan ishlashni qo‘llamaydi');
    const ctx = new AudioCtor();
    this.ctx = ctx;

    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 2100;
    this.filter.Q.value = 0.4;

    this.master = ctx.createGain();
    this.master.gain.value = 0;

    this.echo = ctx.createDelay(1.2);
    this.echo.delayTime.value = 0.46;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.3;
    this.echo.connect(feedback);
    feedback.connect(this.echo);
    this.echo.connect(this.filter);

    this.echoSend = ctx.createGain();
    this.echoSend.gain.value = 0.32;
    this.echoSend.connect(this.echo);

    this.filter.connect(this.master);
    this.master.connect(ctx.destination);
  }

  setVolume(value) {
    const next = Math.max(0, Math.min(1, Number(value)));
    this.volume = Number.isFinite(next) ? next : 0.6;
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(this.playing ? this.volume * 0.62 : 0, t, 0.12);
    }
  }

  async start(trackId = this.track.id) {
    this.ensure();
    const track = MUSIC_TRACKS.find((item) => item.id === trackId) || MUSIC_TRACKS[0];
    try {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
    } catch {
      /* resume may reject without a gesture; start() is always called from one */
    }

    if (this.playing && this.track.id === track.id) {
      this.setVolume(this.volume);
      return;
    }

    this.stopPads(0.22);
    clearInterval(this.timer);
    this.playing = true;
    this.track = track;
    this.step = 0;
    this.generation += 1;

    this.createPads(track);
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(this.volume * 0.62, t, 0.35);

    const stepMs = Math.round(60000 / track.bpm / 2);
    this.timer = setInterval(() => this.tick(), stepMs);
  }

  stop() {
    if (!this.ctx) return;
    this.playing = false;
    this.generation += 1;
    clearInterval(this.timer);
    this.timer = null;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(0, t, 0.1);
    this.stopPads(0.5);
  }

  createPads(track) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, now);
    bus.gain.linearRampToValueAtTime(1, now + 1.6);
    bus.connect(this.filter);
    this.padBus = bus;
    this.padNodes = [];

    track.chord.forEach((semi, index) => {
      const osc = ctx.createOscillator();
      osc.type = index % 2 === 0 ? 'sine' : 'triangle';
      const freq = track.root * 2 ** (semi / 12);
      osc.frequency.value = freq;
      osc.detune.value = (index % 2 === 0 ? -1 : 1) * (3 + index);

      const gain = ctx.createGain();
      const amp = index === 0 ? 0.06 : index < 3 ? 0.045 : 0.03;
      gain.gain.value = amp;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.045 + index * 0.017;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = amp * 0.42;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);

      osc.connect(gain);
      gain.connect(bus);
      osc.start(now);
      lfo.start(now);
      this.padNodes.push({ osc, lfo });
    });
  }

  stopPads(fade = 0.3) {
    if (!this.padBus || !this.ctx) return;
    const bus = this.padBus;
    const nodes = this.padNodes;
    this.padBus = null;
    this.padNodes = [];
    const t = this.ctx.currentTime;
    try {
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(bus.gain.value, t);
      bus.gain.linearRampToValueAtTime(0, t + fade);
    } catch { /* ignore */ }
    const end = t + fade + 0.08;
    nodes.forEach(({ osc, lfo }) => {
      try { osc.stop(end); } catch { /* ignore */ }
      try { lfo.stop(end); } catch { /* ignore */ }
    });
    window.setTimeout(() => {
      try { bus.disconnect(); } catch { /* ignore */ }
    }, (fade + 0.4) * 1000);
  }

  tick() {
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const track = this.track;
    const now = ctx.currentTime + 0.025;
    const semi = track.pattern[this.step % track.pattern.length];
    this.step += 1;
    const brighten = (this.step % 8) === 0;
    if (brighten) {
      this.filter.frequency.cancelScheduledValues(now);
      this.filter.frequency.setTargetAtTime(this.step % 32 === 0 ? 2900 : 2300, now, 0.8);
    }

    const freq = track.root * 2 ** (semi / 12);
    const osc = ctx.createOscillator();
    osc.type = track.lead;
    osc.frequency.setValueAtTime(freq, now);
    osc.detune.value = (Math.random() - 0.5) * 6;

    const gain = ctx.createGain();
    const peak = 0.075 + Math.random() * 0.02;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);

    osc.connect(gain);
    gain.connect(this.filter);
    gain.connect(this.echoSend);
    osc.start(now);
    osc.stop(now + 1.7);

    // Occasional soft high sparkle.
    if (Math.random() < 0.16) {
      const bell = ctx.createOscillator();
      bell.type = 'sine';
      const bellGain = ctx.createGain();
      const bellFreq = track.root * 2 ** ((semi + 24) / 12);
      bell.frequency.setValueAtTime(bellFreq, now + 0.01);
      bellGain.gain.setValueAtTime(0.0001, now + 0.01);
      bellGain.gain.exponentialRampToValueAtTime(0.018, now + 0.06);
      bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
      bell.connect(bellGain);
      bellGain.connect(this.echoSend);
      bellGain.connect(this.filter);
      bell.start(now + 0.01);
      bell.stop(now + 2.5);
    }
  }
}

export const ambientEngine = new AmbientEngine();

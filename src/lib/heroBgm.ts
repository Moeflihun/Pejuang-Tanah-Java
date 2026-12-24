/**
 * Procedural 10-character battle BGM synthesizer for Pejuang Tanah Java.
 * 100% Web Audio API — zero external files or network requests, so every hero's
 * fighting theme plays identically online AND offline.
 */

export type BgmIntensity = 'battle' | 'boss' | 'ducked';

interface HeroTheme {
  id: string;
  title: string;
  bpm: number;
  rootMidi: number;
  /** Scale offsets in semitones */
  scale: number[];
  /** 16-step melody indices into scale (-1 = rest) */
  melodyA: number[];
  melodyB: number[];
  /** 16-step bass scale indices (-1 = rest) */
  bass: number[];
  /** 16-step percussion masks (0 = rest, 1 = soft, 2 = strong) */
  kick: number[];
  snare: number[];
  hat: number[];
  leadWave: OscillatorType;
  leadFilterHz: number;
  leadAttack: number;
  leadDecay: number;
  arpWave: OscillatorType;
  arpFreqMult: number;
  bellAccentSteps: number[];
  gongEveryBars: number;
  masterGain: number;
}

const THEMES: Record<string, HeroTheme> = {
  // 1. Raden Agni — Fiery Ninja Spirit (Phrygian Dominant, blazing koto & double taiko)
  'raden-agni': {
    id: 'raden-agni',
    title: 'Kobaran Ksatria Api',
    bpm: 142,
    rootMidi: 50, // D3
    scale: [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 19],
    melodyA: [7, -1, 7, 9, 8, 7, 5, 4, 7, -1, 10, 9, 8, 7, 5, -1],
    melodyB: [9, 8, 7, 5, 7, 8, 9, 10, 10, 9, 8, 7, 5, 4, 5, 7],
    bass: [0, 0, -1, 0, 0, 1, -1, 0, 3, 3, -1, 3, 4, 4, 1, 0],
    kick: [2, 0, 1, 0, 2, 0, 1, 1, 2, 0, 2, 0, 2, 1, 1, 0],
    snare: [0, 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 2, 0, 1, 1],
    hat: [1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 2, 2, 1],
    leadWave: 'sawtooth',
    leadFilterHz: 2400,
    leadAttack: 0.008,
    leadDecay: 0.16,
    arpWave: 'triangle',
    arpFreqMult: 2,
    bellAccentSteps: [0, 8],
    gongEveryBars: 4,
    masterGain: 0.24,
  },

  // 2. Ki Bima Bhumi — Seismic Earth War-Drums (Slendro / Minor Pentatonic)
  'ki-bima-bhumi': {
    id: 'ki-bima-bhumi',
    title: 'Gempa Kendang Bhumi',
    bpm: 118,
    rootMidi: 45, // A2
    scale: [0, 3, 5, 7, 10, 12, 15, 17, 19],
    melodyA: [5, -1, 5, -1, 6, 5, 3, -1, 5, 7, 6, 5, 3, 2, 0, -1],
    melodyB: [7, -1, 6, 5, 5, 6, 7, 8, 7, 6, 5, 3, 5, -1, 3, 0],
    bass: [0, -1, 0, 0, -1, 0, 2, -1, 3, -1, 3, 3, 2, 0, 4, -1],
    kick: [2, 0, 0, 2, 2, 0, 1, 0, 2, 0, 2, 0, 2, 1, 2, 1],
    snare: [0, 0, 1, 0, 2, 0, 0, 1, 0, 0, 1, 0, 2, 0, 2, 0],
    hat: [2, 0, 1, 0, 2, 0, 1, 1, 2, 0, 1, 0, 2, 1, 2, 1],
    leadWave: 'square',
    leadFilterHz: 1150,
    leadAttack: 0.014,
    leadDecay: 0.28,
    arpWave: 'sine',
    arpFreqMult: 1,
    bellAccentSteps: [0, 6, 12],
    gongEveryBars: 2,
    masterGain: 0.26,
  },

  // 3. Sari Tirta — Flowing Wave Suling (Hirajoshi / Pelog spirit)
  'sari-tirta': {
    id: 'sari-tirta',
    title: 'Gelombang Suling Tirta',
    bpm: 128,
    rootMidi: 52, // E3
    scale: [0, 2, 3, 7, 8, 12, 14, 15, 19, 20],
    melodyA: [5, 6, 7, -1, 8, 7, 6, 5, 6, 7, 9, 8, 7, 6, 5, -1],
    melodyB: [9, -1, 8, 7, 6, 5, 3, 5, 6, 7, 8, 7, 6, 5, 6, -1],
    bass: [0, -1, 0, 2, 3, -1, 3, 2, 4, -1, 4, 3, 2, -1, 0, -1],
    kick: [2, 0, 0, 1, 1, 0, 2, 0, 2, 0, 0, 1, 1, 0, 2, 1],
    snare: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 1, 0, 2, 0, 1, 0],
    hat: [1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 2],
    leadWave: 'triangle',
    leadFilterHz: 2600,
    leadAttack: 0.02,
    leadDecay: 0.24,
    arpWave: 'sine',
    arpFreqMult: 2,
    bellAccentSteps: [0, 4, 10],
    gongEveryBars: 4,
    masterGain: 0.25,
  },

  // 4. Arya Bayu — Soaring Wind Ninja (Yo Bright Pentatonic)
  'arya-bayu': {
    id: 'arya-bayu',
    title: 'Deru Angin Bayu',
    bpm: 146,
    rootMidi: 55, // G3
    scale: [0, 2, 5, 7, 9, 12, 14, 17, 19, 21],
    melodyA: [5, 6, 7, 8, 7, 6, 5, -1, 7, 8, 9, 8, 7, 6, 5, 6],
    melodyB: [9, 8, 7, -1, 8, 7, 6, 5, 6, 7, 8, 9, 8, 7, 5, -1],
    bass: [0, 0, 2, 0, 3, 3, 2, 0, 4, 4, 3, 2, 0, 2, 3, 4],
    kick: [2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 1, 2, 0, 1, 0],
    snare: [0, 0, 1, 0, 2, 0, 0, 1, 0, 0, 1, 0, 2, 0, 1, 1],
    hat: [2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 2, 1, 2, 1, 2, 2],
    leadWave: 'triangle',
    leadFilterHz: 3200,
    leadAttack: 0.01,
    leadDecay: 0.14,
    arpWave: 'triangle',
    arpFreqMult: 2,
    bellAccentSteps: [2, 10],
    gongEveryBars: 4,
    masterGain: 0.24,
  },

  // 5. Kilat Jaya — High-Voltage Lightning Rush (Fast F# Harmonic Minor)
  'kilat-jaya': {
    id: 'kilat-jaya',
    title: 'Kilat Sambaran Jaya',
    bpm: 156,
    rootMidi: 54, // F#3
    scale: [0, 2, 3, 5, 7, 8, 11, 12, 14, 15, 19],
    melodyA: [7, 9, 7, 10, 9, 7, 6, 7, 7, 9, 10, 9, 7, 5, 6, -1],
    melodyB: [10, 9, 8, 7, 6, 7, 8, 9, 10, 7, 9, 7, 6, 5, 3, 6],
    bass: [0, 0, 0, 0, 3, 3, 3, 2, 4, 4, 4, 5, 6, 6, 4, 0],
    kick: [2, 1, 0, 2, 2, 0, 1, 1, 2, 1, 0, 2, 2, 1, 2, 0],
    snare: [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 2, 1, 0, 1],
    hat: [2, 2, 1, 2, 2, 1, 2, 2, 2, 2, 1, 2, 2, 2, 2, 1],
    leadWave: 'sawtooth',
    leadFilterHz: 3400,
    leadAttack: 0.005,
    leadDecay: 0.11,
    arpWave: 'square',
    arpFreqMult: 2,
    bellAccentSteps: [0, 3, 8, 11],
    gongEveryBars: 4,
    masterGain: 0.2,
  },

  // 6. Gatot Loha — Ironclad Marching Anthem (C Dorian / Heavy Anvil Bell)
  'gatot-loha': {
    id: 'gatot-loha',
    title: 'Derap Baja Gatot Loha',
    bpm: 122,
    rootMidi: 48, // C3
    scale: [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 19],
    melodyA: [7, -1, 7, 8, 7, 5, 3, -1, 7, 9, 10, 9, 7, 5, 7, -1],
    melodyB: [10, -1, 9, 7, 8, 7, 5, 3, 5, 7, 8, 9, 7, -1, 5, 7],
    bass: [0, 0, -1, 0, 3, 3, -1, 3, 4, 4, -1, 4, 6, 6, 4, 0],
    kick: [2, 0, 2, 0, 2, 0, 0, 2, 2, 0, 2, 0, 2, 1, 2, 0],
    snare: [0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0, 2, 0, 2, 1],
    hat: [1, 0, 2, 0, 1, 1, 2, 0, 1, 0, 2, 0, 1, 2, 2, 1],
    leadWave: 'square',
    leadFilterHz: 1550,
    leadAttack: 0.01,
    leadDecay: 0.22,
    arpWave: 'sawtooth',
    arpFreqMult: 1,
    bellAccentSteps: [0, 4, 8, 12],
    gongEveryBars: 2,
    masterGain: 0.22,
  },

  // 7. Dewi Daun — Agile Forest Spirit (In-Sen scale, plucked siter & flute)
  'dewi-daun': {
    id: 'dewi-daun',
    title: 'Badai Daun Nusantara',
    bpm: 134,
    rootMidi: 50, // D3
    scale: [0, 1, 5, 7, 10, 12, 13, 17, 19, 22],
    melodyA: [5, -1, 7, 8, 7, 6, 5, -1, 6, 5, 4, 5, 7, 8, 9, -1],
    melodyB: [8, 7, 6, 5, 7, -1, 8, 9, 8, 7, 5, 4, 5, 6, 5, -1],
    bass: [0, -1, 0, 3, 4, -1, 4, 3, 0, -1, 1, 3, 4, -1, 3, 0],
    kick: [2, 0, 0, 1, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 2, 1],
    snare: [0, 0, 1, 0, 2, 0, 0, 1, 0, 0, 1, 0, 2, 1, 0, 1],
    hat: [1, 2, 1, 1, 2, 1, 1, 2, 1, 2, 1, 1, 2, 1, 2, 1],
    leadWave: 'triangle',
    leadFilterHz: 2900,
    leadAttack: 0.008,
    leadDecay: 0.18,
    arpWave: 'triangle',
    arpFreqMult: 2,
    bellAccentSteps: [0, 5, 10],
    gongEveryBars: 4,
    masterGain: 0.25,
  },

  // 8. Karsa Bayangan — Stealthy Night Ambush (B Phrygian tension + sharp shamisen)
  'karsa-bayangan': {
    id: 'karsa-bayangan',
    title: 'Langkah Bayangan Malam',
    bpm: 136,
    rootMidi: 47, // B2
    scale: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 19],
    melodyA: [7, 8, -1, 7, 5, -1, 6, 5, 7, 10, -1, 9, 8, 7, 5, -1],
    melodyB: [10, -1, 9, 8, 7, 5, 6, 7, 8, 7, 5, 4, 5, 1, 0, -1],
    bass: [0, 0, 1, 0, -1, 0, 1, 2, 0, 0, 1, 0, 4, 3, 1, 0],
    kick: [2, 0, 0, 1, 0, 2, 0, 1, 2, 0, 0, 1, 2, 0, 1, 1],
    snare: [0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 1, 0, 2, 0, 0, 2],
    hat: [1, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 1, 2, 1, 1],
    leadWave: 'sawtooth',
    leadFilterHz: 1800,
    leadAttack: 0.006,
    leadDecay: 0.13,
    arpWave: 'triangle',
    arpFreqMult: 2,
    bellAccentSteps: [2, 9, 14],
    gongEveryBars: 4,
    masterGain: 0.22,
  },

  // 9. Raksa Agung — Colossal Titan Drums (Heavy slow stomping A minor)
  'raksa-agung': {
    id: 'raksa-agung',
    title: 'Gema Raksa Agung',
    bpm: 108,
    rootMidi: 43, // G2
    scale: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 19],
    melodyA: [7, -1, -1, 7, 8, -1, 7, 5, 7, -1, 10, 8, 7, 5, 3, -1],
    melodyB: [10, -1, 8, -1, 7, 5, 7, 8, 10, 8, 7, 5, 3, 2, 0, -1],
    bass: [0, -1, 0, -1, 0, 3, -1, 2, 4, -1, 4, -1, 5, 3, 2, 0],
    kick: [2, 0, 1, 0, 2, 0, 2, 0, 2, 0, 1, 2, 2, 1, 2, 0],
    snare: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0, 2, 0, 1, 1],
    hat: [2, 0, 1, 1, 2, 0, 1, 0, 2, 0, 1, 1, 2, 1, 2, 1],
    leadWave: 'sawtooth',
    leadFilterHz: 980,
    leadAttack: 0.018,
    leadDecay: 0.34,
    arpWave: 'square',
    arpFreqMult: 1,
    bellAccentSteps: [0, 8],
    gongEveryBars: 2,
    masterGain: 0.25,
  },

  // 10. Wira Rimba — Spirited Wooden Kendang & Forest Flute (E Natural Minor)
  'wira-rimba': {
    id: 'wira-rimba',
    title: 'Semangat Wira Rimba',
    bpm: 132,
    rootMidi: 52, // E3
    scale: [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 19],
    melodyA: [7, 7, 8, 7, 5, 3, 5, 7, 9, -1, 8, 7, 5, 7, 8, -1],
    melodyB: [10, 9, 8, 7, 5, 7, 8, 9, 8, 7, 5, 3, 5, 3, 0, -1],
    bass: [0, 0, 2, 0, 3, 3, 4, 2, 5, 5, 4, 3, 2, 0, 3, 4],
    kick: [2, 0, 1, 0, 2, 0, 0, 1, 2, 0, 2, 0, 2, 0, 1, 1],
    snare: [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 2, 1, 0, 1],
    hat: [1, 1, 2, 1, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 2, 1],
    leadWave: 'triangle',
    leadFilterHz: 2100,
    leadAttack: 0.01,
    leadDecay: 0.2,
    arpWave: 'triangle',
    arpFreqMult: 2,
    bellAccentSteps: [0, 6, 12],
    gongEveryBars: 4,
    masterGain: 0.25,
  },
};

const FALLBACK_THEME = THEMES['raden-agni'];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function getHeroThemeTitle(characterId: string): string {
  return (THEMES[characterId] ?? FALLBACK_THEME).title;
}

export class HeroBgmEngine {
  private getCtx: () => AudioContext | null;
  private isMuted: () => boolean;
  private activeTheme: HeroTheme | null = null;
  private intensity: BgmIntensity = 'battle';
  private timerId: number | null = null;
  private nextStepTime = 0;
  private step = 0;
  private bar = 0;
  private bus: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  constructor(getCtx: () => AudioContext | null, isMuted: () => boolean) {
    this.getCtx = getCtx;
    this.isMuted = isMuted;
  }

  private ensureGraph(ctx: AudioContext): GainNode {
    if (!this.bus || !this.compressor) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.008;
      comp.release.value = 0.14;
      const bus = ctx.createGain();
      bus.gain.value = 0.0001;
      bus.connect(comp);
      comp.connect(ctx.destination);
      this.bus = bus;
      this.compressor = comp;
    }
    if (!this.noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 0.45);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.bus;
  }

  private targetGain(): number {
    if (!this.activeTheme || this.isMuted()) return 0.0001;
    const base = this.activeTheme.masterGain;
    if (this.intensity === 'ducked') return base * 0.18;
    if (this.intensity === 'boss') return base * 1.18;
    return base;
  }

  start(characterId: string, intensity: BgmIntensity = 'battle'): void {
    const theme = THEMES[characterId] ?? FALLBACK_THEME;
    const sameTheme = this.activeTheme?.id === theme.id && this.timerId !== null;
    this.activeTheme = theme;
    this.intensity = intensity;

    const ctx = this.getCtx();
    if (ctx && ctx.state === 'running') {
      const bus = this.ensureGraph(ctx);
      bus.gain.setTargetAtTime(this.targetGain(), ctx.currentTime, 0.08);
    }

    if (sameTheme) return;

    this.stopTimerOnly();
    this.step = 0;
    this.bar = 0;
    if (ctx) {
      this.nextStepTime = ctx.currentTime + 0.06;
    }
    this.timerId = window.setInterval(() => this.scheduler(), 40);
  }

  setIntensity(intensity: BgmIntensity): void {
    this.intensity = intensity;
    const ctx = this.getCtx();
    if (ctx && this.bus) {
      this.bus.gain.setTargetAtTime(this.targetGain(), ctx.currentTime, 0.08);
    }
  }

  syncMute(): void {
    const ctx = this.getCtx();
    if (ctx && this.bus) {
      this.bus.gain.setTargetAtTime(this.targetGain(), ctx.currentTime, 0.05);
    }
  }

  stop(): void {
    this.activeTheme = null;
    this.stopTimerOnly();
    const ctx = this.getCtx();
    if (ctx && this.bus) {
      this.bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
    }
  }

  private stopTimerOnly(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private scheduler(): void {
    if (!this.activeTheme || this.isMuted()) return;
    const ctx = this.getCtx();
    if (!ctx || ctx.state !== 'running') return;

    const bus = this.ensureGraph(ctx);
    bus.gain.setTargetAtTime(this.targetGain(), ctx.currentTime, 0.1);

    const lookAhead = 0.14;
    const bpm = this.activeTheme.bpm * (this.intensity === 'boss' ? 1.07 : 1.0);
    const stepDur = 60 / bpm / 4; // 16th note

    // Recover gracefully if tab was backgrounded
    if (this.nextStepTime < ctx.currentTime - 0.1) {
      this.nextStepTime = ctx.currentTime + 0.04;
    }

    while (this.nextStepTime < ctx.currentTime + lookAhead) {
      this.scheduleStep(ctx, bus, this.activeTheme, this.step, this.bar, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.step += 1;
      if (this.step >= 16) {
        this.step = 0;
        this.bar += 1;
      }
    }
  }

  private scheduleStep(
    ctx: AudioContext,
    bus: AudioNode,
    theme: HeroTheme,
    step: number,
    bar: number,
    time: number,
    stepDur: number,
  ): void {
    const isBoss = this.intensity === 'boss';

    // 1. Taiko / Kendang Kick
    const k = theme.kick[step];
    if (k > 0) {
      this.playTaiko(ctx, bus, time, k === 2 ? (isBoss ? 0.52 : 0.44) : 0.24, k === 2 ? 125 : 155, 44);
    }

    // 2. Crisp Kendang Slap / Snare
    const sn = theme.snare[step];
    if (sn > 0) {
      this.playSnare(ctx, bus, time, sn === 2 ? 0.24 : 0.12);
    }

    // 3. Driving Hi-hat / Bamboo Shaker
    const ht = theme.hat[step];
    if (ht > 0) {
      this.playHat(ctx, bus, time, ht === 2 ? (isBoss ? 0.11 : 0.085) : 0.042);
    }

    // 4. Gong crash at phrase boundary
    if (step === 0 && bar % theme.gongEveryBars === 0) {
      this.playGong(ctx, bus, time, theme.rootMidi - 12, isBoss ? 0.22 : 0.15);
    }

    // 5. Driving Bassline
    const bIdx = theme.bass[step];
    if (bIdx >= 0) {
      const semi = theme.scale[bIdx % theme.scale.length];
      const freq = midiToFreq(theme.rootMidi - 12 + semi);
      this.playBass(ctx, bus, time, freq, stepDur * 1.45, isBoss ? 0.27 : 0.22);
    }

    // 6. Energetic Background Arp Pulse on alternate steps
    if (step % 2 === 0 || isBoss) {
      const melSrc = bar % 2 === 0 ? theme.melodyA : theme.melodyB;
      const ref = melSrc[(step + 2) % 16];
      const scaleIdx = ref >= 0 ? ref % theme.scale.length : step % 5;
      const freq = midiToFreq(theme.rootMidi + theme.scale[scaleIdx]) * theme.arpFreqMult;
      this.playArp(ctx, bus, time, freq, stepDur * 0.75, theme.arpWave, isBoss ? 0.058 : 0.04);
    }

    // 7. Heroic Lead Melody
    const melody = bar % 2 === 0 ? theme.melodyA : theme.melodyB;
    const mIdx = melody[step];
    if (mIdx >= 0 && mIdx < theme.scale.length) {
      const freq = midiToFreq(theme.rootMidi + theme.scale[mIdx]);
      const accent = step === 0 || step === 8 ? 1.18 : 1.0;
      this.playLead(
        ctx,
        bus,
        time,
        freq,
        theme.leadWave,
        theme.leadFilterHz * (isBoss ? 1.18 : 1),
        theme.leadAttack,
        theme.leadDecay,
        0.15 * accent,
      );
    }

    // 8. Gamelan-inspired metallic accent chime
    if (theme.bellAccentSteps.includes(step) && bar % 2 === (step % 4 === 0 ? 0 : 1)) {
      const bFreq = midiToFreq(theme.rootMidi + 12 + theme.scale[step % 5]);
      this.playBell(ctx, bus, time, bFreq, 0.065);
    }
  }

  private playTaiko(
    ctx: AudioContext,
    bus: AudioNode,
    time: number,
    vol: number,
    fStart: number,
    fEnd: number,
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fStart, time);
    osc.frequency.exponentialRampToValueAtTime(fEnd, time + 0.14);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    osc.connect(g);
    g.connect(bus);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private playSnare(ctx: AudioContext, bus: AudioNode, time: number, vol: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, time);
    filter.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus);
    src.start(time);
    src.stop(time + 0.11);

    // Body knock
    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210, time);
    body.frequency.exponentialRampToValueAtTime(105, time + 0.06);
    bg.gain.setValueAtTime(vol * 0.55, time);
    bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
    body.connect(bg);
    bg.connect(bus);
    body.start(time);
    body.stop(time + 0.08);
  }

  private playHat(ctx: AudioContext, bus: AudioNode, time: number, vol: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6200, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.038);
    src.connect(hp);
    hp.connect(g);
    g.connect(bus);
    src.start(time);
    src.stop(time + 0.042);
  }

  private playBass(
    ctx: AudioContext,
    bus: AudioNode,
    time: number,
    freq: number,
    dur: number,
    vol: number,
  ): void {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, time);
    lp.frequency.exponentialRampToValueAtTime(180, time + dur);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(bus);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playArp(
    ctx: AudioContext,
    bus: AudioNode,
    time: number,
    freq: number,
    dur: number,
    wave: OscillatorType,
    vol: number,
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(bus);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playLead(
    ctx: AudioContext,
    bus: AudioNode,
    time: number,
    freq: number,
    wave: OscillatorType,
    cutoff: number,
    atk: number,
    dec: number,
    vol: number,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);
    // Subtle heroic vibrato scoop
    osc.frequency.exponentialRampToValueAtTime(freq * 1.008, time + atk + dec * 0.4);
    osc.frequency.exponentialRampToValueAtTime(freq, time + atk + dec);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    filter.Q.value = 1.6;

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, time + atk + dec + 0.08);

    osc.connect(filter);
    filter.connect(g);
    g.connect(bus);
    osc.start(time);
    osc.stop(time + atk + dec + 0.1);
  }

  private playBell(ctx: AudioContext, bus: AudioNode, time: number, freq: number, vol: number): void {
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    o1.type = 'sine';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(freq, time);
    o2.frequency.setValueAtTime(freq * 2.01, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.55);
    o1.connect(g);
    o2.connect(g);
    g.connect(bus);
    o1.start(time);
    o2.start(time);
    o1.stop(time + 0.58);
    o2.stop(time + 0.58);
  }

  private playGong(ctx: AudioContext, bus: AudioNode, time: number, midi: number, vol: number): void {
    const base = midiToFreq(midi);
    const ratios = [1, 1.49, 2.02];
    ratios.forEach((r, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(base * r, time);
      osc.frequency.exponentialRampToValueAtTime(base * r * 0.96, time + 1.4);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol / (idx + 1), time + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 1.6);
      osc.connect(g);
      g.connect(bus);
      osc.start(time);
      osc.stop(time + 1.65);
    });
  }
}

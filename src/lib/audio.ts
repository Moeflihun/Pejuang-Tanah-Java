import { HeroBgmEngine, type BgmIntensity } from './heroBgm';

/**
 * Lightweight procedural Web Audio synthesizer for Pejuang Tanah Java.
 * Zero external audio files — works identically online & offline and unlocks cleanly on first gesture.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgm: HeroBgmEngine;

  constructor() {
    this.bgm = new HeroBgmEngine(
      () => this.ctx,
      () => this.muted,
    );
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.bgm.syncMute();
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.bgm.syncMute();
  }

  startHeroMusic(characterId: string, intensity: BgmIntensity = 'battle'): void {
    this.unlock();
    this.bgm.start(characterId, intensity);
  }

  setMusicIntensity(intensity: BgmIntensity): void {
    this.bgm.setIntensity(intensity);
  }

  stopHeroMusic(): void {
    this.bgm.stop();
  }

  private tone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    delay = 0,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, volume: number, cutoff = 1200, delay = 0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoff, now);
    filter.Q.value = 1.2;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  click(): void {
    this.unlock();
    this.tone('triangle', 520, 340, 0.06, 0.08);
  }

  slash(comboStep = 0): void {
    this.unlock();
    const base = 360 + comboStep * 85;
    this.noise(0.11, 0.14, 1800 + comboStep * 400);
    this.tone('sawtooth', base, base * 0.35, 0.11, 0.06);
  }

  hit(heavy = false): void {
    this.unlock();
    this.tone(heavy ? 'square' : 'triangle', heavy ? 170 : 210, 48, heavy ? 0.18 : 0.1, heavy ? 0.16 : 0.11);
    this.noise(heavy ? 0.14 : 0.07, heavy ? 0.18 : 0.1, 700);
  }

  playerHurt(): void {
    this.unlock();
    this.tone('sawtooth', 160, 62, 0.22, 0.16);
    this.noise(0.16, 0.12, 420);
  }

  shuriken(): void {
    this.unlock();
    this.noise(0.09, 0.1, 3200);
    this.tone('triangle', 980, 420, 0.08, 0.05);
  }

  dash(): void {
    this.unlock();
    this.noise(0.18, 0.12, 950);
    this.tone('sine', 300, 140, 0.14, 0.06);
  }

  jump(): void {
    this.unlock();
    this.tone('sine', 190, 420, 0.12, 0.06);
  }

  jutsu(element?: string): void {
    this.unlock();
    switch (element) {
      case 'api':
        this.noise(0.38, 0.2, 680);
        this.tone('sawtooth', 190, 560, 0.26, 0.1);
        this.tone('triangle', 320, 140, 0.3, 0.08, 0.06);
        break;
      case 'tanah':
        this.tone('sine', 120, 38, 0.42, 0.24);
        this.noise(0.34, 0.19, 340);
        break;
      case 'air':
        this.noise(0.36, 0.16, 1400);
        this.tone('sine', 280, 620, 0.24, 0.09);
        this.tone('triangle', 520, 260, 0.26, 0.07, 0.08);
        break;
      case 'udara':
        this.noise(0.32, 0.18, 2600);
        this.tone('triangle', 380, 780, 0.2, 0.08);
        break;
      case 'kilat':
        this.noise(0.18, 0.2, 4200);
        this.tone('sawtooth', 920, 160, 0.18, 0.12);
        this.tone('square', 1320, 340, 0.14, 0.07, 0.05);
        break;
      case 'besi':
        this.tone('square', 540, 480, 0.28, 0.11);
        this.tone('triangle', 810, 720, 0.34, 0.09, 0.02);
        this.noise(0.12, 0.14, 2400);
        break;
      case 'daun':
        this.noise(0.28, 0.15, 2900);
        this.tone('triangle', 640, 960, 0.16, 0.07);
        this.tone('triangle', 880, 480, 0.2, 0.06, 0.08);
        break;
      case 'bayangan':
        this.tone('sawtooth', 260, 95, 0.3, 0.09);
        this.noise(0.22, 0.12, 950, 0.04);
        break;
      case 'raksasa':
        this.tone('sine', 95, 32, 0.5, 0.26);
        this.tone('sawtooth', 140, 58, 0.38, 0.12);
        break;
      case 'kayu':
        this.tone('triangle', 240, 130, 0.24, 0.14);
        this.noise(0.24, 0.14, 880);
        this.tone('triangle', 390, 260, 0.18, 0.08, 0.09);
        break;
      default:
        this.noise(0.32, 0.18, 1200);
        this.tone('sawtooth', 220, 620, 0.22, 0.09);
        this.tone('triangle', 440, 260, 0.28, 0.08, 0.08);
    }
  }

  ultimate(element?: string): void {
    this.unlock();
    // Deep gong + heroic rising power chord tailored to each hero
    this.tone('sine', element === 'raksasa' ? 82 : 110, 46, 0.92, 0.24);
    this.tone('triangle', element === 'kilat' ? 440 : 220, element === 'kilat' ? 110 : 108, 0.68, 0.14);
    this.tone('sawtooth', 330, 660, 0.38, 0.09, 0.05);
    this.noise(0.55, 0.22, element === 'kilat' ? 3200 : element === 'air' ? 1600 : 900, 0.12);
    if (element === 'besi') {
      this.tone('square', 660, 620, 0.55, 0.09, 0.04);
    } else if (element === 'api') {
      this.noise(0.65, 0.2, 520, 0.08);
    } else if (element === 'udara' || element === 'daun') {
      this.noise(0.5, 0.18, 2800, 0.06);
    }
  }

  scrollPickup(): void {
    this.unlock();
    // Javanese slendro-inspired chime
    const notes = [392, 440, 523.25, 659.25, 783.99];
    notes.forEach((n, i) => {
      this.tone('triangle', n, n * 1.01, 0.42, 0.12, i * 0.075);
    });
  }

  bossTelegraph(): void {
    this.unlock();
    this.tone('sawtooth', 146, 110, 0.28, 0.1);
  }

  bossUltimate(element: 'air' | 'duri' | 'api' | 'tanah' | 'angin'): void {
    this.unlock();
    switch (element) {
      case 'air':
        // Gelombang Samudra: crashing surf sweep + resonant aqua chord
        this.noise(0.85, 0.24, 620, 0.02);
        this.noise(0.65, 0.18, 1650, 0.14);
        this.tone('sine', 240, 92, 0.72, 0.2);
        this.tone('triangle', 392, 523, 0.48, 0.11, 0.08);
        this.tone('triangle', 587, 349, 0.56, 0.09, 0.22);
        break;
      case 'duri':
        // Hujan Duri Rimba: rapid razor sting snaps + low bramble crack
        this.tone('sawtooth', 180, 68, 0.52, 0.18);
        this.noise(0.22, 0.22, 2800, 0.02);
        this.noise(0.22, 0.2, 3400, 0.14);
        this.noise(0.24, 0.22, 2400, 0.26);
        this.tone('square', 620, 190, 0.18, 0.09, 0.08);
        this.tone('square', 740, 210, 0.18, 0.09, 0.2);
        break;
      case 'api':
        // Kobaran Api Purba: volcanic roar + blazing rising sawtooth brass
        this.tone('sine', 98, 42, 0.85, 0.28);
        this.noise(0.9, 0.26, 460, 0.04);
        this.noise(0.6, 0.18, 1150, 0.2);
        this.tone('sawtooth', 196, 440, 0.42, 0.13, 0.04);
        this.tone('sawtooth', 294, 587, 0.48, 0.1, 0.12);
        break;
      case 'tanah':
        // Gempa Golem Tanah: seismic double-slam + crumbling granite rubble
        this.tone('sine', 88, 28, 0.92, 0.32);
        this.tone('sine', 74, 24, 0.65, 0.26, 0.28);
        this.noise(0.6, 0.24, 260, 0.02);
        this.noise(0.55, 0.2, 420, 0.28);
        this.tone('triangle', 140, 56, 0.4, 0.14, 0.06);
        break;
      case 'angin':
        // Badai Topan Langit: howling high-velocity cyclone sweep + whistling gale
        this.noise(0.92, 0.22, 2900, 0.02);
        this.noise(0.7, 0.18, 1750, 0.18);
        this.tone('triangle', 320, 920, 0.44, 0.11, 0.04);
        this.tone('sine', 880, 410, 0.54, 0.09, 0.22);
        this.tone('triangle', 520, 1080, 0.36, 0.08, 0.32);
        break;
    }
  }

  victory(): void {
    this.unlock();
    const notes = [293.66, 392, 440, 587.33, 783.99];
    notes.forEach((n, i) => {
      this.tone('triangle', n, n, 0.7, 0.12, i * 0.11);
      this.tone('sine', n * 0.5, n * 0.5, 0.9, 0.08, i * 0.11);
    });
  }

  coronation(): void {
    this.unlock();
    // Deep Keraton gong + Pelog royal brass fanfare rising into golden chord
    this.tone('sine', 98, 49, 1.8, 0.28, 0);
    this.tone('sine', 146.83, 146.83, 1.4, 0.14, 0.04);
    const melody = [293.66, 329.63, 440, 587.33, 659.25, 880, 1174.66];
    melody.forEach((n, i) => {
      const delay = 0.22 + i * 0.14;
      this.tone('triangle', n, n * 1.005, 0.95, 0.13, delay);
      this.tone('sine', n * 0.5, n * 0.5, 1.1, 0.09, delay);
    });
    // Final triumphant chord
    [293.66, 440, 587.33, 880].forEach((n) => {
      this.tone('triangle', n, n, 1.8, 0.09, 1.32);
    });
  }

  beastRoar(): void {
    this.unlock();
    this.tone('sawtooth', 145, 58, 0.36, 0.16);
    this.noise(0.3, 0.15, 480, 0.02);
  }

  defeat(): void {
    this.unlock();
    this.tone('sawtooth', 220, 146, 0.45, 0.12);
    this.tone('sawtooth', 196, 98, 0.75, 0.14, 0.2);
  }
}

export const sfx = new SoundEngine();

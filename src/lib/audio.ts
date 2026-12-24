/**
 * Lightweight procedural Web Audio synthesizer for Pejuang Tanah Java.
 * Zero external audio files — works offline and unlocks cleanly on first gesture.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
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

  jutsu(): void {
    this.unlock();
    this.noise(0.32, 0.18, 1200);
    this.tone('sawtooth', 220, 620, 0.22, 0.09);
    this.tone('triangle', 440, 260, 0.28, 0.08, 0.08);
  }

  ultimate(): void {
    this.unlock();
    // Deep gong + resonant explosion
    this.tone('sine', 110, 52, 0.85, 0.22);
    this.tone('triangle', 220, 108, 0.65, 0.14);
    this.tone('sawtooth', 330, 660, 0.35, 0.09, 0.05);
    this.noise(0.55, 0.22, 900, 0.12);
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

  victory(): void {
    this.unlock();
    const notes = [293.66, 392, 440, 587.33, 783.99];
    notes.forEach((n, i) => {
      this.tone('triangle', n, n, 0.7, 0.12, i * 0.11);
      this.tone('sine', n * 0.5, n * 0.5, 0.9, 0.08, i * 0.11);
    });
  }

  defeat(): void {
    this.unlock();
    this.tone('sawtooth', 220, 146, 0.45, 0.12);
    this.tone('sawtooth', 196, 98, 0.75, 0.14, 0.2);
  }
}

export const sfx = new SoundEngine();

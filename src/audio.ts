export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private musicMode: 'calm' | 'boss' | 'victory' = 'calm';
  private stepTimer: number | null = null;
  private stepIndex = 0;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.24;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;
      this.sfxGain.connect(this.masterGain);

      this.startMusicLoop();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicMode(mode: 'calm' | 'boss' | 'victory'): void {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    this.stepIndex = 0;
  }

  private startMusicLoop(): void {
    if (this.stepTimer !== null) return;
    const tick = () => {
      if (this.ctx && this.ctx.state === 'running' && !this.muted) {
        this.playMusicStep();
      }
      const interval = this.musicMode === 'boss' ? 210 : this.musicMode === 'victory' ? 240 : 360;
      this.stepTimer = window.setTimeout(tick, interval);
    };
    tick();
  }

  private playMusicStep(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const i = this.stepIndex++;

    if (this.musicMode === 'calm') {
      // Dreamy sky-ocean pentatonic kalimba + soft pad
      const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 783.99, 880.0, 659.25,
                      440.0, 523.25, 659.25, 783.99, 587.33, 523.25, 659.25, 392.0];
      const bass = [130.81, 174.61, 196.0, 164.81];
      const freq = melody[i % melody.length];
      if (i % 2 === 0 || i % 7 === 0) {
        this.tone(freq, 'sine', 0.34, 0.17, now, this.musicGain, 0.02);
        this.tone(freq * 2, 'triangle', 0.16, 0.05, now + 0.01, this.musicGain, 0.01);
      }
      if (i % 4 === 0) {
        const bf = bass[Math.floor(i / 4) % bass.length];
        this.tone(bf, 'triangle', 1.2, 0.14, now, this.musicGain, 0.08);
        this.tone(bf * 1.5, 'sine', 1.1, 0.07, now, this.musicGain, 0.1);
      }
    } else if (this.musicMode === 'boss') {
      // Playful, epic cartoon boss groove
      const lead = [392.0, 440.0, 523.25, 587.33, 523.25, 440.0, 493.88, 587.33,
                    659.25, 587.33, 523.25, 440.0, 392.0, 493.88, 587.33, 659.25];
      const bass = [98.0, 98.0, 110.0, 123.47, 130.81, 130.81, 146.83, 123.47];
      const lf = lead[i % lead.length];
      const bf = bass[i % bass.length];
      this.tone(bf, 'sawtooth', 0.16, 0.14, now, this.musicGain, 0.01, 450);
      if (i % 2 === 0) {
        this.tone(lf, 'triangle', 0.19, 0.2, now, this.musicGain, 0.01);
      } else if (i % 4 === 3) {
        this.tone(lf * 1.25, 'square', 0.11, 0.06, now, this.musicGain, 0.005, 1400);
      }
    } else {
      // Celebratory island victory melody
      const win = [523.25, 659.25, 783.99, 1046.5, 880.0, 1046.5, 783.99, 659.25];
      const f = win[i % win.length];
      this.tone(f, 'triangle', 0.3, 0.22, now, this.musicGain, 0.01);
      if (i % 4 === 0) {
        this.tone(261.63, 'sine', 0.8, 0.16, now, this.musicGain, 0.03);
      }
    }
  }

  private tone(
    freq: number,
    type: OscillatorType,
    duration: number,
    peakGain: number,
    startTime: number,
    dest: AudioNode,
    attack = 0.01,
    filterHz?: number,
    endFreq?: number,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    if (filterHz) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterHz, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public playCoinCatch(rarityBoost = 0): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const base = 784 * (1 + rarityBoost * 0.12);
    // Crisp bright coin/chime triad
    this.tone(base, 'sine', 0.13, 0.45, now, this.sfxGain, 0.005);
    this.tone(base * 1.25, 'sine', 0.16, 0.42, now + 0.06, this.sfxGain, 0.005);
    this.tone(base * 1.5, 'triangle', 0.28, 0.45, now + 0.12, this.sfxGain, 0.005);
    this.tone(base * 2, 'sine', 0.32, 0.28, now + 0.16, this.sfxGain, 0.005);
  }

  public playJump(high = false): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(high ? 260 : 210, 'sine', 0.19, 0.34, now, this.sfxGain, 0.01, undefined, high ? 680 : 470);
  }

  public playTrapDeploy(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(330, 'triangle', 0.11, 0.32, now, this.sfxGain, 0.005, undefined, 520);
    this.tone(240, 'sine', 0.09, 0.25, now + 0.06, this.sfxGain, 0.005, undefined, 170);
  }

  public playTrapSnap(caught: boolean): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Springy plunger SNAP
    this.tone(540, 'square', 0.08, 0.25, now, this.sfxGain, 0.003, 1800, 140);
    this.tone(caught ? 660 : 280, 'triangle', 0.16, 0.34, now + 0.04, this.sfxGain, 0.005, undefined, caught ? 990 : 180);
  }

  public playBaitThrow(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(420, 'sine', 0.14, 0.26, now, this.sfxGain, 0.005, undefined, 260);
    this.tone(620, 'triangle', 0.1, 0.18, now + 0.08, this.sfxGain, 0.005, undefined, 860);
  }

  public playHit(shieldAbsorbed: boolean): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (shieldAbsorbed) {
      this.tone(480, 'sawtooth', 0.16, 0.28, now, this.sfxGain, 0.004, 1500, 210);
      this.tone(720, 'sine', 0.12, 0.2, now + 0.03, this.sfxGain, 0.004, undefined, 320);
    } else {
      this.tone(160, 'sawtooth', 0.24, 0.42, now, this.sfxGain, 0.004, 700, 58);
    }
  }

  public playCheckpoint(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 'triangle', 0.22, 0.35, now + idx * 0.07, this.sfxGain!, 0.008);
    });
  }

  public playSecretFound(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    notes.forEach((n, idx) => {
      this.tone(n, 'sine', 0.32, 0.38, now + idx * 0.075, this.sfxGain!, 0.01);
    });
  }

  public playBossWarning(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(240, 'sawtooth', 0.18, 0.26, now, this.sfxGain, 0.01, 900, 180);
    this.tone(300, 'sawtooth', 0.18, 0.26, now + 0.16, this.sfxGain, 0.01, 1000, 220);
  }

  public playBossStun(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(680, 'triangle', 0.14, 0.38, now, this.sfxGain, 0.005, undefined, 320);
    this.tone(860, 'sine', 0.2, 0.35, now + 0.1, this.sfxGain, 0.005, undefined, 540);
    this.tone(1046.5, 'triangle', 0.28, 0.38, now + 0.2, this.sfxGain, 0.005);
  }

  public playBossFanfare(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
    const times = [0, 0.09, 0.18, 0.27, 0.42, 0.52, 0.64];
    notes.forEach((n, idx) => {
      this.tone(n, 'triangle', 0.36, 0.44, now + times[idx], this.sfxGain!, 0.01);
      this.tone(n * 0.5, 'sine', 0.34, 0.22, now + times[idx], this.sfxGain!, 0.01);
    });
  }

  public playLevelClear(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      this.tone(n, 'sine', 0.25, 0.4, now + i * 0.08, this.sfxGain!, 0.008);
    });
  }
}

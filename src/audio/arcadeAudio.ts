/**
 * Audio engine for the arcade claw machine:
 * - Background music continuously loops the uploaded MP3 track.
 * - Mechanical claw/coin/win SFX use low-latency Web Audio synthesis.
 */
export type MusicMood = 'idle' | 'active' | 'lift';

const BGM_URL = '/assets/aistudio/____________128k_b5fe6eba.mp3';

class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private musicEnabled = true;
  private musicStarted = false;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmBlockedRetryBound = false;

  private servoOsc: OscillatorNode | null = null;
  private servoGain: GainNode | null = null;

  private ensureBgm(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (!this.bgmAudio) {
      const audio = new Audio(BGM_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0.55;
      audio.addEventListener('ended', () => {
        if (!this.enabled || !this.musicEnabled || !this.musicStarted) return;
        audio.currentTime = 0;
        audio.play().catch(() => {});
      });
      this.bgmAudio = audio;
    }
    return this.bgmAudio;
  }

  private bindAutoplayRetry(): void {
    if (this.bgmBlockedRetryBound || typeof window === 'undefined') return;
    this.bgmBlockedRetryBound = true;
    const retry = () => {
      if (!this.musicStarted || !this.enabled || !this.musicEnabled) {
        cleanup();
        return;
      }
      const audio = this.ensureBgm();
      if (!audio) {
        cleanup();
        return;
      }
      audio
        .play()
        .then(() => {
          cleanup();
        })
        .catch(() => {
          // Keep waiting for the next valid user gesture
        });
    };
    const cleanup = () => {
      this.bgmBlockedRetryBound = false;
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
      window.removeEventListener('touchstart', retry);
    };
    window.addEventListener('pointerdown', retry);
    window.addEventListener('keydown', retry);
    window.addEventListener('touchstart', retry);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopServo();
      this.pauseBgm();
    } else if (this.musicEnabled && this.musicStarted) {
      this.playBgm();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.pauseBgm();
    } else if (this.enabled) {
      this.startMusic();
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicMood(_mood: MusicMood): void {
    // Uploaded MP3 loops continuously regardless of claw phase
  }

  public startMusic(): void {
    this.musicStarted = true;
    if (!this.enabled || !this.musicEnabled) return;
    this.playBgm();
  }

  public dispose(): void {
    this.stopServo();
    this.musicStarted = false;
    this.pauseBgm();
  }

  private playBgm(): void {
    const audio = this.ensureBgm();
    if (!audio) return;
    audio.loop = true;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        this.bindAutoplayRetry();
      });
    }
  }

  private pauseBgm(): void {
    if (!this.bgmAudio) return;
    try {
      this.bgmAudio.pause();
    } catch {
      // Ignore pause errors
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playCoin(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [987.77, 1318.51];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.065);
      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.065 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.24);
    });
  }

  public startServo(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.servoOsc) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.032, now + 0.06);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);

    this.servoOsc = osc;
    this.servoGain = gain;
  }

  public stopServo(): void {
    if (!this.ctx || !this.servoOsc || !this.servoGain) return;
    const now = this.ctx.currentTime;
    try {
      this.servoGain.gain.cancelScheduledValues(now);
      this.servoGain.gain.setTargetAtTime(0.0001, now, 0.03);
      const oscToStop = this.servoOsc;
      setTimeout(() => {
        try {
          oscToStop.stop();
          oscToStop.disconnect();
        } catch {
          // Ignore already stopped oscillator
        }
      }, 90);
    } catch {
      // Ignore cleanup errors
    }
    this.servoOsc = null;
    this.servoGain = null;
  }

  public playDropStart(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playGrabClamp(hit: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(hit ? 340 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(hit ? 510 : 110, now + 0.09);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playSlip(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.28);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playWinFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
      const t = now + i * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playMiss(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [246.94, 196.0];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.12;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }
}

export const arcadeAudio = new ArcadeAudio();

// Procedural Web Audio API synthesizer for DEADLOCK PROTOCOL.
// Provides separate Ambient (server-room hum + ventilation) and SFX channels
// (footsteps, sliding doors, generator restore, terminal beeps, alarms, victory)
// with zero external audio files required.

class CyberAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];
  private ambientSources: (OscillatorNode | AudioBufferSourceNode)[] = [];
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private ambientVolume = 0.35;
  private sfxVolume = 0.55;
  private ambientRunning = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 1;
        this.masterGain.connect(this.ctx.destination);

        this.ambientGain = this.ctx.createGain();
        this.ambientGain.gain.value = this.ambientVolume * 0.16;
        this.ambientGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxVolume;
        this.sfxGain.connect(this.masterGain);

        // Reusable 1-second white noise buffer for ventilation hum & footsteps
        const sampleRate = this.ctx.sampleRate;
        const buffer = this.ctx.createBuffer(1, sampleRate, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < sampleRate; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
    }
  }

  public setAmbientVolume(vol: number) {
    this.ambientVolume = Math.max(0, Math.min(1, vol));
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(this.ambientVolume * 0.16, this.ctx.currentTime, 0.06);
    }
  }

  public setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.05);
    }
  }

  /** Legacy combined setter preserved for existing callers */
  public setVolume(vol: number) {
    this.setSfxVolume(vol);
    this.setAmbientVolume(vol * 0.7);
  }

  public getState() {
    return {
      muted: this.muted,
      volume: this.sfxVolume,
      ambientVolume: this.ambientVolume,
      sfxVolume: this.sfxVolume,
    };
  }

  public startAmbient() {
    const ctx = this.ensureContext();
    if (!ctx || !this.ambientGain || this.ambientRunning) return;
    try {
      // Server-room low electrical hum
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 200;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 55;

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 110.3;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 40;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(this.ambientGain);

      osc1.start();
      osc2.start();
      lfo.start();

      this.ambientSources.push(osc1, osc2, lfo);
      this.ambientNodes.push(filter, lfoGain);

      // Subtle ventilation air-flow noise bed
      if (this.noiseBuffer) {
        const ventSrc = ctx.createBufferSource();
        ventSrc.buffer = this.noiseBuffer;
        ventSrc.loop = true;

        const ventFilter = ctx.createBiquadFilter();
        ventFilter.type = 'bandpass';
        ventFilter.frequency.value = 310;
        ventFilter.Q.value = 0.9;

        const ventGain = ctx.createGain();
        ventGain.gain.value = 0.24;

        ventSrc.connect(ventFilter);
        ventFilter.connect(ventGain);
        ventGain.connect(this.ambientGain);
        ventSrc.start();

        this.ambientSources.push(ventSrc);
        this.ambientNodes.push(ventFilter, ventGain);
      }

      this.ambientRunning = true;
    } catch {
      // ignore audio errors
    }
  }

  public stopAmbient() {
    this.ambientSources.forEach((s) => {
      try {
        s.stop();
        s.disconnect();
      } catch {
        // ignore
      }
    });
    this.ambientNodes.forEach((n) => {
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    });
    this.ambientSources = [];
    this.ambientNodes = [];
    this.ambientRunning = false;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel = 0.2,
    endFreq?: number,
    delay = 0,
  ) {
    if (this.muted || this.sfxVolume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainLevel, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playFootstep(mode: 'walk' | 'run' | 'crouch' = 'walk') {
    if (this.muted || this.sfxVolume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = mode === 'run' ? 460 : mode === 'crouch' ? 210 : 320;

    const gain = ctx.createGain();
    const peak = mode === 'run' ? 0.14 : mode === 'crouch' ? 0.04 : 0.085;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.5, 0.08);
  }

  public playDoorToggle(opening: boolean) {
    this.playTone(opening ? 140 : 210, 0.38, 'sawtooth', 0.08, opening ? 240 : 105);
    if (!this.muted && this.sfxVolume > 0.001) {
      const ctx = this.ensureContext();
      if (ctx && this.sfxGain && this.noiseBuffer) {
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(opening ? 650 : 900, now);
        filter.frequency.exponentialRampToValueAtTime(opening ? 1100 : 420, now + 0.35);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        src.connect(filter);
        filter.connect(g);
        g.connect(this.sfxGain);
        src.start(now, 0, 0.44);
      }
    }
  }

  public playGeneratorRestore() {
    this.playTone(72, 0.85, 'sawtooth', 0.14, 240);
    this.playTone(144, 0.75, 'triangle', 0.12, 480, 0.12);
    this.playTone(523.25, 0.25, 'sine', 0.16, 783.99, 0.65);
  }

  public playClick() {
    this.playTone(900, 0.055, 'triangle', 0.12, 620);
  }

  public playSelectStation() {
    this.playTone(440, 0.09, 'sine', 0.14, 660);
    this.playTone(880, 0.12, 'triangle', 0.08, 1020, 0.04);
  }

  public playAllocate() {
    this.playTone(523.25, 0.09, 'triangle', 0.16, 659.25);
    this.playTone(659.25, 0.11, 'sine', 0.16, 783.99, 0.06);
  }

  public playSafeConfirm() {
    this.playTone(523.25, 0.14, 'sine', 0.16);
    this.playTone(659.25, 0.14, 'sine', 0.16, undefined, 0.08);
    this.playTone(783.99, 0.25, 'sine', 0.18, undefined, 0.16);
  }

  public playWarning() {
    this.playTone(320, 0.12, 'sawtooth', 0.14, 240);
    this.playTone(240, 0.14, 'sawtooth', 0.14, 180, 0.11);
  }

  public playUnsafeAlarm() {
    this.playTone(420, 0.18, 'square', 0.12, 220);
    this.playTone(420, 0.18, 'square', 0.12, 220, 0.22);
    this.playTone(180, 0.35, 'sawtooth', 0.16, 110, 0.44);
  }

  public playMissionComplete() {
    this.playTone(392, 0.14, 'triangle', 0.18);
    this.playTone(523.25, 0.14, 'triangle', 0.18, undefined, 0.1);
    this.playTone(659.25, 0.16, 'triangle', 0.2, undefined, 0.2);
    this.playTone(783.99, 0.38, 'sine', 0.22, undefined, 0.31);
  }

  public playBootTick() {
    this.playTone(1180 + Math.random() * 240, 0.025, 'square', 0.05);
  }
}

export const audioEngine = new CyberAudioEngine();

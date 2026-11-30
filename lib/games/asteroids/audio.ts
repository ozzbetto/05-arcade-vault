// ===== lib/games/asteroids/audio.ts — sonido sintetizado con Web Audio (sin archivos) =====

const MASTER_VOLUME = 0.3;

export class AsteroidsAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private thrustGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private muted = false;

  /** Crea/reanuda el AudioContext. Debe llamarse desde un gesto del usuario. */
  unlock() {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;

      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : MASTER_VOLUME;
      this.master.connect(ctx.destination);

      // 1 s de ruido blanco reutilizable (explosiones y propulsor)
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      // Propulsor: ruido en bucle filtrado, silenciado hasta que se propulsa
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 200;
      this.thrustGain = ctx.createGain();
      this.thrustGain.gain.value = 0;
      src.connect(lowpass).connect(this.thrustGain).connect(this.master);
      src.start();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : MASTER_VOLUME,
        this.ctx.currentTime,
        0.02,
      );
    }
  }

  setThrust(on: boolean) {
    if (!this.ctx || !this.thrustGain) return;
    this.thrustGain.gain.setTargetAtTime(
      on ? 0.5 : 0,
      this.ctx.currentTime,
      0.05,
    );
  }

  shoot() {
    this.tone(880, 220, 0.12, "square", 0.25);
  }

  /** size: 1 pequeño, 2 mediano, 3 grande — más grande, más grave y largo. */
  explosion(size: number) {
    this.noiseBurst(0.12 + size * 0.1, 0.4 + size * 0.1, 1800 - size * 450);
  }

  shipDeath() {
    this.noiseBurst(0.9, 0.8, 900);
    this.tone(300, 40, 0.8, "sawtooth", 0.3);
  }

  powerUp() {
    this.tone(500, 1000, 0.15, "triangle", 0.35, 0);
    this.tone(750, 1500, 0.2, "triangle", 0.35, 0.1);
  }

  levelUp() {
    [440, 554, 659, 880].forEach((f, i) =>
      this.tone(f, f, 0.14, "square", 0.25, i * 0.1),
    );
  }

  destroy() {
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
    this.master = null;
    this.thrustGain = null;
    this.noise = null;
  }

  private tone(
    from: number,
    to: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur);
  }

  private noiseBurst(dur: number, vol: number, cutoff: number) {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise || this.muted) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(80, t + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }
}

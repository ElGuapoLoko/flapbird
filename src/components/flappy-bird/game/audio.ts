/**
 * Flappy Bird — Procedural Audio Manager
 * ------------------------------------------------------------------
 * All sound effects are synthesised at runtime with the Web Audio API,
 * so the game ships with **zero audio assets** and runs fully offline.
 *
 * Sound design (faithful to the original):
 *  - flap():  short downward "whoosh" chirp
 *  - score(): bright two-note "ding"
 *  - hit():   harsh noise burst on collision
 *  - die():   descending tone after a hit
 *  - swoosh():soft filtered-noise UI transition
 */

type SoundName = "flap" | "score" | "hit" | "die" | "swoosh";

export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;

  /** Lazily create the AudioContext (browsers require a user gesture). */
  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    // Resume if the browser auto-suspended the context.
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  /** Must be called from within a user-gesture handler to unlock audio. */
  unlock(): void {
    this.ensureContext();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  play(name: SoundName): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    switch (name) {
      case "flap":
        this.flap(ctx);
        break;
      case "score":
        this.score(ctx);
        break;
      case "hit":
        this.hit(ctx);
        break;
      case "die":
        this.die(ctx);
        break;
      case "swoosh":
        this.swoosh(ctx);
        break;
    }
  }

  // ---- individual sounds -------------------------------------------------

  /** Quick downward chirp + a puff of filtered noise. */
  private flap(ctx: AudioContext): void {
    const t = ctx.currentTime;
    // Tone
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.09);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(gain).connect(this.master!);
    osc.start(t);
    osc.stop(t + 0.13);

    // Noise puff
    this.noiseBurst(ctx, 0.09, 0.06, 1400);
  }

  /** Bright two-note "ding". */
  private score(ctx: AudioContext): void {
    const t = ctx.currentTime;
    const notes = [880, 1320];
    notes.forEach((freq, i) => {
      const start = t + i * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.22, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      osc.connect(gain).connect(this.master!);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  }

  /** Harsh noise burst — the collision impact. */
  private hit(ctx: AudioContext): void {
    const t = ctx.currentTime;
    // Low thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.18);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(gain).connect(this.master!);
    osc.start(t);
    osc.stop(t + 0.22);
    // Crunchy noise
    this.noiseBurst(ctx, 0.16, 0.3, 2200);
  }

  /** Descending tone played right after the hit. */
  private die(ctx: AudioContext): void {
    const t = ctx.currentTime + 0.12;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.6);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.2, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    osc.connect(gain).connect(this.master!);
    osc.start(t);
    osc.stop(t + 0.7);
  }

  /** Soft filtered-noise swoosh for menu transitions. */
  private swoosh(ctx: AudioContext): void {
    const t = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(600, t);
    filter.frequency.exponentialRampToValueAtTime(2400, t + 0.25);
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    src.connect(filter).connect(gain).connect(this.master!);
    src.start(t);
    src.stop(t + 0.32);
  }

  /** Helper: short white-noise burst through a lowpass filter. */
  private noiseBurst(
    ctx: AudioContext,
    duration: number,
    volume: number,
    cutoff: number,
  ): void {
    const t = ctx.currentTime;
    const buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * duration),
      ctx.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(gain).connect(this.master!);
    src.start(t);
    src.stop(t + duration);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.master = null;
    }
  }
}

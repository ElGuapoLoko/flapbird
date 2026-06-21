/**
 * Flappy Bird — Game Engine
 * ------------------------------------------------------------------
 * Owns all mutable game state and the requestAnimationFrame loop.
 * Rendering is delegated to the {@link Renderer}; sound to the
 * {@link AudioManager}. The React layer only wires up the canvas,
 * forwards input, and listens for state/score callbacks.
 *
 * Physics are expressed per-60fps-frame and normalised by the real
 * frame delta, so the game feels identical on any refresh rate.
 */

import { AudioManager } from "./audio";
import {
  BIRD_HITBOX_H,
  BIRD_HITBOX_W,
  BIRD_HEIGHT,
  BIRD_WIDTH,
  BIRD_X,
  BEST_SCORE_KEY,
  FLAP_VELOCITY,
  GAME_HEIGHT,
  GAME_WIDTH,
  GRAVITY,
  GROUND_Y,
  MAX_FALL_SPEED,
  PIPE_GAP,
  PIPE_MARGIN_BOTTOM,
  PIPE_MARGIN_TOP,
  PIPE_SPAWN_X,
  PIPE_SPACING,
  PIPE_WIDTH,
  SCROLL_SPEED,
} from "./constants";
import { Renderer } from "./renderer";
import type {
  Bird,
  Cloud,
  EngineCallbacks,
  GameState,
  Pipe,
  RenderState,
} from "./types";

interface InternalState extends RenderState {
  /** monotonically increasing pipe id counter */
  nextPipeId: number;
  /** seconds since hit (drives game-over UI + bird fall) */
  /** gameOverTime is on RenderState */
  /** whether the bird has landed after dying (stops further fall) */
  landed: boolean;
}

export class FlappyBirdEngine {
  private ctx: CanvasRenderingContext2D;
  private renderer: Renderer;
  private rafId: number | null = null;
  private lastTime = 0;
  private running = false;

  private state: InternalState;
  private callbacks: EngineCallbacks;
  private currentGameState: GameState = "ready";

  /** sound manager — React unlocks/enables it from a user gesture */
  readonly audio = new AudioManager();

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: EngineCallbacks = {},
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    this.ctx = ctx;
    this.renderer = new Renderer(ctx);
    this.callbacks = callbacks;
    this.state = this.createInitialState();
    this.applyDpr();
  }

  // ---- lifecycle --------------------------------------------------------

  /** Begin the animation loop. Safe to call once. */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  /** Stop the loop and release the audio context. */
  destroy(): void {
    this.running = false;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.audio.dispose();
  }

  /** Recompute canvas backing-store size for the current DPR. */
  applyDpr(): void {
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 3));
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
    this.ctx.imageSmoothingEnabled = true;
  }

  // ---- public input -----------------------------------------------------

  /** Primary action: flap (or start / restart depending on state). */
  flap(): void {
    const gs = this.currentGameState;
    if (gs === "ready") {
      this.setGameState("playing");
      this.audio.play("swoosh");
      this.applyFlap();
    } else if (gs === "playing") {
      this.applyFlap();
    } else if (gs === "gameover") {
      // require the hint to be visible before allowing restart
      if (this.state.gameOverTime >= 0.7) {
        this.restart();
      }
    }
  }

  /** Hard restart (used by the on-screen button). */
  restart(): void {
    this.state = this.createInitialState();
    this.setGameState("ready");
    this.audio.play("swoosh");
  }

  getBest(): number {
    return this.state.best;
  }

  // ---- loop -------------------------------------------------------------

  private loop = (now: number): void => {
    if (!this.running) return;
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    // Clamp huge deltas (tab switches) so physics don't explode.
    if (dt > 0.05) dt = 0.05;
    const scale = dt * 60; // 1.0 at 60fps
    this.update(scale, dt);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(scale: number, dt: number): void {
    const s = this.state;
    const gs = this.currentGameState;

    // wing animation runs in every state
    s.bird.wingTimer += dt;
    if (s.bird.wingTimer > 0.09) {
      s.bird.wingTimer = 0;
      s.bird.wingFrame = (s.bird.wingFrame + 1) % 3;
    }

    // clouds always drift
    for (const c of s.clouds) {
      c.x -= c.speed * scale;
      if (c.x < -60) {
        c.x = GAME_WIDTH + 40 + Math.random() * 80;
        c.y = 40 + Math.random() * 160;
        c.scale = 0.6 + Math.random() * 0.6;
      }
    }

    if (gs === "ready") {
      s.readyTime += dt;
      // ground + bg scroll, bird gently bobs (handled in renderer)
      s.groundOffset += SCROLL_SPEED * scale;
      s.bgOffset += SCROLL_SPEED * scale;
      this.updateBirdAngle();
      return;
    }

    if (gs === "playing") {
      s.groundOffset += SCROLL_SPEED * scale;
      s.bgOffset += SCROLL_SPEED * scale;

      // bird physics
      s.bird.velocity += GRAVITY * scale;
      if (s.bird.velocity > MAX_FALL_SPEED) s.bird.velocity = MAX_FALL_SPEED;
      s.bird.y += s.bird.velocity * scale;
      this.updateBirdAngle();

      // ceiling clamp (no death, like the original)
      const minY = BIRD_HITBOX_H / 2;
      if (s.bird.y < minY) {
        s.bird.y = minY;
        s.bird.velocity = 0;
      }

      // pipes
      this.updatePipes(scale);

      // collisions
      if (this.checkCollisions()) {
        this.die();
      }
      return;
    }

    // gameover — bird keeps falling to the ground, UI animates in
    if (gs === "gameover") {
      s.gameOverTime += dt;
      s.flash = Math.max(0, s.flash - dt * 2.5);
      if (!s.landed) {
        s.bird.velocity += GRAVITY * scale;
        if (s.bird.velocity > MAX_FALL_SPEED) s.bird.velocity = MAX_FALL_SPEED;
        s.bird.y += s.bird.velocity * scale;
        this.updateBirdAngle();
        const groundLimit = GROUND_Y - BIRD_HITBOX_H / 2;
        if (s.bird.y >= groundLimit) {
          s.bird.y = groundLimit;
          s.bird.velocity = 0;
          s.landed = true;
        }
      }
    }
  }

  private updateBirdAngle(): void {
    this.state.bird.angle = Renderer.angleForVelocity(
      this.state.bird.velocity,
      this.state.bird.angle,
    );
  }

  private updatePipes(scale: number): void {
    const s = this.state;
    for (const p of s.pipes) {
      p.x -= SCROLL_SPEED * scale;
    }
    // remove off-screen
    s.pipes = s.pipes.filter((p) => p.x + PIPE_WIDTH > -2);

    // spawn a new pair when the rightmost pipe has moved far enough left
    // to leave a full PIPE_SPACING gap before the spawn point. When the
    // list is empty (start of a run) spawn the first pipe immediately.
    const spawnThreshold = PIPE_SPAWN_X - PIPE_SPACING;
    const shouldSpawn =
      s.pipes.length === 0 ||
      s.pipes[s.pipes.length - 1].x <= spawnThreshold;
    if (shouldSpawn) {
      const gapTop =
        PIPE_MARGIN_TOP +
        Math.random() * (PIPE_MARGIN_BOTTOM - PIPE_MARGIN_TOP);
      s.pipes.push({
        x: PIPE_SPAWN_X,
        gapTop,
        scored: false,
        id: s.nextPipeId++,
      });
    }

    // scoring — bird centre passes pipe centre
    const birdCx = BIRD_X + BIRD_WIDTH / 2;
    for (const p of s.pipes) {
      if (!p.scored && p.x + PIPE_WIDTH / 2 < birdCx) {
        p.scored = true;
        s.score += 1;
        this.audio.play("score");
        this.callbacks.onScore?.(s.score);
      }
    }
  }

  private checkCollisions(): boolean {
    const s = this.state;
    const bx = BIRD_X + (BIRD_WIDTH - BIRD_HITBOX_W) / 2;
    const by = s.bird.y - BIRD_HITBOX_H / 2;
    const birdRect = { x: bx, y: by, w: BIRD_HITBOX_W, h: BIRD_HITBOX_H };

    // ground
    if (s.bird.y + BIRD_HITBOX_H / 2 >= GROUND_Y) return true;

    for (const p of s.pipes) {
      // skip pipes not yet near the bird (cheap broad-phase)
      if (p.x + PIPE_WIDTH < bx || p.x > bx + BIRD_HITBOX_W) continue;
      const topRect = { x: p.x, y: 0, w: PIPE_WIDTH, h: p.gapTop };
      const bottomRect = {
        x: p.x,
        y: p.gapTop + PIPE_GAP,
        w: PIPE_WIDTH,
        h: GROUND_Y - (p.gapTop + PIPE_GAP),
      };
      if (
        rectsOverlap(birdRect, topRect) ||
        rectsOverlap(birdRect, bottomRect)
      ) {
        return true;
      }
    }
    return false;
  }

  private die(): void {
    const s = this.state;
    this.setGameState("gameover");
    s.flash = 1;
    s.gameOverTime = 0;
    s.landed = s.bird.y + BIRD_HITBOX_H / 2 >= GROUND_Y - 1;
    this.audio.play("hit");
    this.audio.play("die");

    // persist best score
    let isNewBest = false;
    if (s.score > s.best) {
      s.best = s.score;
      isNewBest = true;
      this.saveBest(s.best);
    }
    s.isNewBest = isNewBest;
    this.callbacks.onGameOver?.(s.score, s.best, isNewBest);
  }

  private applyFlap(): void {
    this.state.bird.velocity = FLAP_VELOCITY;
    this.audio.play("flap");
  }

  private setGameState(gs: GameState): void {
    if (this.currentGameState === gs) return;
    this.currentGameState = gs;
    this.callbacks.onStateChange?.(gs);
  }

  // ---- state factories --------------------------------------------------

  private createInitialState(): InternalState {
    const best = this.loadBest();
    return {
      state: "ready",
      bird: {
        y: GAME_HEIGHT / 2 - 40,
        velocity: 0,
        angle: 0,
        wingFrame: 0,
        wingTimer: 0,
      },
      pipes: [],
      score: 0,
      best,
      groundOffset: 0,
      bgOffset: 0,
      clouds: this.createClouds(),
      flash: 0,
      isNewBest: false,
      gameOverTime: 0,
      readyTime: 0,
      nextPipeId: 0,
      landed: false,
    };
  }

  private createClouds(): Cloud[] {
    const clouds: Cloud[] = [];
    for (let i = 0; i < 4; i++) {
      clouds.push({
        x: Math.random() * GAME_WIDTH,
        y: 40 + Math.random() * 160,
        scale: 0.6 + Math.random() * 0.6,
        speed: 0.3 + Math.random() * 0.4,
      });
    }
    return clouds;
  }

  private render(): void {
    // build an immutable view for the renderer
    const s = this.state;
    const view: RenderState = {
      state: this.currentGameState,
      bird: { ...s.bird },
      pipes: s.pipes.map((p) => ({ ...p })),
      score: s.score,
      best: s.best,
      groundOffset: s.groundOffset,
      clouds: s.clouds.map((c) => ({ ...c })),
      bgOffset: s.bgOffset,
      flash: s.flash,
      isNewBest: s.isNewBest,
      gameOverTime: s.gameOverTime,
      readyTime: s.readyTime,
    };
    this.renderer.render(view);
  }

  // ---- persistence ------------------------------------------------------

  private loadBest(): number {
    if (typeof window === "undefined") return 0;
    try {
      const raw = window.localStorage.getItem(BEST_SCORE_KEY);
      const n = raw ? parseInt(raw, 10) : 0;
      return Number.isFinite(n) && n >= 0 ? n : 0;
    } catch {
      return 0;
    }
  }

  private saveBest(value: number): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(BEST_SCORE_KEY, String(value));
    } catch {
      /* ignore quota / privacy errors */
    }
  }
}

// ---- helpers -------------------------------------------------------------

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

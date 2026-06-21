/**
 * Flappy Bird — Type definitions
 */

export type GameState = "ready" | "playing" | "gameover";

export interface Pipe {
  /** Horizontal position of the pipe's left edge. */
  x: number;
  /** Y coordinate of the bottom edge of the top pipe (gap top). */
  gapTop: number;
  /** Whether the bird has already been credited for passing this pipe. */
  scored: boolean;
  /** Unique id (used as React key / debugging). */
  id: number;
}

export interface Bird {
  /** Vertical centre of the bird. */
  y: number;
  /** Vertical velocity (px/frame @ 60fps). */
  velocity: number;
  /** Current rotation in radians. */
  angle: number;
  /** Wing animation frame 0..2. */
  wingFrame: number;
  /** Time accumulator for wing animation. */
  wingTimer: number;
}

export interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

/** Snapshot of everything the renderer needs to draw a single frame. */
export interface RenderState {
  state: GameState;
  bird: Bird;
  pipes: Pipe[];
  score: number;
  best: number;
  /** Ground scroll offset (0..groundTileWidth). */
  groundOffset: number;
  clouds: Cloud[];
  /** Scroll offset of the background city/bush layer. */
  bgOffset: number;
  /** 0..1 flash used when the bird dies (white screen flash). */
  flash: number;
  /** Whether a new best score was achieved this run. */
  isNewBest: boolean;
  /** Elapsed seconds since game-over began (for UI animations). */
  gameOverTime: number;
  /** Elapsed seconds since the run started (for "ready" hint pulsing). */
  readyTime: number;
}

/** Callbacks the engine emits to the React layer. */
export interface EngineCallbacks {
  onStateChange?: (state: GameState) => void;
  onScore?: (score: number) => void;
  onGameOver?: (score: number, best: number, isNewBest: boolean) => void;
}

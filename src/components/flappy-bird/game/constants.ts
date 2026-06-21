/**
 * Flappy Bird — Game Constants
 * ------------------------------------------------------------------
 * Values are tuned to reproduce the feel of the classic Flash/mobile
 * original. The game uses a *logical* resolution of 288x512 (the
 * original asset size) and scales the canvas via CSS / devicePixelRatio.
 *
 * Physics are expressed in "pixels per frame at 60fps". The engine
 * normalises them by the real frame delta so behaviour is identical
 * on 60Hz / 120Hz / 144Hz displays.
 */

/** Original game logical resolution (portrait). */
export const GAME_WIDTH = 288;
export const GAME_HEIGHT = 512;

/** Ground strip height (the tan/brown area at the bottom). */
export const GROUND_HEIGHT = 112;
/** Top of the ground = bottom of the playable sky. */
export const GROUND_Y = GAME_HEIGHT - GROUND_HEIGHT;

// ---------------------------------------------------------------------------
// Bird physics — classic feel
// ---------------------------------------------------------------------------

/** Bird collision box (slightly smaller than the sprite for fairness). */
export const BIRD_WIDTH = 34;
export const BIRD_HEIGHT = 24;
export const BIRD_HITBOX_W = 26;
export const BIRD_HITBOX_H = 18;

/** Horizontal position of the bird (fixed, world scrolls past it). */
export const BIRD_X = 80;

/** Per-frame downward acceleration (px/frame^2 @ 60fps). */
export const GRAVITY = 0.42;
/** Instantaneous upward velocity applied on a flap (px/frame @ 60fps). */
export const FLAP_VELOCITY = -7.6;
/** Maximum fall speed — prevents the bird accelerating forever. */
export const MAX_FALL_SPEED = 12;

// ---------------------------------------------------------------------------
// Pipes
// ---------------------------------------------------------------------------

/** Width of a single pipe column. */
export const PIPE_WIDTH = 52;
/** Vertical gap the bird flies through. */
export const PIPE_GAP = 116;
/** Horizontal distance between successive pipe pairs. */
export const PIPE_SPACING = 170;
/** How far off-screen pipes spawn (so they slide in smoothly). */
export const PIPE_SPAWN_X = GAME_WIDTH + PIPE_WIDTH;
/** Minimum distance from the top that a gap edge may sit. */
export const PIPE_MARGIN_TOP = 60;
/** Maximum top-of-gap position (keeps the gap fully above the ground). */
export const PIPE_MARGIN_BOTTOM = GROUND_Y - PIPE_GAP - 40;
/** Scroll speed of the world (pipes + ground) in px/frame @ 60fps. */
export const SCROLL_SPEED = 2.2;

// ---------------------------------------------------------------------------
// Bird rotation
// ---------------------------------------------------------------------------

/** Angle (radians) the bird tilts up right after a flap. */
export const BIRD_ANGLE_UP = -0.42;
/** Angle (radians) the bird noses down when falling fast. */
export const BIRD_ANGLE_DOWN = Math.PI / 2.2;
/** Velocity at which the bird is considered to be diving. */
export const BIRD_DIVE_VELOCITY = 7;

// ---------------------------------------------------------------------------
// Scoring / medals
// ---------------------------------------------------------------------------

export const MEDAL_THRESHOLDS = {
  bronze: 10,
  silver: 20,
  gold: 30,
  platinum: 40,
} as const;

export type MedalType = keyof typeof MEDAL_THRESHOLDS | null;

/** localStorage key for the persisted best score. */
export const BEST_SCORE_KEY = "flappy-bird:best-score";

/** localStorage key for the sound on/off preference. */
export const SOUND_PREF_KEY = "flappy-bird:sound";

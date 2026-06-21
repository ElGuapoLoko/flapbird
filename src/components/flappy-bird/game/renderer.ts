/**
 * Flappy Bird — Canvas Renderer
 * ------------------------------------------------------------------
 * Every visual is drawn procedurally (no image assets), in the logical
 * 288x512 coordinate space. The engine scales the context by
 * devicePixelRatio, so this code always works in "game pixels".
 */

import {
  BIRD_ANGLE_DOWN,
  BIRD_ANGLE_UP,
  BIRD_DIVE_VELOCITY,
  BIRD_HEIGHT,
  BIRD_HITBOX_H,
  BIRD_HITBOX_W,
  BIRD_WIDTH,
  BIRD_X,
  GAME_HEIGHT,
  GAME_WIDTH,
  GROUND_HEIGHT,
  GROUND_Y,
  MEDAL_THRESHOLDS,
  PIPE_GAP,
  PIPE_WIDTH,
  type MedalType,
} from "./constants";
import type { Bird, Cloud, GameState, Pipe, RenderState } from "./types";

// Classic Flappy Bird palette -------------------------------------------
const SKY_TOP = "#4ec0ca";
const SKY_BOTTOM = "#8ed7e0";
const CLOUD_COLOR = "#e8f6f8";
const BUSH_COLOR = "#5ee270";
const BUSH_DARK = "#3ea83f";
const CITY_COLOR = "#9bd3a4";

const GROUND_SAND = "#ded895";
const GROUND_SAND_DARK = "#c9b773";
const GROUND_GRASS = "#73bf2e";
const GROUND_GRASS_DARK = "#558022";

const PIPE_BODY = "#74bf2e";
const PIPE_BODY_LIGHT = "#9be34a";
const PIPE_BODY_DARK = "#4a7c1f";
const PIPE_OUTLINE = "#3a5e16";

const BIRD_YELLOW = "#f9d549";
const BIRD_YELLOW_DARK = "#e0a92e";
const BIRD_BELLY = "#fff7c4";
const BIRD_WHITE = "#ffffff";
const BIRD_BEAK = "#f86f1c";
const BIRD_BEAK_DARK = "#d44e0c";
const BIRD_OUTLINE = "#543847";

export class Renderer {
  constructor(private ctx: CanvasRenderingContext2D) {}

  render(s: RenderState): void {
    const { ctx } = this;
    ctx.save();
    this.drawSky(s.state);
    this.drawClouds(s.clouds);
    this.drawCityline(s.bgOffset);
    this.drawBushes(s.bgOffset);
    this.drawPipes(s.pipes);
    this.drawGround(s.groundOffset);
    this.drawBird(s.bird, s.state);
    this.drawScore(s.score, s.state);
    if (s.state === "ready") this.drawReady(s.readyTime);
    if (s.state === "gameover") this.drawGameOver(s);
    if (s.flash > 0) this.drawFlash(s.flash);
    ctx.restore();
  }

  // ---- background --------------------------------------------------------

  private drawSky(state: GameState): void {
    const { ctx } = this;
    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    grad.addColorStop(0, SKY_TOP);
    grad.addColorStop(1, SKY_BOTTOM);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, GAME_WIDTH, GROUND_Y);
  }

  private drawClouds(clouds: Cloud[]): void {
    const { ctx } = this;
    ctx.fillStyle = CLOUD_COLOR;
    for (const c of clouds) {
      this.drawCloud(c.x, c.y, c.scale);
    }
  }

  private drawCloud(x: number, y: number, scale: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.arc(16, -4, 18, 0, Math.PI * 2);
    ctx.arc(34, 0, 14, 0, Math.PI * 2);
    ctx.arc(16, 8, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** Distant city silhouette — slow parallax. */
  private drawCityline(offset: number): void {
    const { ctx } = this;
    const baseY = GROUND_Y - 28;
    const tile = 120;
    const startX = -((offset * 0.3) % tile);
    ctx.fillStyle = CITY_COLOR;
    for (let x = startX; x < GAME_WIDTH + tile; x += tile) {
      this.drawBuilding(x, baseY, 26, 28);
      this.drawBuilding(x + 30, baseY, 18, 20);
      this.drawBuilding(x + 56, baseY, 30, 36);
      this.drawBuilding(x + 92, baseY, 20, 22);
    }
  }

  private drawBuilding(x: number, y: number, w: number, h: number): void {
    const { ctx } = this;
    ctx.fillRect(x, y - h, w, h);
    // tiny windows
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    for (let wy = y - h + 4; wy < y - 4; wy += 6) {
      for (let wx = x + 3; wx < x + w - 3; wx += 6) {
        ctx.fillRect(wx, wy, 2, 2);
      }
    }
    ctx.restore();
  }

  /** Bushes sitting on top of the ground. */
  private drawBushes(offset: number): void {
    const { ctx } = this;
    const baseY = GROUND_Y - 2;
    const tile = 56;
    const startX = -((offset * 0.6) % tile);
    ctx.fillStyle = BUSH_COLOR;
    for (let x = startX; x < GAME_WIDTH + tile; x += tile) {
      ctx.beginPath();
      ctx.arc(x + 10, baseY, 12, Math.PI, 0);
      ctx.arc(x + 26, baseY, 14, Math.PI, 0);
      ctx.arc(x + 44, baseY, 10, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillStyle = BUSH_DARK;
    ctx.fillRect(0, baseY, GAME_WIDTH, 4);
  }

  // ---- ground -----------------------------------------------------------

  private drawGround(offset: number): void {
    const { ctx } = this;
    const y = GROUND_Y;
    // grass strip
    ctx.fillStyle = GROUND_GRASS;
    ctx.fillRect(0, y, GAME_WIDTH, 14);
    ctx.fillStyle = GROUND_GRASS_DARK;
    ctx.fillRect(0, y + 12, GAME_WIDTH, 3);
    // sand body
    ctx.fillStyle = GROUND_SAND;
    ctx.fillRect(0, y + 15, GAME_WIDTH, GROUND_HEIGHT - 15);
    // diagonal stripes (scrolling)
    ctx.fillStyle = GROUND_SAND_DARK;
    const stripeW = 12;
    const startX = -((offset % stripeW) + stripeW);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y + 15, GAME_WIDTH, GROUND_HEIGHT - 15);
    ctx.clip();
    for (let x = startX; x < GAME_WIDTH + stripeW; x += stripeW * 2) {
      ctx.beginPath();
      ctx.moveTo(x, y + 15);
      ctx.lineTo(x + stripeW, y + 15);
      ctx.lineTo(x + stripeW - 18, GROUND_Y + GROUND_HEIGHT);
      ctx.lineTo(x - 18, GROUND_Y + GROUND_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- pipes ------------------------------------------------------------

  private drawPipes(pipes: Pipe[]): void {
    for (const p of pipes) {
      this.drawPipe(p);
    }
  }

  private drawPipe(p: Pipe): void {
    const { ctx } = this;
    const capHeight = 26;
    const capOverhang = 4;
    // Top pipe: from 0 to gapTop
    this.drawPipeBody(p.x, 0, PIPE_WIDTH, p.gapTop);
    this.drawPipeCap(
      p.x - capOverhang,
      p.gapTop - capHeight,
      PIPE_WIDTH + capOverhang * 2,
      capHeight,
    );
    // Bottom pipe: from gapTop+GAP to ground
    const bottomY = p.gapTop + PIPE_GAP;
    this.drawPipeCap(
      p.x - capOverhang,
      bottomY,
      PIPE_WIDTH + capOverhang * 2,
      capHeight,
    );
    this.drawPipeBody(p.x, bottomY + capHeight, PIPE_WIDTH, GROUND_Y - (bottomY + capHeight));
  }

  private drawPipeBody(x: number, y: number, w: number, h: number): void {
    const { ctx } = this;
    if (h <= 0) return;
    // base
    ctx.fillStyle = PIPE_BODY;
    ctx.fillRect(x, y, w, h);
    // left highlight
    ctx.fillStyle = PIPE_BODY_LIGHT;
    ctx.fillRect(x + 3, y, 8, h);
    // right shadow
    ctx.fillStyle = PIPE_BODY_DARK;
    ctx.fillRect(x + w - 9, y, 9, h);
    // outline
    ctx.strokeStyle = PIPE_OUTLINE;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y, w - 2, h);
  }

  private drawPipeCap(x: number, y: number, w: number, h: number): void {
    const { ctx } = this;
    ctx.fillStyle = PIPE_BODY;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = PIPE_BODY_LIGHT;
    ctx.fillRect(x + 4, y + 2, 9, h - 4);
    ctx.fillStyle = PIPE_BODY_DARK;
    ctx.fillRect(x + w - 11, y + 2, 9, h - 4);
    ctx.strokeStyle = PIPE_OUTLINE;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }

  // ---- bird -------------------------------------------------------------

  private drawBird(bird: Bird, state: GameState): void {
    const { ctx } = this;
    const cx = BIRD_X + BIRD_WIDTH / 2;
    const cy = bird.y;

    ctx.save();
    ctx.translate(cx, cy);
    // In "ready" state the bird gently bobs up and down.
    if (state === "ready") {
      ctx.translate(0, Math.sin(bird.wingTimer * 6) * 3);
    }
    ctx.rotate(bird.angle);

    const w = BIRD_WIDTH;
    const h = BIRD_HEIGHT;

    // Body (rounded yellow)
    ctx.fillStyle = BIRD_YELLOW;
    this.roundRect(-w / 2, -h / 2, w, h, 10);
    ctx.fill();

    // Belly highlight
    ctx.fillStyle = BIRD_BELLY;
    this.roundRect(-w / 2 + 4, 2, w - 10, h / 2 - 2, 6);
    ctx.fill();

    // Lower body shadow
    ctx.fillStyle = BIRD_YELLOW_DARK;
    ctx.fillRect(-w / 2 + 2, h / 2 - 4, w - 4, 3);

    // Wing — animates between three positions
    const wingY = bird.wingFrame === 0 ? -6 : bird.wingFrame === 1 ? 0 : 5;
    ctx.fillStyle = BIRD_YELLOW_DARK;
    this.roundRect(-w / 2 + 4, wingY - 4, 14, 9, 4);
    ctx.fill();
    ctx.fillStyle = "#fff2b0";
    this.roundRect(-w / 2 + 5, wingY - 3, 11, 4, 2);
    ctx.fill();

    // Eye (white) + pupil
    ctx.fillStyle = BIRD_WHITE;
    ctx.beginPath();
    ctx.arc(w / 2 - 9, -h / 2 + 7, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BIRD_OUTLINE;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = BIRD_OUTLINE;
    ctx.beginPath();
    ctx.arc(w / 2 - 7, -h / 2 + 7, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Beak (orange, two parts)
    ctx.fillStyle = BIRD_BEAK;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 4, -2);
    ctx.lineTo(w / 2 + 7, 0);
    ctx.lineTo(w / 2 - 4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = BIRD_BEAK_DARK;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 4, 4);
    ctx.lineTo(w / 2 + 7, 0);
    ctx.lineTo(w / 2 - 4, 8);
    ctx.closePath();
    ctx.fill();

    // Body outline
    ctx.strokeStyle = BIRD_OUTLINE;
    ctx.lineWidth = 1.5;
    this.roundRect(-w / 2, -h / 2, w, h, 10);
    ctx.stroke();

    ctx.restore();
  }

  /** Public so the engine can compute the fair hit-box if ever needed. */
  static birdHitbox() {
    return { w: BIRD_HITBOX_W, h: BIRD_HITBOX_H };
  }

  /** Compute the bird's tilt angle from its velocity (classic feel). */
  static angleForVelocity(v: number, currentAngle: number): number {
    if (v < 0) {
      // just flapped -> nose up
      return BIRD_ANGLE_UP;
    }
    if (v < BIRD_DIVE_VELOCITY) {
      // gentle descent -> smoothly transition toward dive angle
      const t = v / BIRD_DIVE_VELOCITY;
      return BIRD_ANGLE_UP + (BIRD_ANGLE_DOWN - BIRD_ANGLE_UP) * t * 0.6;
    }
    // diving
    return Math.min(currentAngle + 0.08, BIRD_ANGLE_DOWN);
  }

  // ---- HUD / overlays ---------------------------------------------------

  private drawScore(score: number, state: GameState): void {
    if (state === "ready") return;
    const { ctx } = this;
    const text = String(score);
    ctx.save();
    ctx.font = "bold 44px 'Arial Black', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#3a3a3a";
    ctx.strokeText(text, GAME_WIDTH / 2, 70);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, GAME_WIDTH / 2, 70);
    ctx.restore();
  }

  private drawReady(time: number): void {
    const { ctx } = this;
    // "Get Ready" title
    ctx.save();
    ctx.font = "bold 26px 'Arial Black', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#3a3a3a";
    const title = "Get Ready";
    ctx.strokeText(title, GAME_WIDTH / 2, 120);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(title, GAME_WIDTH / 2, 120);

    // Pulsing "tap" hint
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.globalAlpha = 0.55 + pulse * 0.45;
    ctx.font = "bold 15px system-ui, sans-serif";
    ctx.lineWidth = 4;
    const hint = "TAP / SPACE TO FLAP";
    ctx.strokeText(hint, GAME_WIDTH / 2, 250);
    ctx.fillStyle = "#fff";
    ctx.fillText(hint, GAME_WIDTH / 2, 250);

    // Small pointing hand
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = "#fff";
    this.drawHand(GAME_WIDTH / 2, 285 + pulse * 4);
    ctx.restore();
  }

  private drawHand(x: number, y: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#fff";
    // pointing finger
    this.roundRect(-3, -10, 6, 14, 3);
    ctx.fill();
    // palm
    this.roundRect(-9, 2, 18, 9, 4);
    ctx.fill();
    ctx.restore();
  }

  private drawGameOver(s: RenderState): void {
    const { ctx } = this;
    // Dim overlay (fades in)
    const fade = Math.min(s.gameOverTime / 0.4, 1);
    ctx.save();
    ctx.fillStyle = `rgba(0,0,0,${0.35 * fade})`;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // "Game Over" title drops in
    const titleY = 120 + (1 - fade) * -30;
    ctx.font = "bold 34px 'Arial Black', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#3a3a3a";
    ctx.strokeText("Game Over", GAME_WIDTH / 2, titleY);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("Game Over", GAME_WIDTH / 2, titleY);

    // Scoreboard panel slides up slightly after
    const panelAlpha = Math.min(Math.max((s.gameOverTime - 0.25) / 0.35, 0), 1);
    if (panelAlpha > 0) {
      ctx.globalAlpha = panelAlpha;
      const panelY = 180 + (1 - panelAlpha) * 16;
      this.drawScoreboard(GAME_WIDTH / 2, panelY, s);
    }

    // Tap-to-restart hint pulses in last
    const hintAlpha = Math.min(Math.max((s.gameOverTime - 0.7) / 0.4, 0), 1);
    if (hintAlpha > 0) {
      ctx.globalAlpha = hintAlpha;
      const pulse = 0.6 + 0.4 * Math.sin(s.gameOverTime * 4);
      ctx.globalAlpha = hintAlpha * pulse;
      ctx.font = "bold 16px system-ui, sans-serif";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#3a3a3a";
      ctx.strokeText("TAP TO RESTART", GAME_WIDTH / 2, 440);
      ctx.fillStyle = "#fff";
      ctx.fillText("TAP TO RESTART", GAME_WIDTH / 2, 440);
    }
    ctx.restore();
  }

  private drawScoreboard(cx: number, y: number, s: RenderState): void {
    const { ctx } = this;
    const w = 226;
    const h = 116;
    const x = cx - w / 2;
    ctx.save();
    // panel
    ctx.fillStyle = "#ded895";
    this.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = "#5a4a2a";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Medal
    const medal = this.medalFor(s.score);
    this.drawMedal(x + 42, y + 58, medal);

    // "SCORE" + value
    ctx.fillStyle = "#e07a1f";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("SCORE", x + 92, y + 32);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 22px 'Arial Black', system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(String(s.score), x + w - 16, y + 48);

    // "BEST" + value
    ctx.fillStyle = "#e07a1f";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("BEST", x + 92, y + 72);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 22px 'Arial Black', system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(String(s.best), x + w - 16, y + 92);

    // "NEW" badge if applicable
    if (s.isNewBest) {
      ctx.save();
      ctx.translate(x + 92, y + 86);
      ctx.rotate(-0.12);
      ctx.fillStyle = "#e74c3c";
      this.roundRect(0, -9, 34, 16, 4);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("NEW", 17, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  private medalFor(score: number): MedalType {
    if (score >= MEDAL_THRESHOLDS.platinum) return "platinum";
    if (score >= MEDAL_THRESHOLDS.gold) return "gold";
    if (score >= MEDAL_THRESHOLDS.silver) return "silver";
    if (score >= MEDAL_THRESHOLDS.bronze) return "bronze";
    return null;
  }

  private drawMedal(cx: number, cy: number, medal: MedalType): void {
    const { ctx } = this;
    if (!medal) {
      // empty slot
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const colors: Record<Exclude<MedalType, null>, [string, string]> = {
      bronze: ["#cd7f32", "#8a4b16"],
      silver: ["#c0c0c0", "#7d7d7d"],
      gold: ["#ffd24a", "#c79100"],
      platinum: ["#9fe8ff", "#3aa6c9"],
    };
    const [light, dark] = colors[medal];
    // outer ring
    ctx.fillStyle = "#b08a3a";
    ctx.beginPath();
    ctx.arc(cx, cy, 25, 0, Math.PI * 2);
    ctx.fill();
    // medal face
    const grad = ctx.createRadialGradient(cx - 6, cy - 6, 4, cx, cy, 22);
    grad.addColorStop(0, light);
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 21, 0, Math.PI * 2);
    ctx.fill();
    // star icon
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    this.drawStar(cx, cy, 5, 9, 4);
  }

  private drawStar(
    cx: number,
    cy: number,
    spikes: number,
    outer: number,
    inner: number,
  ): void {
    const { ctx } = this;
    let rot = -Math.PI / 2;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
    for (let i = 0; i < spikes; i++) {
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * inner, cy + Math.sin(rot) * inner);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer);
    }
    ctx.closePath();
    ctx.fill();
  }

  private drawFlash(intensity: number): void {
    const { ctx } = this;
    ctx.fillStyle = `rgba(255,255,255,${Math.min(intensity, 1)})`;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  }

  // ---- utility ----------------------------------------------------------

  private roundRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ): void {
    const { ctx } = this;
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}

"use client";

/**
 * Flappy Bird — React wrapper
 * ------------------------------------------------------------------
 * Hosts the canvas, wires up input (keyboard / mouse / touch), manages
 * the sound preference, and renders the surrounding page chrome
 * (title, best-score badge, controls, sticky footer).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, RotateCcw, Bird } from "lucide-react";
import { FlappyBirdEngine } from "./game/engine";
import {
  GAME_HEIGHT,
  GAME_WIDTH,
  SOUND_PREF_KEY,
} from "./game/constants";
import type { GameState } from "./game/types";

export default function FlappyBirdGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FlappyBirdEngine | null>(null);
  const [gameState, setGameState] = useState<GameState>("ready");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [isNewBest, setIsNewBest] = useState(false);

  // ---- engine setup ---------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // backing-store size = logical * dpr (CSS scales the element)
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 3));
    canvas.width = Math.round(GAME_WIDTH * dpr);
    canvas.height = Math.round(GAME_HEIGHT * dpr);

    // load persisted sound preference
    let initialSound = true;
    try {
      const raw = window.localStorage.getItem(SOUND_PREF_KEY);
      if (raw !== null) initialSound = raw === "1";
    } catch {
      /* ignore */
    }

    const engine = new FlappyBirdEngine(canvas, {
      onStateChange: (s) => {
        setGameState(s);
        // reset transient run display whenever a fresh run begins
        if (s === "ready") {
          setScore(0);
          setIsNewBest(false);
        }
      },
      onScore: (n) => setScore(n),
      onGameOver: (_s, b, newBest) => {
        setBest(b);
        setIsNewBest(newBest);
      },
    });
    engine.audio.setEnabled(initialSound);
    engineRef.current = engine;
    setBest(engine.getBest());
    setSoundOn(initialSound);

    engine.start();

    // keep backing store in sync if DPR changes (display swap, zoom)
    const onResize = () => {
      const next = Math.max(1, Math.min(window.devicePixelRatio || 1, 3));
      if (next !== dpr) {
        canvas.width = Math.round(GAME_WIDTH * next);
        canvas.height = Math.round(GAME_HEIGHT * next);
      }
      engine.applyDpr();
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // ---- input ----------------------------------------------------------
  const handleFlap = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.unlock();
    engine.flap();
  }, []);

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        handleFlap();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleFlap]);

  // ---- sound toggle ---------------------------------------------------
  const toggleSound = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.unlock();
    const next = !engine.audio.isEnabled();
    engine.audio.setEnabled(next);
    setSoundOn(next);
    try {
      window.localStorage.setItem(SOUND_PREF_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, []);

  const handleRestart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.unlock();
    engine.restart();
    setIsNewBest(false);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-stone-900 via-stone-900 to-stone-950 text-stone-100">
      {/* Header -------------------------------------------------------- */}
      <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-yellow-400 text-stone-900 shadow-lg shadow-yellow-400/20">
            <Bird className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <h1 className="text-lg font-extrabold tracking-tight sm:text-xl">
              Flappy Bird
            </h1>
            <p className="text-[11px] text-stone-400">
              Fiel recriação do clássico
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1 rounded-lg bg-stone-800/80 px-3 py-1.5 text-sm font-semibold sm:flex">
            <span className="text-stone-400">Recorde</span>
            <span className="text-yellow-400">{best}</span>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundOn ? "Desligar som" : "Ligar som"}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-stone-800/80 transition hover:bg-stone-700 active:scale-95"
          >
            {soundOn ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 text-stone-500" />
            )}
          </button>
        </div>
      </header>

      {/* Main game area ----------------------------------------------- */}
      <main className="flex flex-1 items-center justify-center px-4 py-2 sm:py-4">
        <div className="flex w-full max-w-sm flex-col items-center gap-3">
          <div className="relative w-full">
            {/* canvas wrapper keeps the 288:512 aspect ratio and fits the viewport */}
            <div
              className="relative mx-auto aspect-[288/512] w-full max-w-[min(90vw,420px)]"
              style={{ maxHeight: "70vh" }}
            >
              <canvas
                ref={canvasRef}
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleFlap();
                }}
                className="h-full w-full touch-none rounded-xl shadow-2xl shadow-black/50 ring-1 ring-black/40"
                style={{ imageRendering: "auto" }}
                aria-label="Flappy Bird game canvas"
                role="img"
              />
              {/* "NEW BEST" toast overlay */}
              {gameState === "gameover" && isNewBest && (
                <div className="pointer-events-none absolute left-1/2 top-[58%] -translate-x-1/2 animate-pulse rounded-full bg-yellow-400 px-3 py-1 text-xs font-bold text-stone-900 shadow-lg">
                  Novo recorde!
                </div>
              )}
            </div>
          </div>

          {/* Control bar */}
          <div className="flex w-full max-w-[min(90vw,420px)] items-center justify-between gap-2">
            <div className="flex items-center gap-2 rounded-lg bg-stone-800/70 px-3 py-2 text-xs text-stone-300">
              <kbd className="rounded bg-stone-700 px-1.5 py-0.5 font-mono text-[10px] text-stone-100">
                Espaço
              </kbd>
              <span className="text-stone-500">/</span>
              <span>clique</span>
              <span className="text-stone-500">/</span>
              <span>toque</span>
            </div>
            <button
              type="button"
              onClick={handleRestart}
              className="flex items-center gap-1.5 rounded-lg bg-yellow-400 px-3 py-2 text-xs font-bold text-stone-900 transition hover:bg-yellow-300 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar
            </button>
          </div>

          {/* Status row */}
          <div className="flex w-full max-w-[min(90vw,420px)] items-center justify-center gap-6 text-center text-sm sm:hidden">
            <div>
              <div className="text-[10px] uppercase tracking-wide text-stone-500">
                Pontos
              </div>
              <div className="text-lg font-bold text-white">{score}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wide text-stone-500">
                Recorde
              </div>
              <div className="text-lg font-bold text-yellow-400">{best}</div>
            </div>
          </div>
        </div>
      </main>

      {/* Sticky footer ------------------------------------------------- */}
      <footer className="mt-auto border-t border-stone-800/80 bg-stone-950/60 px-4 py-3 text-center text-xs text-stone-400 backdrop-blur">
        <p>
          Construído com Next.js + TypeScript + Canvas. Física, áudio e
          gráficos 100% procedurais — sem assets externos.
        </p>
      </footer>
    </div>
  );
}

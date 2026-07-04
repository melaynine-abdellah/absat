"use client";
import { useEffect, useRef, useState } from "react";
import {
  ChevronFirst,
  ChevronLast,
  Maximize,
  Minimize,
  Pause,
  Play,
  SkipBack,
  SkipForward
} from "lucide-react";
import useStore from "../store/use-store";
import { useCurrentPlayerFrame } from "../hooks/use-current-frame";

/**
 * Preview transport overlay (CapCut-style): centred play cluster with
 * frame-step + skip-to-edge, a frame counter (current / total), and a
 * fullscreen toggle. All wired to the real Remotion PlayerRef.
 */
export default function PreviewControls() {
  const { playerRef, duration, fps } = useStore();
  const currentFrame = useCurrentPlayerFrame(playerRef);
  const [playing, setPlaying] = useState(false);
  const [isFs, setIsFs] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const totalFrames = Math.max(Math.round((duration / 1000) * fps), 1);

  useEffect(() => {
    const p = playerRef?.current;
    if (!p) return;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onFs = () => setIsFs(p.isFullscreen?.() ?? false);
    p.addEventListener("play", onPlay);
    p.addEventListener("pause", onPause);
    p.addEventListener("fullscreenchange", onFs);
    return () => {
      p.removeEventListener("play", onPlay);
      p.removeEventListener("pause", onPause);
      p.removeEventListener("fullscreenchange", onFs);
    };
  }, [playerRef]);

  const p = () => playerRef?.current;
  const togglePlay = () => {
    const pl = p();
    if (!pl) return;
    pl.isPlaying() ? pl.pause() : pl.play();
  };
  const step = (delta: number) => {
    const pl = p();
    if (!pl) return;
    pl.pause();
    const next = Math.min(Math.max(pl.getCurrentFrame() + delta, 0), totalFrames - 1);
    pl.seekTo(next);
  };
  const skipTo = (frame: number) => {
    const pl = p();
    if (!pl) return;
    pl.pause();
    pl.seekTo(Math.min(Math.max(frame, 0), totalFrames - 1));
  };
  const toggleFs = () => {
    const pl = p();
    if (!pl) return;
    try {
      pl.isFullscreen?.() ? pl.exitFullscreen?.() : pl.requestFullscreen?.();
    } catch {
      /* fullscreen not permitted — ignore */
    }
  };

  const btn =
    "grid h-8 w-8 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white";

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-x-0 bottom-3 z-[120] flex items-center justify-center px-4"
    >
      <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/10 bg-black/55 px-2 py-1.5 backdrop-blur-md">
        <button onClick={() => skipTo(0)} className={btn} aria-label="Skip to start">
          <SkipBack className="h-4 w-4" />
        </button>
        <button onClick={() => step(-1)} className={btn} aria-label="Previous frame">
          <ChevronFirst className="h-4 w-4" />
        </button>
        <button
          onClick={togglePlay}
          aria-label={playing ? "Pause" : "Play"}
          className="ve-glow mx-0.5 grid h-9 w-9 place-items-center rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] transition-transform hover:scale-105"
        >
          {playing ? (
            <Pause className="h-4 w-4 fill-current" />
          ) : (
            <Play className="h-4 w-4 fill-current" />
          )}
        </button>
        <button onClick={() => step(1)} className={btn} aria-label="Next frame">
          <ChevronLast className="h-4 w-4" />
        </button>
        <button
          onClick={() => skipTo(totalFrames - 1)}
          className={btn}
          aria-label="Skip to end"
        >
          <SkipForward className="h-4 w-4" />
        </button>

        <div className="mx-1.5 h-4 w-px bg-white/15" />

        <span className="px-1 text-[11px] font-medium tabular-nums text-white/70">
          {currentFrame}
          <span className="text-white/35"> / {totalFrames}</span>
        </span>

        <button onClick={toggleFs} className={btn} aria-label="Toggle fullscreen">
          {isFs ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import useStore from "../store/use-store";

/**
 * Master preview volume fader (the vertical bar from the reference). Real
 * Remotion PlayerRef control: setVolume / getVolume / mute / unmute.
 * Drag the track to set level; click the icon to mute/unmute.
 */
export default function VolumeFader() {
  const { playerRef } = useStore();
  const [volume, setVol] = useState(1); // 0..1
  const [muted, setMuted] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);

  // Sync initial state from the player once it exists.
  useEffect(() => {
    const p = playerRef?.current;
    if (!p) return;
    try {
      setVol(p.getVolume?.() ?? 1);
      setMuted(p.isMuted?.() ?? false);
    } catch {
      /* player not ready */
    }
  }, [playerRef]);

  const apply = useCallback(
    (v: number) => {
      const clamped = Math.min(Math.max(v, 0), 1);
      setVol(clamped);
      const p = playerRef?.current;
      if (!p) return;
      p.setVolume?.(clamped);
      if (clamped === 0) {
        p.mute?.();
        setMuted(true);
      } else if (muted) {
        p.unmute?.();
        setMuted(false);
      }
    },
    [playerRef, muted]
  );

  const toggleMute = () => {
    const p = playerRef?.current;
    if (!p) return;
    if (muted) {
      p.unmute?.();
      setMuted(false);
    } else {
      p.mute?.();
      setMuted(true);
    }
  };

  const setFromPointer = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = 1 - (clientY - rect.top) / rect.height;
    apply(ratio);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setFromPointer(e.clientY);
    const move = (ev: PointerEvent) => setFromPointer(ev.clientY);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const fill = muted ? 0 : Math.round(volume * 100);

  return (
    <div className="pointer-events-auto absolute left-3 top-1/2 z-[120] flex -translate-y-1/2 flex-col items-center gap-2">
      <div
        ref={trackRef}
        onPointerDown={onPointerDown}
        title={`Volume ${fill}%`}
        className="relative h-32 w-2 cursor-pointer rounded-full bg-white/12"
      >
        {/* Level fill — green→yellow gradient like the reference meter */}
        <div
          className="absolute bottom-0 left-0 w-full rounded-full"
          style={{
            height: `${fill}%`,
            background: "linear-gradient(to top, #22c55e, #a3e635, #facc15)"
          }}
        />
        {/* Thumb */}
        <div
          className="absolute left-1/2 h-3 w-3 -translate-x-1/2 translate-y-1/2 rounded-full bg-white shadow"
          style={{ bottom: `${fill}%` }}
        />
      </div>
      <button
        onClick={toggleMute}
        aria-label={muted ? "Unmute" : "Mute"}
        className="grid h-7 w-7 place-items-center rounded-lg bg-black/45 text-white/80 backdrop-blur-md transition-colors hover:text-white"
      >
        {muted || fill === 0 ? (
          <VolumeX className="h-3.5 w-3.5" />
        ) : (
          <Volume2 className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
}

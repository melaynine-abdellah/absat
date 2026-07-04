import { Button } from "@editor/components/ui/button";
import { dispatch } from "@designcombo/events";
import { TIMELINE_SCALE_CHANGED } from "@designcombo/state";
import { frameToTimeString, timeToString } from "../utils/time";
import useStore from "../store/use-store";
import { Clock3, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import {
  getFitZoomLevel,
  getNextZoomLevel,
  getPreviousZoomLevel,
  getZoomByIndex
} from "../utils/timeline";
import { useCurrentPlayerFrame } from "../hooks/use-current-frame";
import { Slider } from "@editor/components/ui/slider";
import { useEffect, useState } from "react";
import useUpdateAnsestors from "../hooks/use-update-ansestors";
import { ITimelineScaleState } from "@designcombo/types";
import { useTimelineOffsetX } from "../hooks/use-timeline-offset";

/**
 * Slim ruler-bar above the tracks. Transport lives on the preview overlay and
 * clip actions on the bottom toolbar, so this only carries the time readout +
 * zoom. Keeps #timeline-header (canvas width source) and #video-current-time.
 */
const Header = () => {
  const [playing, setPlaying] = useState(false);
  const { duration, fps, scale, playerRef } = useStore();
  // Ancestor playback sync still needs the play/pause state.
  useUpdateAnsestors({ playing, playerRef });

  const currentFrame = useCurrentPlayerFrame(playerRef);

  const changeScale = (scale: ITimelineScaleState) => {
    dispatch(TIMELINE_SCALE_CHANGED, {
      payload: {
        scale
      }
    });
  };

  useEffect(() => {
    const p = playerRef?.current;
    if (!p) return;
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    p.addEventListener("play", onPlay);
    p.addEventListener("pause", onPause);
    return () => {
      p.removeEventListener("play", onPlay);
      p.removeEventListener("pause", onPause);
    };
  }, [playerRef]);

  return (
    <div
      id="timeline-header"
      className="border-b border-border/70"
      style={{
        position: "relative",
        height: "50px",
        flex: "none"
      }}
    >
      <div
        style={{
          position: "absolute",
          height: 50,
          width: "100%",
          display: "flex",
          alignItems: "center"
        }}
      >
        <div
          style={{
            height: 36,
            width: "100%",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            alignItems: "center"
          }}
        >
          {/* ── Time readout ─────────────────────────────────────────── */}
          <div className="flex items-center gap-1.5 px-3 text-xs tabular-nums">
            <Clock3 className="h-3.5 w-3.5 text-muted-foreground" />
            <span
              className="font-medium text-foreground"
              data-current-time={currentFrame / fps}
              id="video-current-time"
            >
              {frameToTimeString({ frame: currentFrame }, { fps })}
            </span>
            <span className="text-muted-foreground/50">/</span>
            <span className="text-muted-foreground">
              {timeToString({ time: duration })}
            </span>
          </div>

          <ZoomControl
            scale={scale}
            onChangeTimelineScale={changeScale}
            duration={duration}
          />
        </div>
      </div>
    </div>
  );
};

const ZoomControl = ({
  scale,
  onChangeTimelineScale,
  duration
}: {
  scale: ITimelineScaleState;
  onChangeTimelineScale: (scale: ITimelineScaleState) => void;
  duration: number;
}) => {
  const [localValue, setLocalValue] = useState(scale.index);
  const timelineOffsetX = useTimelineOffsetX();

  useEffect(() => {
    setLocalValue(scale.index);
  }, [scale.index]);

  const onZoomOutClick = () => {
    const previousZoom = getPreviousZoomLevel(scale);
    onChangeTimelineScale(previousZoom);
  };

  const onZoomInClick = () => {
    const nextZoom = getNextZoomLevel(scale);
    onChangeTimelineScale(nextZoom);
  };

  const onZoomFitClick = () => {
    const fitZoom = getFitZoomLevel(duration, scale.zoom, timelineOffsetX);
    onChangeTimelineScale(fitZoom);
  };

  return (
    <div className="flex items-center justify-end">
      <div className="flex items-center gap-0.5 pl-4 pr-2">
        <Button
          size={"icon"}
          variant={"ghost"}
          className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
          onClick={onZoomOutClick}
          aria-label="Zoom out"
        >
          <ZoomOut size={15} />
        </Button>
        <Slider
          className="hidden w-28 lg:flex"
          value={[localValue]}
          min={0}
          max={12}
          step={1}
          onValueChange={(e) => {
            setLocalValue(e[0]); // Update local state
          }}
          onValueCommit={() => {
            const zoom = getZoomByIndex(localValue);
            onChangeTimelineScale(zoom); // Propagate value to parent when user commits change
          }}
        />
        <Button
          size={"icon"}
          variant={"ghost"}
          className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
          onClick={onZoomInClick}
          aria-label="Zoom in"
        >
          <ZoomIn size={15} />
        </Button>
        <Button
          onClick={onZoomFitClick}
          variant={"ghost"}
          size={"icon"}
          className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
          aria-label="Fit timeline"
        >
          <Maximize2 size={14} />
        </Button>
      </div>
    </div>
  );
};

export default Header;

"use client";
import { useMemo, useState } from "react";
import type StateManager from "@designcombo/state";
import { dispatch } from "@designcombo/events";
import { EDIT_OBJECT, LAYER_DELETE } from "@designcombo/state";
import {
  Captions,
  Film,
  Image as ImageIcon,
  Music,
  Trash2,
  Type,
  Volume2,
  VolumeX
} from "lucide-react";
import type { ITrackItem } from "@designcombo/types";
import useStore from "../store/use-store";
import { cn } from "@editor/lib/utils";

/**
 * Layers panel (left of the timeline tracks, CapCut-style). Lists every track
 * item; click to select, plus real per-layer actions the engine supports:
 * mute (EDIT_OBJECT volume) for audio/video and delete (LAYER_DELETE).
 * Selection goes through the StateManager exactly like canvas selection.
 */

const TYPE_META: Record<
  string,
  { icon: typeof Type; label: string; color: string }
> = {
  video: { icon: Film, label: "Video", color: "#4BA6DC" },
  image: { icon: ImageIcon, label: "Photo", color: "#7CC4EA" },
  audio: { icon: Music, label: "Audio", color: "#8B7CF0" },
  text: { icon: Type, label: "Text", color: "#F0B45A" },
  caption: { icon: Captions, label: "Caption", color: "#5AD1A0" }
};

const itemName = (item: ITrackItem) => {
  if (item.name) return item.name;
  const text = (item.details as any)?.text;
  if (item.type === "text" && text) {
    const t = String(text).trim();
    return t.length > 22 ? t.slice(0, 22) + "…" : t;
  }
  const src = (item.details as any)?.src as string | undefined;
  if (src) {
    try {
      const n = decodeURIComponent(src.split("/").pop()?.split("?")[0] ?? "");
      if (n) return n.length > 22 ? n.slice(0, 22) + "…" : n;
    } catch {
      /* fall through */
    }
  }
  return TYPE_META[item.type]?.label ?? item.type;
};

export default function LayersPanel({
  stateManager
}: {
  stateManager: StateManager;
}) {
  const { tracks, trackItemsMap, activeIds } = useStore();
  // Remember pre-mute volume so unmute can restore it.
  const [prevVol, setPrevVol] = useState<Record<string, number>>({});

  const rows = useMemo(() => {
    const ordered: ITrackItem[] = [];
    // Tracks render bottom-up in the canvas; show top track first here.
    [...tracks].reverse().forEach((track) => {
      track.items.forEach((id) => {
        const it = trackItemsMap[id];
        if (it && TYPE_META[it.type]) ordered.push(it);
      });
    });
    // Fallback: any items not attached to a listed track.
    if (ordered.length === 0) {
      Object.values(trackItemsMap).forEach((it) => {
        if (TYPE_META[it.type]) ordered.push(it);
      });
    }
    return ordered;
  }, [tracks, trackItemsMap]);

  const select = (id: string) => {
    stateManager.updateState(
      { activeIds: [id] },
      { updateHistory: false, kind: "layer:selection" }
    );
  };

  const toggleMute = (item: ITrackItem) => {
    const cur = Number((item.details as any)?.volume ?? 100);
    const next = cur > 0 ? 0 : prevVol[item.id] ?? 100;
    if (cur > 0) setPrevVol((p) => ({ ...p, [item.id]: cur }));
    dispatch(EDIT_OBJECT, {
      payload: { [item.id]: { details: { volume: next } } }
    });
  };

  const remove = (id: string) => {
    dispatch(LAYER_DELETE, { payload: { trackItemIds: [id] } });
  };

  return (
    <div className="flex h-full w-[188px] shrink-0 flex-col border-r border-border/70 bg-card/60">
      <div className="flex h-[50px] shrink-0 items-center border-b border-border/70 px-3">
        <span className="text-xs font-semibold text-foreground">Layers</span>
        <span className="ml-2 text-[10px] text-muted-foreground">{rows.length}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {rows.length === 0 ? (
          <p className="px-3 py-6 text-center text-[11px] text-muted-foreground">
            No layers yet
          </p>
        ) : (
          rows.map((item) => {
            const meta = TYPE_META[item.type] ?? TYPE_META.video;
            const Icon = meta.icon;
            const selected = activeIds.includes(item.id);
            const canMute = item.type === "video" || item.type === "audio";
            const muted = Number((item.details as any)?.volume ?? 100) === 0;
            return (
              <div
                key={item.id}
                onClick={() => select(item.id)}
                className={cn(
                  "group mx-1.5 mb-1 flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors",
                  selected ? "bg-[rgba(75,166,220,0.14)]" : "hover:bg-accent"
                )}
              >
                <span
                  className="h-6 w-1 shrink-0 rounded-full"
                  style={{ background: meta.color }}
                />
                <span
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-secondary"
                  style={{ color: meta.color }}
                >
                  <Icon className="h-3 w-3" />
                </span>
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate text-[11px]",
                    selected
                      ? "font-medium text-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  {itemName(item)}
                </span>
                {canMute && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleMute(item);
                    }}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
                    aria-label={muted ? "Unmute" : "Mute"}
                  >
                    {muted ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(item.id);
                  }}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                  aria-label="Delete layer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

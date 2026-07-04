"use client";
import { dispatch } from "@designcombo/events";
import {
  ACTIVE_SPLIT,
  ADD_AUDIO,
  EDIT_OBJECT,
  HISTORY_REDO,
  HISTORY_UNDO,
  LAYER_CLONE,
  LAYER_DELETE
} from "@designcombo/state";
import { generateId } from "@designcombo/timeline";
import {
  AudioLines,
  Copy,
  Redo2,
  Scissors,
  Trash2,
  Undo2
} from "lucide-react";
import useStore from "../store/use-store";
import { getCurrentTime } from "../utils/time";
import { cn } from "@editor/lib/utils";

/**
 * Bottom timeline action bar (CapCut-style): history + clip actions wired to
 * the events the engine actually implements. "Detach Audio" extracts the
 * selected video's audio into a new audio layer and mutes the source.
 */
export default function TimelineToolbar() {
  const { activeIds, trackItemsMap } = useStore();
  const hasSel = activeIds.length > 0;
  const selected = hasSel ? trackItemsMap[activeIds[0]] : null;
  const canDetach = selected?.type === "video";

  const split = () =>
    dispatch(ACTIVE_SPLIT, { payload: {}, options: { time: getCurrentTime() } });
  const duplicate = () => dispatch(LAYER_CLONE);
  const remove = () => dispatch(LAYER_DELETE);
  const undo = () => dispatch(HISTORY_UNDO);
  const redo = () => dispatch(HISTORY_REDO);

  const detachAudio = () => {
    if (!selected || selected.type !== "video") return;
    const src = (selected.details as any)?.src;
    if (!src) return;
    // Add the video's audio as its own track, aligned to the same span…
    dispatch(ADD_AUDIO, {
      payload: {
        id: generateId(),
        type: "audio",
        display: { ...selected.display },
        trim: selected.trim ? { ...selected.trim } : undefined,
        details: { src, volume: 100 },
        metadata: {}
      },
      options: {}
    });
    // …and mute the original video so audio isn't doubled.
    dispatch(EDIT_OBJECT, {
      payload: { [selected.id]: { details: { volume: 0 } } }
    });
  };

  const TextAction = ({
    onClick,
    disabled,
    icon: Icon,
    children,
    danger
  }: {
    onClick: () => void;
    disabled?: boolean;
    icon: typeof Scissors;
    children: React.ReactNode;
    danger?: boolean;
  }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-35",
        danger
          ? "text-muted-foreground hover:bg-accent hover:text-destructive"
          : "text-muted-foreground hover:bg-accent hover:text-foreground"
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      <span className="hidden sm:block">{children}</span>
    </button>
  );

  const IconBtn = ({
    onClick,
    disabled,
    icon: Icon,
    label
  }: {
    onClick: () => void;
    disabled?: boolean;
    icon: typeof Undo2;
    label: string;
  }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-35"
    >
      <Icon className="h-4 w-4" />
    </button>
  );

  return (
    <div className="flex h-12 shrink-0 items-center gap-1 border-t border-border/70 px-2">
      <IconBtn onClick={undo} icon={Undo2} label="Undo" />
      <IconBtn onClick={redo} icon={Redo2} label="Redo" />
      <IconBtn onClick={remove} disabled={!hasSel} icon={Trash2} label="Delete" />

      <div className="mx-1 h-5 w-px bg-border" />

      <div className="ml-auto flex items-center gap-0.5">
        <TextAction onClick={split} disabled={!hasSel} icon={Scissors}>
          Split
        </TextAction>
        <TextAction onClick={duplicate} disabled={!hasSel} icon={Copy}>
          Duplicate
        </TextAction>
        <TextAction onClick={detachAudio} disabled={!canDetach} icon={AudioLines}>
          Detach Audio
        </TextAction>
        <TextAction onClick={remove} disabled={!hasSel} icon={Trash2} danger>
          Delete
        </TextAction>
      </div>
    </div>
  );
}

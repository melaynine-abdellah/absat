"use client";
import { dispatch } from "@designcombo/events";
import { DESIGN_RESIZE } from "@designcombo/state";
import { Check, Clapperboard, Clock3, Gauge } from "lucide-react";
import { cn } from "@editor/lib/utils";
import useStore from "./store/use-store";
import {
  useDownloadState,
  type ExportQuality,
} from "./store/use-download-state";
import { ScrollArea } from "@editor/components/ui/scroll-area";

/**
 * Project panel — shown in the right properties card when nothing is
 * selected. Format presets, export quality and scene info.
 */

export const FORMAT_PRESETS = [
  { name: "16:9", width: 1920, height: 1080, hint: "YouTube" },
  { name: "9:16", width: 1080, height: 1920, hint: "Reels · TikTok" },
  { name: "1:1", width: 1080, height: 1080, hint: "Square post" },
  { name: "4:3", width: 1440, height: 1080, hint: "Classic TV" },
  { name: "3:4", width: 1080, height: 1440, hint: "Portrait post" },
] as const;

const QUALITIES: { id: ExportQuality; label: string; hint: string }[] = [
  { id: "720p", label: "720p", hint: "Fast" },
  { id: "1080p", label: "1080p", hint: "Standard" },
  { id: "4k", label: "4K", hint: "Ultra" },
];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </p>
  );
}

function formatDuration(ms: number) {
  if (!ms || !isFinite(ms)) return "0:00";
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function ProjectPanel() {
  const { size, duration, fps } = useStore();
  const { quality, actions } = useDownloadState();

  const activeFormat = FORMAT_PRESETS.find(
    (p) => p.width === size.width && p.height === size.height,
  )?.name;

  return (
    <ScrollArea className="h-full">
      <div className="flex flex-col gap-6 px-4 py-4">
        {/* ── Format ─────────────────────────────────────────────────── */}
        <div className="space-y-2.5">
          <SectionTitle>Format</SectionTitle>
          <div className="grid grid-cols-2 gap-2">
            {FORMAT_PRESETS.map((preset) => {
              const active = activeFormat === preset.name;
              return (
                <button
                  key={preset.name}
                  onClick={() =>
                    dispatch(DESIGN_RESIZE, {
                      payload: {
                        width: preset.width,
                        height: preset.height,
                        name: preset.name,
                      },
                    })
                  }
                  className={cn(
                    "ve-chip h-auto flex-col items-start gap-0.5 px-3 py-2",
                    active && "ve-chip-active",
                  )}
                >
                  <span className="flex w-full items-center justify-between text-[13px] font-semibold">
                    {preset.name}
                    {active && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="text-[10px] opacity-70">{preset.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Export quality ─────────────────────────────────────────── */}
        <div className="space-y-2.5">
          <SectionTitle>Quality</SectionTitle>
          <div className="grid grid-cols-3 gap-2">
            {QUALITIES.map((q) => (
              <button
                key={q.id}
                onClick={() => actions.setQuality(q.id)}
                className={cn("ve-chip", quality === q.id && "ve-chip-active")}
                title={q.hint}
              >
                {quality === q.id && <Check className="h-3 w-3" />}
                {q.label}
              </button>
            ))}
          </div>
          <p className="text-[10px] leading-relaxed text-muted-foreground">
            Applied when exporting the final video.
          </p>
        </div>

        {/* ── Scene info ─────────────────────────────────────────────── */}
        <div className="space-y-2.5">
          <SectionTitle>Scene</SectionTitle>
          <div className="overflow-hidden rounded-xl border border-border/70">
            {[
              {
                icon: Clapperboard,
                label: "Canvas",
                value: `${size.width} × ${size.height}`,
              },
              {
                icon: Clock3,
                label: "Duration",
                value: formatDuration(duration),
              },
              { icon: Gauge, label: "Frame rate", value: `${fps} fps` },
            ].map((row, i) => (
              <div
                key={row.label}
                className={cn(
                  "flex items-center gap-2.5 bg-secondary/40 px-3 py-2.5",
                  i > 0 && "border-t border-border/60",
                )}
              >
                <row.icon className="h-3.5 w-3.5 text-[var(--primary)]" />
                <span className="flex-1 text-xs text-muted-foreground">
                  {row.label}
                </span>
                <span className="text-xs font-medium tabular-nums text-foreground">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ScrollArea>
  );
}

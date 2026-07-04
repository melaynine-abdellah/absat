"use client";
import { useMemo, useRef, useState } from "react";
import { dispatch } from "@designcombo/events";
import { EDIT_OBJECT } from "@designcombo/state";
import type { ITrackItem } from "@designcombo/types";
import {
  Video as VideoIcon,
  Captions as CaptionsIcon,
  Layers as LayersIcon,
  Type,
  Image as ImageIcon,
  Music,
  Loader2,
  Lock,
  RefreshCw,
  Film,
  Clock,
} from "lucide-react";
import useStore from "../store/use-store";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@editor/lib/utils";
import { CaptionsEditor } from "./captions-editor";
import { useVideoUpload } from "./use-video-upload";
import { findMainVideo } from "./caption-actions";
import { useTemplateStore, permsFor } from "../store/use-template-store";

type Tab = "video" | "captions" | "layers";

const fileName = (src?: string) => {
  if (!src) return "—";
  try {
    return decodeURIComponent(src.split("/").pop()?.split("?")[0] || src);
  } catch {
    return src;
  }
};

/* ── Video tab ─────────────────────────────────────────────────────────── */
function RetentionNote() {
  const { t } = useTranslation();
  return (
    <p className="flex items-center gap-1.5 px-0.5 text-[10px] text-[var(--text-muted)]">
      <Clock className="h-3 w-3 shrink-0" />
      {t("ve_retention")}
    </p>
  );
}

function VideoTab() {
  const { t } = useTranslation();
  const { trackItemsMap } = useStore();
  const { uploadVideo, uploading, progress } = useVideoUpload();
  const inputRef = useRef<HTMLInputElement>(null);
  const mainVideo = useMemo(() => findMainVideo(trackItemsMap), [trackItemsMap]);
  const templateState = useTemplateStore();
  // Designer-published templates gate the main-video swap on its media perm.
  const canReplaceMain = !mainVideo || permsFor(templateState, mainVideo.id).image;

  return (
    <div className="p-3 space-y-3">
      {mainVideo ? (
        <div className="rounded-2xl p-3 space-y-3" style={{ background: "var(--bg-2)", border: "1px solid var(--border-subtle)" }}>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: "var(--bg-3)" }}>
              <Film className="h-4 w-4 text-[rgb(var(--accent-rgb))]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">{t("ve_video_current")}</p>
              <p className="text-xs font-medium text-[var(--text-primary)] truncate" dir="ltr">{fileName(mainVideo.details.src)}</p>
            </div>
          </div>
          {canReplaceMain ? (
            <>
              <button
                onClick={() => !uploading && inputRef.current?.click()}
                disabled={uploading}
                className="w-full h-9 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
                style={{ background: "var(--bg-3)", border: "1px solid var(--border-default)" }}
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                {uploading ? `${t("ve_uploading")} ${progress}%` : t("ve_replace_video")}
              </button>
              <RetentionNote />
            </>
          ) : (
            <p className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
              <Lock className="h-3 w-3 shrink-0" />
              {t("ve_locked")}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center text-center gap-3 py-12 px-4">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ background: "var(--bg-3)", border: "1px solid var(--border-subtle)" }}>
            <VideoIcon className="h-4 w-4 text-[var(--text-muted)]" />
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed max-w-[220px]">{t("ve_video_none")}</p>
          <button
            onClick={() => !uploading && inputRef.current?.click()}
            disabled={uploading}
            className="h-9 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
            style={{ background: "rgb(var(--accent-rgb))", color: "#04121C" }}
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <VideoIcon className="h-3.5 w-3.5" />}
            {uploading ? `${t("ve_uploading")} ${progress}%` : t("ve_add_video")}
          </button>
          <RetentionNote />
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) uploadVideo(f, mainVideo?.id);
        }}
      />
    </div>
  );
}

/* ── Layers tab (designer's predefined layers, light edit) ─────────────── */
const LAYER_META: Record<string, { icon: typeof Type; key: any }> = {
  text: { icon: Type, key: "ve_layer_text" },
  image: { icon: ImageIcon, key: "ve_layer_image" },
  video: { icon: Film, key: "ve_layer_video" },
  audio: { icon: Music, key: "ve_layer_audio" },
};

function LayerRow({ item, perms }: { item: ITrackItem; perms: { text: boolean; image: boolean } }) {
  const { t } = useTranslation();
  const { uploadVideo, uploading } = useVideoUpload();
  const inputRef = useRef<HTMLInputElement>(null);
  const meta = LAYER_META[item.type] ?? LAYER_META.text;
  const Icon = meta.icon;
  const isText = item.type === "text" && perms.text;
  const isMedia = (item.type === "image" || item.type === "video" || item.type === "audio") && perms.image;
  const [draft, setDraft] = useState<string>((item.details as any)?.text ?? "");

  return (
    <div className="rounded-xl p-2.5" style={{ background: "var(--bg-2)", border: "1px solid var(--border-subtle)" }}>
      <div className="flex items-center gap-2 mb-2">
        <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0" style={{ background: "var(--bg-3)" }}>
          <Icon className="h-3 w-3 text-[var(--text-muted)]" />
        </div>
        <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate flex-1">
          {item.name || t(meta.key)}
        </span>
        <span className="text-[9px] uppercase tracking-wide text-[var(--text-muted)] shrink-0">{t(meta.key)}</span>
      </div>

      {!isText && !isMedia && (
        <p className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
          <Lock className="h-3 w-3 shrink-0" />
          {t("ve_locked")}
        </p>
      )}

      {isText && (
        <textarea
          value={draft}
          dir="auto"
          rows={2}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== ((item.details as any)?.text ?? "")) {
              dispatch(EDIT_OBJECT, { payload: { [item.id]: { details: { text: draft } } } });
            }
          }}
          className="w-full rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)] resize-none focus:outline-none leading-relaxed"
          style={{ background: "var(--bg-3)", border: "1px solid var(--border-subtle)" }}
        />
      )}

      {isMedia && (
        <>
          <button
            onClick={() => !uploading && inputRef.current?.click()}
            disabled={uploading}
            className="w-full h-8 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
            style={{ background: "var(--bg-3)", border: "1px solid var(--border-default)" }}
          >
            {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            {t("ve_replace")}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept={
              item.type === "video" ? "video/*" : item.type === "audio" ? "audio/*" : "image/*"
            }
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) uploadVideo(f, item.id);
            }}
          />
        </>
      )}
    </div>
  );
}

function LayersTab() {
  const { t } = useTranslation();
  const { trackItemsMap } = useStore();
  const templateState = useTemplateStore();
  const layers = useMemo(
    () =>
      Object.values(trackItemsMap)
        .filter((it) => ["text", "image", "video", "audio"].includes(it.type))
        // On designer-published templates, fully-locked layers are hidden —
        // editors only see what the designer opened up.
        .filter((it) => {
          if (!templateState.hasPermissionMap) return true;
          const p = permsFor(templateState, it.id);
          return p.text || p.image || p.color || p.props;
        })
        .sort((a, b) => a.display.from - b.display.from),
    [trackItemsMap, templateState],
  );

  return (
    <div className="p-3 space-y-2">
      <p className="text-[11px] text-[var(--text-muted)] leading-snug px-0.5 pb-1">{t("ve_layers_sub")}</p>
      {layers.length === 0 ? (
        <p className="text-[11px] text-[var(--text-muted)] text-center py-10">{t("ve_layers_none")}</p>
      ) : (
        layers.map((item) => (
          <LayerRow key={item.id} item={item} perms={permsFor(templateState, item.id)} />
        ))
      )}
    </div>
  );
}

/* ── Panel shell ───────────────────────────────────────────────────────── */
const TABS: { id: Tab; icon: typeof VideoIcon; key: any }[] = [
  { id: "video", icon: VideoIcon, key: "ve_tab_video" },
  { id: "captions", icon: CaptionsIcon, key: "ve_tab_captions" },
  { id: "layers", icon: LayersIcon, key: "ve_tab_layers" },
];

export function SimplePanel() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("captions");

  return (
    <div className="h-full flex flex-col" style={{ background: "var(--bg-1)" }}>
      {/* Header */}
      <div className="ve-edge px-4 py-3 shrink-0" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        <p className="text-sm font-bold text-[var(--text-primary)]">{t("ve_panel_title")}</p>
        <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">{t("ve_panel_sub")}</p>
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-1 px-2 py-2 shrink-0" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        {TABS.map(({ id, icon: Icon, key }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={cn("flex-1 h-9 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors")}
              style={{
                background: active ? "rgba(var(--accent-rgb),0.10)" : "transparent",
                color: active ? "rgb(var(--accent-rgb))" : "var(--text-muted)",
              }}
            >
              <Icon className="h-3.5 w-3.5" />
              {t(key)}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto scroll-thin">
        {tab === "video" && <VideoTab />}
        {tab === "captions" && <CaptionsEditor />}
        {tab === "layers" && <LayersTab />}
      </div>
    </div>
  );
}

"use client";
import { useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@editor/components/ui/dialog";
import {
  UploadCloud,
  CheckCircle2,
  Loader2,
  FileText,
  WandSparkles,
  Captions as CaptionsIcon,
  Clock,
} from "lucide-react";
import { cn } from "@editor/lib/utils";
import useStore from "../store/use-store";
import { useTranslation } from "@/lib/i18n";
import { useVideoUpload } from "./use-video-upload";
import { parseCaptionFile } from "./srt";
import { autoGenerateCaptions, importCaptions, findMainVideo } from "./caption-actions";

type CaptionMode = "auto" | "import" | "skip";

export function SetupWindow({
  open,
  onOpenChange,
  templateName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templateName: string;
}) {
  const { t, lang } = useTranslation();
  const { trackItemsMap } = useStore();
  const { uploadVideo, uploading, progress, error } = useVideoUpload();

  const fileRef = useRef<HTMLInputElement>(null);
  const srtRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<CaptionMode>("auto");
  const [srtFile, setSrtFile] = useState<File | null>(null);
  const [starting, setStarting] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const mainVideo = useMemo(() => findMainVideo(trackItemsMap), [trackItemsMap]);
  const hasVideo = !!mainVideo;

  const onPickVideo = (file?: File) => {
    if (file) uploadVideo(file);
  };

  const handleStart = async () => {
    if (!mainVideo) return;
    const target = lang === "fr" ? "FR" : "AR";
    setStarting(true);
    try {
      if (mode === "auto") {
        await autoGenerateCaptions({
          src: mainVideo.details.src,
          parentId: mainVideo.id,
          displayFrom: mainVideo.display.from,
          targetLanguage: target,
        });
      } else if (mode === "import" && srtFile) {
        const cues = parseCaptionFile(await srtFile.text());
        if (cues.length > 0) {
          await importCaptions({
            cues,
            parentId: mainVideo.id,
            displayFrom: mainVideo.display.from,
            sourceUrl: mainVideo.details.src,
          });
        }
      }
      onOpenChange(false);
    } finally {
      setStarting(false);
    }
  };

  const captionOptions: { id: CaptionMode; icon: typeof WandSparkles; label: string; desc: string }[] = [
    { id: "auto", icon: WandSparkles, label: t("ve_cap_auto"), desc: t("ve_cap_auto_desc") },
    { id: "import", icon: FileText, label: t("ve_cap_import"), desc: t("ve_cap_import_desc") },
    { id: "skip", icon: Clock, label: t("ve_cap_skip"), desc: t("ve_cap_skip_desc") },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="dark sm:max-w-lg p-0 overflow-hidden"
        style={{ background: "var(--bg-1)", borderColor: "var(--border-subtle)" }}
      >
        <DialogHeader className="px-6 pt-6 pb-4 space-y-2 text-left" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: "rgba(var(--accent-rgb),0.12)" }}
            >
              <CaptionsIcon className="h-4 w-4 text-[rgb(var(--accent-rgb))]" />
            </div>
            <DialogTitle className="text-[var(--text-primary)]">{t("ve_setup_title")}</DialogTitle>
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">{t("ve_setup_sub")}</p>
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
            <span className="text-[var(--text-muted)]">{t("ve_setup_template")}:</span>
            <span className="font-semibold truncate">{templateName}</span>
          </div>
        </DialogHeader>

        <div className="px-6 py-5 space-y-5">
          {/* Upload */}
          {!hasVideo ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={(e) => { e.preventDefault(); setDragOver(false); }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                onPickVideo(e.dataTransfer.files?.[0]);
              }}
              className={cn(
                "rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center gap-2 py-8 px-4 transition-colors cursor-pointer",
              )}
              style={{
                borderColor: dragOver ? "rgb(var(--accent-rgb))" : "var(--border-default)",
                background: dragOver ? "rgba(var(--accent-rgb),0.06)" : "var(--bg-2)",
              }}
              onClick={() => !uploading && fileRef.current?.click()}
            >
              {uploading ? (
                <>
                  <Loader2 className="h-7 w-7 text-[rgb(var(--accent-rgb))] animate-spin" />
                  <p className="text-xs text-[var(--text-secondary)]">{t("ve_uploading")} {progress}%</p>
                </>
              ) : (
                <>
                  <UploadCloud className="h-7 w-7 text-[var(--text-muted)]" />
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{t("ve_upload_video")}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {t("ve_upload_hint")}{" "}
                    <span className="text-[rgb(var(--accent-rgb))] font-medium">{t("ve_browse")}</span>
                  </p>
                </>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => onPickVideo(e.target.files?.[0])}
              />
            </div>
          ) : (
            <div
              className="rounded-2xl flex items-center gap-2.5 px-4 py-3"
              style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)" }}
            >
              <CheckCircle2 className="h-5 w-5 text-[var(--success,#22c55e)] shrink-0" />
              <span className="text-xs font-medium text-[var(--text-primary)]">{t("ve_video_ready")}</span>
              <button
                onClick={() => fileRef.current?.click()}
                className="ml-auto text-[11px] text-[var(--text-muted)] hover:text-[rgb(var(--accent-rgb))] transition-colors"
              >
                {t("ve_replace")}
              </button>
              <input ref={fileRef} type="file" accept="video/*" className="hidden" onChange={(e) => mainVideo && onPickVideo(e.target.files?.[0])} />
            </div>
          )}

          {error && (
            <p className="text-[11px] text-[var(--danger,#ef4444)]">{t("ve_cap_import_err")}</p>
          )}

          {/* Caption choice */}
          <div className="space-y-2">
            <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">{t("ve_captions_step")}</p>
            <div className="space-y-2">
              {captionOptions.map((opt) => {
                const active = mode === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    onClick={() => {
                      setMode(opt.id);
                      if (opt.id === "import") setTimeout(() => srtRef.current?.click(), 0);
                    }}
                    className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors"
                    style={{
                      background: active ? "rgba(var(--accent-rgb),0.06)" : "var(--bg-2)",
                      border: `1px solid ${active ? "rgba(var(--accent-rgb),0.35)" : "var(--border-subtle)"}`,
                    }}
                  >
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: active ? "rgb(var(--accent-rgb))" : "var(--bg-3)", color: active ? "#04121C" : "var(--text-muted)" }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {opt.label}
                        {opt.id === "import" && srtFile && (
                          <span className="ml-1.5 text-[10px] font-normal text-[rgb(var(--accent-rgb))]">· {srtFile.name}</span>
                        )}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)] truncate">{opt.desc}</p>
                    </div>
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{
                        border: `2px solid ${active ? "rgb(var(--accent-rgb))" : "var(--border-default)"}`,
                        background: active ? "rgb(var(--accent-rgb))" : "transparent",
                      }}
                    />
                  </button>
                );
              })}
              <input
                ref={srtRef}
                type="file"
                accept=".srt,.vtt,text/vtt"
                className="hidden"
                onChange={(e) => { setSrtFile(e.target.files?.[0] ?? null); setMode("import"); }}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex items-center justify-end gap-2">
          <button
            onClick={() => onOpenChange(false)}
            className="h-9 px-3 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            {t("ve_cap_skip")}
          </button>
          <button
            onClick={handleStart}
            disabled={!hasVideo || uploading || starting}
            className="h-9 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            style={{ background: "rgb(var(--accent-rgb))", color: "#04121C" }}
          >
            {starting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {starting ? t("ve_cap_generating") : t("ve_start_editing")}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

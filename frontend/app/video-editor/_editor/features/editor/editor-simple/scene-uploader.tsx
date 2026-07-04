"use client";
import { useRef, useState } from "react";
import { UploadCloud, Loader2 } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { useVideoUpload } from "./use-video-upload";

/**
 * Branded "upload your video" prompt, shown over the (empty) preview in editor
 * mode in place of designcombo's raw uploader. Absolute overlay scoped to the
 * scene only — it must NOT wrap the timeline, whose canvas measures its own
 * height at mount.
 */
export function EditorSceneUploader() {
  const { t } = useTranslation();
  const { uploadVideo, uploading, progress } = useVideoUpload();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const pick = (f?: File) => { if (f) uploadVideo(f); };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-8" style={{ background: "var(--bg-1)" }}>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={(e) => { e.preventDefault(); setDragOver(false); }}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); pick(e.dataTransfer.files?.[0]); }}
        onClick={() => !uploading && inputRef.current?.click()}
        className="w-full max-w-md rounded-3xl border-2 border-dashed flex flex-col items-center justify-center text-center gap-3 py-16 px-6 cursor-pointer transition-colors"
        style={{
          borderColor: dragOver ? "rgb(var(--accent-rgb))" : "var(--border-default)",
          background: dragOver ? "rgba(var(--accent-rgb),0.06)" : "var(--bg-2)",
        }}
      >
        {uploading ? (
          <>
            <Loader2 className="h-9 w-9 animate-spin" style={{ color: "rgb(var(--accent-rgb))" }} />
            <p className="text-sm text-[var(--text-secondary)]">{t("ve_uploading")} {progress}%</p>
          </>
        ) : (
          <>
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: "var(--bg-3)" }}>
              <UploadCloud className="h-6 w-6" style={{ color: "rgb(var(--accent-rgb))" }} />
            </div>
            <p className="text-base font-semibold text-[var(--text-primary)]">{t("ve_upload_video")}</p>
            <p className="text-xs text-[var(--text-muted)] max-w-[260px] leading-relaxed">
              {t("ve_upload_hint")} <span className="font-medium" style={{ color: "rgb(var(--accent-rgb))" }}>{t("ve_browse")}</span>
            </p>
          </>
        )}
        <input ref={inputRef} type="file" accept="video/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      </div>
    </div>
  );
}

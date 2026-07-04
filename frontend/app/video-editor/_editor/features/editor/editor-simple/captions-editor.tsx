"use client";
import { useMemo, useRef, useState } from "react";
import { dispatch } from "@designcombo/events";
import { Captions, Loader2, Sparkles, Upload, WandSparkles, AlertCircle } from "lucide-react";
import useStore from "../store/use-store";
import { PLAYER_SEEK } from "../constants/events";
import { millisecondsToHHMMSS } from "../utils/format";
import { parseCaptionFile } from "./srt";
import {
  autoGenerateCaptions,
  importCaptions,
  listCaptions,
  findMainVideo,
  updateCaptionText,
} from "./caption-actions";
import { editorialApi } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

const LANGS = [
  { value: "AR", label: "العربية" },
  { value: "FR", label: "Français" },
  { value: "EN", label: "English" },
];

export function CaptionsEditor() {
  const { t, lang } = useTranslation();
  const { trackItemsMap, playerRef } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);

  const [target, setTarget] = useState(lang === "fr" ? "FR" : "AR");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const captions = useMemo(() => listCaptions(trackItemsMap), [trackItemsMap]);
  const mainVideo = useMemo(() => findMainVideo(trackItemsMap), [trackItemsMap]);

  const seek = (ms: number) => dispatch(PLAYER_SEEK, { payload: { time: ms } });

  const handleGenerate = async () => {
    if (!mainVideo) return;
    setBusy(true);
    setError(null);
    try {
      await autoGenerateCaptions({
        src: mainVideo.details.src,
        parentId: mainVideo.id,
        displayFrom: mainVideo.display.from,
        targetLanguage: target,
      });
    } catch {
      setError(t("ve_cap_analysis_err"));
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !mainVideo) return;
    setBusy(true);
    setError(null);
    try {
      const cues = parseCaptionFile(await file.text());
      if (cues.length === 0) {
        setError(t("ve_cap_import_err"));
        return;
      }
      await importCaptions({
        cues,
        parentId: mainVideo.id,
        displayFrom: mainVideo.display.from,
        sourceUrl: mainVideo.details.src,
      });
    } catch {
      setError(t("ve_cap_import_err"));
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyze = async () => {
    if (captions.length === 0) return;
    setAnalyzing(true);
    setAnalysis(null);
    setError(null);
    const body = captions
      .map((c, i) => `${i + 1}. ${(c.details as any).text ?? ""}`)
      .join("\n");
    try {
      const res = await editorialApi.chat({
        messages: [{ role: "user", content: body }],
        mode: "analyze",
      });
      setAnalysis(res.data?.reply ?? null);
    } catch {
      setError(t("ve_cap_analysis_err"));
    } finally {
      setAnalyzing(false);
    }
  };

  if (!mainVideo) {
    return (
      <div className="flex flex-col items-center justify-center text-center gap-3 py-16 px-6">
        <div
          className="w-11 h-11 rounded-2xl flex items-center justify-center"
          style={{ background: "var(--bg-3)", border: "1px solid var(--border-subtle)" }}
        >
          <Captions className="h-4 w-4 text-[var(--text-muted)]" />
        </div>
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed max-w-[220px]">
          {t("ve_cap_need_video")}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="px-3 py-3 shrink-0 space-y-2.5" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wide text-[var(--text-muted)] shrink-0">
            {t("ve_cap_lang")}
          </span>
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="flex-1 h-8 rounded-lg px-2 text-xs text-[var(--text-primary)] focus:outline-none"
            style={{ background: "var(--bg-3)", border: "1px solid var(--border-subtle)" }}
          >
            {LANGS.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleGenerate}
            disabled={busy}
            className="h-9 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            style={{ background: "rgb(var(--accent-rgb))", color: "#04121C" }}
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <WandSparkles className="h-3.5 w-3.5" />}
            {busy ? t("ve_cap_generating") : t("ve_cap_generate")}
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="h-9 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
            style={{ background: "var(--bg-3)", border: "1px solid var(--border-default)" }}
          >
            <Upload className="h-3.5 w-3.5" />
            {t("ve_cap_import_btn")}
          </button>
          <input ref={fileRef} type="file" accept=".srt,.vtt,text/vtt" className="hidden" onChange={handleImport} />
        </div>

        {captions.length > 0 && (
          <button
            onClick={handleAnalyze}
            disabled={analyzing}
            className="w-full h-9 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            style={{
              background: "rgba(var(--accent-rgb),0.10)",
              border: "1px solid rgba(var(--accent-rgb),0.30)",
              color: "rgb(var(--accent-rgb))",
            }}
          >
            {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {analyzing ? t("ve_cap_analyzing") : t("ve_cap_analyze")}
          </button>
        )}

        {error && (
          <p className="text-[11px] text-[var(--danger,#ef4444)] flex items-center gap-1.5">
            <AlertCircle className="h-3 w-3 shrink-0" /> {error}
          </p>
        )}
      </div>

      {/* List + analysis */}
      <div className="flex-1 overflow-y-auto scroll-thin p-3 space-y-2">
        {analysis && (
          <div
            className="rounded-2xl p-3 mb-1"
            style={{ background: "rgba(var(--accent-rgb),0.05)", border: "1px solid rgba(var(--accent-rgb),0.25)" }}
          >
            <div className="flex items-center gap-1.5 mb-1.5">
              <Sparkles className="h-3 w-3 text-[rgb(var(--accent-rgb))]" />
              <span className="text-[11px] font-bold text-[rgb(var(--accent-rgb))]">{t("ve_cap_analysis_title")}</span>
            </div>
            <p dir="auto" className="text-[11px] text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">
              {analysis}
            </p>
          </div>
        )}

        {captions.length === 0 ? (
          <p className="text-[11px] text-[var(--text-muted)] text-center py-10">{t("ve_cap_none")}</p>
        ) : (
          captions.map((item) => {
            const text = drafts[item.id] ?? (item.details as any).text ?? "";
            return (
              <div
                key={item.id}
                className="rounded-2xl p-2.5"
                style={{ background: "var(--bg-2)", border: "1px solid var(--border-subtle)" }}
              >
                <button
                  onClick={() => seek(item.display.from)}
                  className="text-[10px] font-mono text-[var(--text-muted)] hover:text-[rgb(var(--accent-rgb))] tabular-nums mb-1.5 transition-colors"
                >
                  {millisecondsToHHMMSS(item.display.from)} – {millisecondsToHHMMSS(item.display.to)}
                </button>
                <textarea
                  value={text}
                  dir="auto"
                  rows={2}
                  onChange={(e) => setDrafts((d) => ({ ...d, [item.id]: e.target.value }))}
                  onBlur={() => {
                    if (text !== ((item.details as any).text ?? "")) updateCaptionText(item, text);
                  }}
                  placeholder={t("ve_cap_edit_ph")}
                  className="w-full rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)] resize-none focus:outline-none leading-relaxed"
                  style={{ background: "var(--bg-3)", border: "1px solid var(--border-subtle)" }}
                />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

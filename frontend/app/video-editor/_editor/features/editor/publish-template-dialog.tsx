"use client";
import { useEffect, useMemo, useState } from "react";
import type { ITrackItem } from "@designcombo/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@editor/components/ui/dialog";
import { Button } from "@editor/components/ui/button";
import {
  Check,
  Film,
  Image as ImageIcon,
  Info,
  Lock,
  Minus,
  Music,
  Palette,
  Send,
  Settings2,
  SlidersHorizontal,
  Type,
} from "lucide-react";
import { toast } from "sonner";
import useStore from "./store/use-store";
import { templatesApi } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import type { LayerPermissions } from "./store/use-template-store";

/**
 * Designer-facing permission matrix for a video template — the exact analogue
 * of the image editor's PublishPermissionDialog, but rows are timeline track
 * items (text / image / video / audio) instead of Konva layers. Saves the same
 * `editable_layers` contract: { [itemId]: { text, image, color, props } }.
 */

type MediaKind = "text" | "image" | "video" | "audio";

const ROW_ICON: Record<MediaKind, typeof Type> = {
  text: Type,
  image: ImageIcon,
  video: Film,
  audio: Music,
};

function defaultPerms(type: MediaKind): LayerPermissions {
  return {
    text: type === "text",
    image: type !== "text", // "image" flag = replace the media source
    color: true,
    props: false,
  };
}

function rowLabel(item: ITrackItem, fallback: string): string {
  if (item.name) return item.name;
  const text = (item.details as any)?.text;
  if (item.type === "text" && text) {
    const trimmed = String(text).trim();
    return trimmed.length > 36 ? trimmed.slice(0, 36) + "…" : trimmed;
  }
  const src = (item.details as any)?.src as string | undefined;
  if (src) {
    try {
      const name = decodeURIComponent(src.split("/").pop()?.split("?")[0] ?? "");
      if (name) return name.length > 36 ? name.slice(0, 36) + "…" : name;
    } catch {
      /* keep fallback */
    }
  }
  return fallback;
}

const PERM_TINT: Record<keyof LayerPermissions, string> = {
  text: "#7dd3fc",
  image: "#c4b5fd",
  color: "#fda4af",
  props: "#fcd34d",
};

function PermSwitch({
  active,
  onClick,
  title,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      onClick={onClick}
      title={title}
      aria-label={title}
      className="relative h-6 w-11 shrink-0 rounded-full outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[var(--primary)]/50"
      style={{
        background: active
          ? "linear-gradient(135deg, var(--primary), #7C6FF0)"
          : "rgba(255,255,255,0.06)",
        border: `1px solid ${active ? "transparent" : "var(--border)"}`,
        boxShadow: active ? "0 0 14px rgba(90,169,255,0.45)" : "none",
      }}
    >
      <span
        className="absolute top-1/2 h-4 w-4 rounded-full bg-white shadow-sm transition-all duration-200"
        style={{
          transform: "translateY(-50%)",
          insetInlineStart: active ? "calc(100% - 19px)" : "3px",
        }}
      />
    </button>
  );
}

function PresetChip({
  icon: Icon,
  onClick,
  children,
}: {
  icon: typeof Check;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-7 items-center gap-1.5 rounded-full border border-border bg-secondary px-3 text-[11px] font-medium text-muted-foreground transition-colors hover:border-[var(--primary)]/50 hover:text-foreground"
    >
      <Icon className="h-3 w-3" />
      {children}
    </button>
  );
}

export function PublishTemplateDialog({
  open,
  onClose,
  templateId,
  mode = "publish",
  initialPerms,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  templateId: number;
  mode?: "publish" | "edit";
  initialPerms?: Record<string, LayerPermissions>;
  onSuccess?: (perms: Record<string, LayerPermissions>, status: string) => void;
}) {
  const { t } = useTranslation();
  const { trackItemsMap } = useStore();
  const isEditMode = mode === "edit";

  const rows = useMemo(
    () =>
      Object.values(trackItemsMap)
        .filter((it): it is ITrackItem =>
          ["text", "image", "video", "audio"].includes(it.type),
        )
        .sort((a, b) => a.display.from - b.display.from),
    [trackItemsMap],
  );

  const PERM_COLS: Array<{
    key: keyof LayerPermissions;
    icon: typeof Type;
    label: string;
    appliesTo: (type: MediaKind) => boolean;
  }> = [
    { key: "text", icon: Type, label: t("ve_pub_col_text"), appliesTo: (ty) => ty === "text" },
    { key: "image", icon: ImageIcon, label: t("ve_pub_col_media"), appliesTo: (ty) => ty !== "text" },
    { key: "color", icon: Palette, label: t("ve_pub_col_color"), appliesTo: () => true },
    { key: "props", icon: SlidersHorizontal, label: t("ve_pub_col_props"), appliesTo: () => true },
  ];

  function buildInitial(): Record<string, LayerPermissions> {
    const base = Object.fromEntries(
      rows.map((it) => [it.id, defaultPerms(it.type as MediaKind)]),
    );
    return initialPerms ? { ...base, ...initialPerms } : base;
  }

  const [perms, setPerms] = useState<Record<string, LayerPermissions>>(buildInitial);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPerms(buildInitial());
    setSubmitted(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, rows]);

  function toggle(id: string, key: keyof LayerPermissions) {
    setPerms((prev) => {
      const row = rows.find((r) => r.id === id);
      const cur = prev[id] ?? defaultPerms((row?.type ?? "text") as MediaKind);
      return { ...prev, [id]: { ...cur, [key]: !cur[key] } };
    });
  }

  function setAll(mk: (type: MediaKind) => LayerPermissions) {
    setPerms((prev) => {
      const next = { ...prev };
      rows.forEach((it) => {
        next[it.id] = mk(it.type as MediaKind);
      });
      return next;
    });
  }

  const applyAllEditable = () =>
    setAll((ty) => ({ text: ty === "text", image: ty !== "text", color: true, props: true }));
  const applyTextOnly = () =>
    setAll((ty) => ({ text: ty === "text", image: false, color: ty === "text", props: false }));
  const applyLockAll = () =>
    setAll(() => ({ text: false, image: false, color: false, props: false }));

  function toggleColumn(col: (typeof PERM_COLS)[number]) {
    const applicable = rows.filter((it) => col.appliesTo(it.type as MediaKind));
    if (!applicable.length) return;
    const allOn = applicable.every(
      (it) => (perms[it.id] ?? defaultPerms(it.type as MediaKind))[col.key],
    );
    setPerms((prev) => {
      const next = { ...prev };
      applicable.forEach((it) => {
        const cur = next[it.id] ?? defaultPerms(it.type as MediaKind);
        next[it.id] = { ...cur, [col.key]: !allOn };
      });
      return next;
    });
  }

  async function handleSubmit() {
    setSubmitting(true);
    try {
      let status = "pending_review";
      if (isEditMode) {
        await templatesApi.update(templateId, { editable_layers: perms });
        status = "";
      } else {
        await templatesApi.publish(
          templateId,
          perms as unknown as Record<string, Record<string, boolean>>,
        );
      }
      setSubmitted(true);
      setTimeout(() => {
        setSubmitted(false);
        onSuccess?.(perms, status);
        onClose();
      }, 1200);
    } catch {
      toast.error("Could not save permissions");
      setSubmitting(false);
    }
  }

  const TitleIcon = isEditMode ? Settings2 : Send;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !submitting && onClose()}>
      <DialogContent
        className="ve-glass z-[260] max-w-2xl gap-0 overflow-hidden p-0"
        style={{ borderRadius: 20 }}
      >
        <DialogHeader className="border-b border-border/60 px-6 pb-5 pt-6">
          <DialogTitle className="flex items-center gap-3 text-base font-bold text-foreground">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                background: "linear-gradient(135deg, rgba(90,169,255,0.18), rgba(124,111,240,0.18))",
                border: "1px solid rgba(90,169,255,0.25)",
              }}
            >
              <TitleIcon className="h-4 w-4 text-[var(--primary)]" />
            </div>
            <div>
              <p className="text-[15px] font-bold leading-tight">
                {isEditMode ? t("ve_pub_edit_title") : t("ve_pub_title")}
              </p>
              <p className="mt-0.5 text-[12px] font-normal leading-snug text-muted-foreground">
                {t("ve_pub_subtitle")}
              </p>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5">
          {rows.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-muted-foreground">
                {t("ve_pub_quick")}
              </span>
              <PresetChip icon={Check} onClick={applyAllEditable}>
                {t("ve_pub_all")}
              </PresetChip>
              <PresetChip icon={Type} onClick={applyTextOnly}>
                {t("ve_pub_text_only")}
              </PresetChip>
              <PresetChip icon={Lock} onClick={applyLockAll}>
                {t("ve_pub_lock")}
              </PresetChip>
            </div>
          )}

          {rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("ve_pub_no_layers")}
            </p>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border/70">
              <div className="flex items-center gap-3 border-b border-border/70 bg-secondary/60 px-3.5 py-2.5">
                <div className="min-w-0 flex-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("ve_pub_col_layer")}
                </div>
                <div className="grid shrink-0 grid-cols-4 gap-1.5">
                  {PERM_COLS.map((col) => {
                    const ColIcon = col.icon;
                    return (
                      <button
                        key={col.key}
                        type="button"
                        onClick={() => toggleColumn(col)}
                        title={t("ve_pub_apply_col")}
                        className="flex w-14 flex-col items-center gap-1 rounded-lg py-1 transition-colors hover:bg-accent"
                      >
                        <ColIcon className="h-3.5 w-3.5" style={{ color: PERM_TINT[col.key] }} />
                        <span className="text-[9px] font-semibold leading-none text-muted-foreground">
                          {col.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="max-h-[300px] overflow-y-auto">
                {rows.map((item, i) => {
                  const kind = item.type as MediaKind;
                  const RowIcon = ROW_ICON[kind];
                  const p = perms[item.id] ?? defaultPerms(kind);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-accent/50"
                      style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)" }}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-border/70 bg-secondary text-muted-foreground">
                          <RowIcon className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[12px] font-medium text-foreground">
                            {rowLabel(item, t(`ve_layer_${kind}` as any))}
                          </span>
                          <span className="block text-[9px] uppercase tracking-wide text-muted-foreground">
                            {t(`ve_layer_${kind}` as any)}
                          </span>
                        </span>
                      </div>

                      <div className="grid shrink-0 grid-cols-4 gap-1.5">
                        {PERM_COLS.map((col) => (
                          <div key={col.key} className="flex w-14 justify-center">
                            {col.appliesTo(kind) ? (
                              <PermSwitch
                                active={p[col.key]}
                                onClick={() => toggle(item.id, col.key)}
                                title={`${col.label} — ${p[col.key] ? t("ve_pub_on") : t("ve_pub_off")}`}
                              />
                            ) : (
                              <span
                                title={t("ve_pub_na")}
                                className="grid h-6 place-items-center text-muted-foreground opacity-25"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!isEditMode && (
            <div
              className="flex items-start gap-2.5 rounded-xl p-3.5"
              style={{
                background: "rgba(90,169,255,0.07)",
                border: "1px solid rgba(90,169,255,0.18)",
              }}
            >
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {t("ve_pub_note")}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border/60 px-6 py-4">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={submitting}>
            {t("cancel" as any)}
          </Button>
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={submitting || submitted || rows.length === 0}
            className="gap-1.5"
            style={{
              background: "linear-gradient(135deg, var(--primary), #7C6FF0)",
              color: "#04121C",
              boxShadow: "0 0 22px rgba(90,169,255,0.35)",
            }}
          >
            {submitted ? (
              <>
                <Check className="h-3.5 w-3.5" />
                {isEditMode ? t("ve_pub_edit_success") : t("ve_pub_success")}
              </>
            ) : isEditMode ? (
              t("ve_pub_edit_submit")
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                {t("ve_pub_submit")}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

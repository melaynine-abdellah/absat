import { useCallback, useEffect, useState } from "react";
import { Button } from "@editor/components/ui/button";
import { dispatch } from "@designcombo/events";
import { HISTORY_UNDO, HISTORY_REDO, DESIGN_RESIZE } from "@designcombo/state";
import { Icons } from "@editor/components/shared/icons";
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from "@editor/components/ui/popover";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Download,
  Keyboard,
  Proportions,
  Save
} from "lucide-react";
import { Label } from "@editor/components/ui/label";

import type StateManager from "@designcombo/state";
import { generateId } from "@designcombo/timeline";
import type { IDesign } from "@designcombo/types";
import {
  useDownloadState,
  type ExportQuality
} from "./store/use-download-state";
import DownloadProgressModal from "./download-progress-modal";
import AutosizeInput from "@editor/components/ui/autosize-input";
import { debounce } from "lodash";
import { useIsMediumScreen, useIsSmallScreen } from "@editor/hooks/use-media-query";
import { cn } from "@editor/lib/utils";

import Link from "next/link";
import { ShortcutsModal } from "./shortcuts-modal";
import { Input } from "@editor/components/ui/input";
import { templatesApi } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { useTranslation } from "@/lib/i18n";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { PublishTemplateDialog } from "./publish-template-dialog";
import { useTemplateStore } from "./store/use-template-store";
import { FORMAT_PRESETS } from "./project-panel";

export default function Navbar({
  user,
  stateManager,
  setProjectName,
  projectName,
  templateId,
  templateStatus,
  setTemplateStatus,
  editorMode
}: {
  user: any | null;
  stateManager: StateManager;
  setProjectName: (name: string) => void;
  projectName: string;
  templateId?: string | null;
  templateStatus?: string | null;
  setTemplateStatus?: (status: string) => void;
  editorMode?: boolean;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(projectName);
  const isSmallScreen = useIsSmallScreen();
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);

  const handleUndo = () => {
    dispatch(HISTORY_UNDO);
  };

  const handleRedo = () => {
    dispatch(HISTORY_REDO);
  };

  // Create a debounced function for setting the project name
  const debouncedSetProjectName = useCallback(
    debounce((name: string) => {
      setProjectName(name);
    }, 2000), // 2 seconds delay
    []
  );

  // Update the debounced function whenever the title changes
  useEffect(() => {
    debouncedSetProjectName(title);
  }, [title, debouncedSetProjectName]);

  useEffect(() => {
    setTitle(projectName);
  }, [projectName]);

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(e.target.value);
  };

  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-3 sm:px-4">
      <DownloadProgressModal />

      {/* ── Left: logo · back · project name ─────────────────────────── */}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.png"
          alt="Logo"
          className="h-7 w-auto max-w-none shrink-0 object-contain"
        />
        <Link
          href="/workspace"
          aria-label={t("ve_back")}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        {!isSmallScreen && (
          <div className="flex min-w-0 items-center gap-1 rounded-full px-2 py-1 transition-colors hover:bg-accent">
            <AutosizeInput
              name="title"
              value={title}
              onChange={handleTitleChange}
              width={200}
              inputClassName="border-none outline-none px-1 text-sm font-semibold bg-transparent"
            />
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </div>
        )}
      </div>

      {/* ── Center: quick actions cluster ─────────────────────────────── */}
      {!editorMode && !isSmallScreen && (
        <div className="flex h-10 items-center gap-0.5 rounded-full border border-border bg-secondary/60 px-1.5">
          <Button
            onClick={handleUndo}
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
            variant="ghost"
            size="icon"
            aria-label="Undo"
          >
            <Icons.undo width={18} />
          </Button>
          <Button
            onClick={handleRedo}
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
            variant="ghost"
            size="icon"
            aria-label="Redo"
          >
            <Icons.redo width={18} />
          </Button>
          <div className="mx-1 h-4 w-px bg-border" />
          <ResizeVideo />
          <div className="mx-1 h-4 w-px bg-border" />
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
            onClick={() => setIsShortcutsModalOpen(true)}
            aria-label="Keyboard shortcuts"
          >
            <Keyboard className="size-4" />
          </Button>
        </div>
      )}

      {/* ── Right: save template · export ─────────────────────────────── */}
      <div className="flex flex-1 items-center justify-end gap-2">
        <SaveTemplate
          stateManager={stateManager}
          templateId={templateId ?? null}
          projectName={projectName}
          templateStatus={templateStatus ?? null}
          setTemplateStatus={setTemplateStatus}
        />
        <DownloadPopover stateManager={stateManager} />
      </div>

      <ShortcutsModal
        open={isShortcutsModalOpen}
        onOpenChange={setIsShortcutsModalOpen}
      />
    </div>
  );
}

const SaveTemplate = ({
  stateManager,
  templateId,
  projectName,
  templateStatus,
  setTemplateStatus
}: {
  stateManager: StateManager;
  templateId: string | null;
  projectName: string;
  templateStatus: string | null;
  setTemplateStatus?: (status: string) => void;
}) => {
  const router = useRouter();
  const { t } = useTranslation();
  const isMediumScreen = useIsMediumScreen();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(projectName);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(templateId);
  const [permDialog, setPermDialog] = useState<null | "publish" | "edit">(null);
  const { editableLayers, setEditableLayers } = useTemplateStore();

  useEffect(() => {
    setTitle(projectName);
  }, [projectName]);
  useEffect(() => {
    if (templateId) setSavedId(templateId);
  }, [templateId]);

  // Only template authors (designers / admins) can persist a reusable template.
  const role = getUser()?.role;
  if (role !== "designer" && role !== "admin") return null;

  // Persist the current canvas as template_data; returns the template id.
  const saveDesign = async (): Promise<number | null> => {
    const name = title.trim();
    if (!name) {
      toast.error("Please enter a template name");
      return null;
    }
    const designData = { id: generateId(), ...stateManager.toJSON() };
    if (savedId) {
      await templatesApi.update(Number(savedId), {
        title: name,
        template_data: designData
      });
      return Number(savedId);
    }
    const res = await templatesApi.create({
      title: name,
      template_type: "video",
      template_data: designData,
      status: "draft"
    });
    const newId = res?.data?.id;
    if (newId) {
      setSavedId(String(newId));
      router.replace(`/video-editor?template=${newId}`);
      return Number(newId);
    }
    return null;
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      const id = await saveDesign();
      if (id == null) return;
      if (templateStatus !== "draft") {
        await templatesApi.update(id, { status: "draft" });
      }
      setTemplateStatus?.("draft");
      toast.success("Video template saved");
      setOpen(false);
    } catch {
      toast.error("Could not save template");
    } finally {
      setSaving(false);
    }
  };

  // Publish flow mirrors the image editor: save the design first, then let the
  // designer set per-layer editor permissions; the publish endpoint stores them
  // and moves the template to admin review.
  const handlePublish = async () => {
    setSaving(true);
    try {
      const id = await saveDesign();
      if (id == null) return;
      setOpen(false);
      setPermDialog(templateStatus && templateStatus !== "draft" ? "edit" : "publish");
    } catch {
      toast.error("Could not save template");
    } finally {
      setSaving(false);
    }
  };

  const hasPerms = Object.keys(editableLayers).length > 0;

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size={isMediumScreen ? "sm" : "icon"}
            className="h-9 gap-1.5 rounded-full border border-border text-muted-foreground hover:text-foreground"
          >
            <Save width={16} />
            <span className="hidden md:block">Save template</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="ve-glass z-[250] flex w-64 flex-col gap-3 rounded-2xl"
        >
          <Label>Save as video template</Label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Template name"
            className="rounded-xl"
          />
          {templateStatus && (
            <div className="text-xs text-muted-foreground">
              {t("ve_status")}: {templateStatus}
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Button
              variant="outline"
              className="rounded-xl"
              disabled={saving}
              onClick={handleSaveDraft}
            >
              {t("ve_save_draft")}
            </Button>
            <Button className="rounded-xl" disabled={saving} onClick={handlePublish}>
              {templateStatus && templateStatus !== "draft"
                ? t("ve_perms_edit")
                : t("ve_publish_editors")}
            </Button>
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            {t("ve_pub_note")}
          </p>
        </PopoverContent>
      </Popover>

      {savedId && permDialog && (
        <PublishTemplateDialog
          open
          onClose={() => setPermDialog(null)}
          templateId={Number(savedId)}
          mode={permDialog}
          initialPerms={hasPerms ? editableLayers : undefined}
          onSuccess={(perms, status) => {
            setEditableLayers(perms);
            if (status) setTemplateStatus?.(status);
          }}
        />
      )}
    </>
  );
};

const QUALITIES: { id: ExportQuality; label: string }[] = [
  { id: "720p", label: "720p" },
  { id: "1080p", label: "1080p" },
  { id: "4k", label: "4K" }
];

const DownloadPopover = ({ stateManager }: { stateManager: StateManager }) => {
  const isMediumScreen = useIsMediumScreen();
  const { actions, exportType, quality } = useDownloadState();
  const [open, setOpen] = useState(false);

  const handleExport = () => {
    const data: IDesign = {
      id: generateId(),
      ...stateManager.toJSON()
    };

    actions.setState({ payload: data });
    actions.startExport();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          className="ve-pill h-9 gap-1.5 border-0 px-5"
          size={isMediumScreen ? "sm" : "icon"}
        >
          <Download width={16} />
          <span className="hidden md:block">Export</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="ve-glass z-[250] flex w-72 flex-col gap-4 rounded-2xl p-4"
      >
        <Label>Export settings</Label>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Format
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(["mp4", "json"] as const).map((fmt) => (
              <button
                key={fmt}
                onClick={() => actions.setExportType(fmt)}
                className={cn("ve-chip", exportType === fmt && "ve-chip-active")}
              >
                {exportType === fmt && <Check className="h-3 w-3" />}
                {fmt.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Quality
          </p>
          <div className="grid grid-cols-3 gap-2">
            {QUALITIES.map((q) => (
              <button
                key={q.id}
                onClick={() => actions.setQuality(q.id)}
                className={cn("ve-chip", quality === q.id && "ve-chip-active")}
              >
                {quality === q.id && <Check className="h-3 w-3" />}
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <Button onClick={handleExport} className="ve-pill h-10 w-full border-0">
          <Download width={16} />
          Export video
        </Button>
      </PopoverContent>
    </Popover>
  );
};

const ResizeVideo = () => {
  const [open, setOpen] = useState(false);
  const handleResize = (preset: (typeof FORMAT_PRESETS)[number]) => {
    dispatch(DESIGN_RESIZE, {
      payload: {
        width: preset.width,
        height: preset.height,
        name: preset.name
      }
    });
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          className="h-8 gap-1.5 rounded-full px-3 text-muted-foreground hover:text-foreground"
          variant="ghost"
          size="sm"
          aria-label="Resize canvas"
        >
          <Proportions className="h-4 w-4" />
          <span className="hidden lg:block">Format</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="ve-glass z-[250] w-64 rounded-2xl px-2.5 py-3">
        <div className="flex flex-col gap-1 text-sm">
          {FORMAT_PRESETS.map((preset) => (
            <button
              key={preset.name}
              onClick={() => handleResize(preset)}
              className="flex cursor-pointer items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-accent"
            >
              <span
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border bg-secondary text-[10px] font-semibold text-[var(--primary)]"
              >
                {preset.name}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-medium text-foreground">
                  {preset.width} × {preset.height}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {preset.hint}
                </span>
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

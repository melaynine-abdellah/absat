"use client";
import { ReactNode, useState } from "react";
import { Drawer, DrawerContent } from "@editor/components/ui/drawer";
import { SlidersHorizontal } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { SimplePanel } from "./simple-panel";

/**
 * Editor-role layout: same scene+timeline as the full editor (so the timeline
 * canvas measures correctly), but the authoring rail is replaced by a focused
 * 3-tab panel. The empty-state uploader lives inside the Scene, not here, so the
 * scene panel's structure stays identical to the designer layout.
 */
export function EditorSimpleLayout({
  sceneContainer,
  isLargeScreen,
}: {
  sceneContainer: ReactNode;
  isLargeScreen: boolean;
  /** kept for call-site compatibility */
  templateName?: string;
}) {
  const { t } = useTranslation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (isLargeScreen) {
    return (
      <div className="flex h-full w-full min-w-0 gap-2.5">
        <div className="ve-card w-[340px] shrink-0 overflow-hidden">
          <SimplePanel />
        </div>
        <div className="flex min-h-0 min-w-0 flex-1">{sceneContainer}</div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full min-w-0 flex">
      {sceneContainer}

      <button
        onClick={() => setDrawerOpen(true)}
        className="absolute bottom-20 right-4 z-40 h-12 px-4 rounded-full shadow-lg flex items-center gap-2 text-xs font-semibold"
        style={{ background: "rgb(var(--accent-rgb))", color: "#04121C" }}
      >
        <SlidersHorizontal className="h-4 w-4" />
        {t("ve_edit_panel")}
      </button>

      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DrawerContent className="dark">
          <div className="h-[72vh] min-h-0">
            <SimplePanel />
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

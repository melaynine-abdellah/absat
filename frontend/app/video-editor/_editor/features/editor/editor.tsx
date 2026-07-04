"use client";
import Timeline from "./timeline";
import useStore from "./store/use-store";
import Navbar from "./navbar";
import useTimelineEvents from "./hooks/use-timeline-events";
import Scene from "./scene";
import { SceneRef } from "./scene/scene.types";
import StateManager, { DESIGN_LOAD } from "@designcombo/state";
import { useEffect, useRef, useState } from "react";
import { getCompactFontData, loadFonts } from "./utils/fonts";
import { SECONDARY_FONT, SECONDARY_FONT_URL } from "./constants/constants";
import MenuList from "./menu-list";
import { MenuItem } from "./menu-item";
import { ControlItem } from "./control-item";
import CropModal from "./crop-modal/crop-modal";
import useDataState from "./store/use-data-state";
import { FONTS } from "./data/fonts";
import { LOCAL_FONTS } from "./data/local-fonts";
import FloatingControl from "./control-item/floating-controls/floating-control";
import { useSceneStore } from "@editor/store/use-scene-store";
import { dispatch } from "@designcombo/events";
import MenuListHorizontal from "./menu-list-horizontal";
import { useIsLargeScreen } from "@editor/hooks/use-media-query";
import { ITrackItem } from "@designcombo/types";
import useLayoutStore from "./store/use-layout-store";
import ControlItemHorizontal from "./control-item-horizontal";
import { X } from "lucide-react";
import { templatesApi } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { EditorSimpleLayout } from "./editor-simple";
import { useTemplateStore } from "./store/use-template-store";
import PreviewControls from "./scene/preview-controls";
import VolumeFader from "./scene/volume-fader";
import LayersPanel from "./timeline/layers-panel";
import TimelineToolbar from "./timeline/toolbar";

const stateManager = new StateManager({
  size: {
    width: 1080,
    height: 1920,
  },
});

const MENU_LABELS: Record<string, string> = {
  uploads: "Uploads",
  texts: "Text",
  videos: "Videos",
  images: "Photos",
  audios: "Audio",
  captions: "Captions",
  transitions: "Transitions",
  "ai-voice": "AI Voice",
  sfx: "SFX",
  elements: "Elements",
  shapes: "Elements",
};

/** Scene card: crop modal + Remotion board + preview overlays in a card. */
const SceneCard = ({
  sceneRef,
  stateManager,
  editorMode,
}: {
  sceneRef: React.RefObject<SceneRef | null>;
  stateManager: StateManager;
  editorMode?: boolean;
}) => (
  <div className="ve-card relative min-w-0 flex-1 overflow-hidden">
    <CropModal />
    <Scene ref={sceneRef} stateManager={stateManager} editorMode={editorMode} />
    {/* Preview transport + master volume overlays (real Remotion controls) */}
    <VolumeFader />
    <PreviewControls />
  </div>
);

/** Floating menu panel next to the rail (desktop, designer mode). */
const MenuPanel = () => {
  const { activeMenuItem, setShowMenuItem } = useLayoutStore();
  return (
    <div className="ve-card flex w-[340px] shrink-0 flex-col overflow-hidden">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border/70 pl-4 pr-2">
        <span className="text-sm font-semibold text-foreground">
          {MENU_LABELS[activeMenuItem as string] ?? "Library"}
        </span>
        <button
          onClick={() => setShowMenuItem(false)}
          className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          aria-label="Close panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1">
        <MenuItem />
      </div>
    </div>
  );
};

const Editor = ({ templateId }: { templateId?: string | null }) => {
  const [projectName, setProjectName] = useState<string>("Untitled video");
  const [templateStatus, setTemplateStatus] = useState<string | null>(null);
  const [templateLoaded, setTemplateLoaded] = useState(false);
  const { scene } = useSceneStore();
  const sceneRef = useRef<SceneRef>(null);
  const { timeline, playerRef } = useStore();
  const { activeIds, trackItemsMap, transitionsMap } = useStore();
  const [loaded, setLoaded] = useState(false);
  const [trackItem, setTrackItem] = useState<ITrackItem | null>(null);
  // Editors get a focused upload→captions→export experience; designers/admins
  // keep the full authoring editor. Role lives in localStorage (client-only).
  const [editorMode, setEditorMode] = useState(false);
  useEffect(() => {
    setEditorMode(getUser()?.role === "editor");
  }, []);
  const {
    showMenuItem,
    setTrackItem: setLayoutTrackItem,
    setFloatingControl,
    setLabelControlItem,
    setTypeControlItem,
  } = useLayoutStore();
  const isLargeScreen = useIsLargeScreen();

  useTimelineEvents();

  const { setCompactFonts, setFonts } = useDataState();

  useEffect(() => {
    // Platform fonts (LOCAL_FONTS) go first so they appear at the top of the
    // font picker; Google Fonts follow as the full catalogue.
    const allFonts = [...LOCAL_FONTS, ...FONTS];
    setCompactFonts(getCompactFontData(allFonts));
    setFonts(allFonts);
  }, []);

  useEffect(() => {
    loadFonts([
      {
        name: SECONDARY_FONT,
        url: SECONDARY_FONT_URL,
      },
    ]);
  }, []);

  const handleTimelineResize = () => {
    const timelineContainer = document.getElementById("timeline-container");
    if (!timelineContainer) return;

    timeline?.resize(
      {
        height: timelineContainer.clientHeight - 90,
        width: timelineContainer.clientWidth - 40,
      },
      {
        force: true,
      },
    );

    // Trigger zoom recalculation when timeline is resized
    setTimeout(() => {
      sceneRef.current?.recalculateZoom();
    }, 100);
  };

  useEffect(() => {
    const onResize = () => handleTimelineResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [timeline]);

  // The timeline canvas measures its height once at creation; in some layouts
  // that happens before the flex layout settles (height ≈ 0 → clips don't draw).
  // Re-measure once the canvas instance is ready and the DOM has painted.
  useEffect(() => {
    if (!timeline) return;
    const id = setTimeout(() => handleTimelineResize(), 200);
    return () => clearTimeout(id);
  }, [timeline]);

  // Opening/closing the floating menu panel changes the scene width — refit
  // the artboard zoom once the flex layout settles.
  useEffect(() => {
    const id = setTimeout(() => sceneRef.current?.recalculateZoom(), 250);
    return () => clearTimeout(id);
  }, [showMenuItem]);

  useEffect(() => {
    if (activeIds.length === 1) {
      const [id] = activeIds;
      const trackItem = trackItemsMap[id];
      if (trackItem) {
        setTrackItem(trackItem);
        setLayoutTrackItem(trackItem);
      } else console.log(transitionsMap[id]);
    } else {
      setTrackItem(null);
      setLayoutTrackItem(null);
    }
  }, [activeIds, trackItemsMap]);

  useEffect(() => {
    setFloatingControl("");
    setLabelControlItem("");
    setTypeControlItem("");
  }, [isLargeScreen]);

  useEffect(() => {
    setLoaded(true);
  }, []);

  // Hydrate an existing video template (designer-created) into the editor once
  // the canvas is ready. The template scene is stored in DesignTemplate.template_data.
  useEffect(() => {
    if (!templateId || !loaded || templateLoaded) return;
    let cancelled = false;
    templatesApi
      .get(Number(templateId))
      .then((res) => {
        if (cancelled) return;
        const tmpl = res.data;
        if (tmpl?.title) setProjectName(tmpl.title);
        if (tmpl?.status) setTemplateStatus(tmpl.status);
        if (tmpl?.template_data && Object.keys(tmpl.template_data).length) {
          dispatch(DESIGN_LOAD, { payload: tmpl.template_data });
        }
        // Designer-defined per-layer editor permissions travel with the
        // template; the simple (editor-role) panel gates its UI on them.
        useTemplateStore.getState().setEditableLayers(tmpl?.editable_layers ?? {});
        setTemplateLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setTemplateLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [templateId, loaded, templateLoaded]);

  // Blank canvas (no template) → no permission map; everything is editable.
  useEffect(() => {
    if (!templateId) useTemplateStore.getState().reset();
  }, [templateId]);

  return (
    <div className="flex h-dvh w-screen flex-col sm:p-3">
      <div className="ve-frame flex min-h-0 flex-1 flex-col overflow-hidden">
        <Navbar
          projectName={projectName}
          user={null}
          stateManager={stateManager}
          setProjectName={setProjectName}
          templateId={templateId ?? null}
          templateStatus={templateStatus}
          setTemplateStatus={setTemplateStatus}
          editorMode={editorMode}
        />

        {/* ── Middle row: rail · menu panel · scene · properties ─────────── */}
        <div className="flex min-h-0 flex-1 gap-2 px-2 sm:gap-2.5 sm:px-2.5">
          {editorMode ? (
            <EditorSimpleLayout
              isLargeScreen={isLargeScreen}
              templateName={projectName}
              sceneContainer={
                <SceneCard
                  sceneRef={sceneRef}
                  stateManager={stateManager}
                  editorMode
                />
              }
            />
          ) : (
            <>
              {isLargeScreen && <MenuList />}
              {isLargeScreen && showMenuItem && <MenuPanel />}

              <SceneCard sceneRef={sceneRef} stateManager={stateManager} />

              <div className="ve-card relative hidden w-[320px] shrink-0 flex-col overflow-visible lg:flex">
                <ControlItem />
                {/* Pickers open to the left of the properties panel */}
                <FloatingControl />
              </div>
            </>
          )}
        </div>

        {/* ── Full-width timeline card: layers · tracks · action bar ─────── */}
        <div className="shrink-0 p-2 sm:p-2.5">
          <div className="ve-card overflow-hidden">
            <div className="flex">
              {!editorMode && isLargeScreen && (
                <LayersPanel stateManager={stateManager} />
              )}
              <div className="min-w-0 flex-1">
                {playerRef && <Timeline stateManager={stateManager} />}
              </div>
            </div>
            {!editorMode && <TimelineToolbar />}
          </div>
        </div>

        {/* ── Small-screen menus (drawer lives inside MenuListHorizontal) ── */}
        {!editorMode && !isLargeScreen && !trackItem && loaded && (
          <MenuListHorizontal />
        )}
        {!editorMode && !isLargeScreen && trackItem && <ControlItemHorizontal />}
      </div>
    </div>
  );
};

export default Editor;

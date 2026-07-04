import React, { useEffect, useState } from "react";
import {
  IAudio,
  ICaption,
  IImage,
  IText,
  ITrackItem,
  ITrackItemAndDetails,
  IVideo
} from "@designcombo/types";
import {
  Film,
  Image as ImageIcon,
  Music,
  Settings2,
  Subtitles,
  Type
} from "lucide-react";
import BasicText from "./basic-text";
import BasicImage from "./basic-image";
import BasicVideo from "./basic-video";
import BasicAudio from "./basic-audio";
import BasicCaption from "./basic-caption";
import ProjectPanel from "../project-panel";
import useStore from "../store/use-store";
import useLayoutStore from "../store/use-layout-store";

const TYPE_META: Record<string, { label: string; icon: typeof Type }> = {
  text: { label: "Text", icon: Type },
  caption: { label: "Caption", icon: Subtitles },
  image: { label: "Photo", icon: ImageIcon },
  video: { label: "Video", icon: Film },
  audio: { label: "Audio", icon: Music }
};

const ActiveControlItem = ({
  trackItem
}: {
  trackItem?: ITrackItemAndDetails;
}) => {
  if (!trackItem) {
    return null;
  }
  return (
    <>
      {
        {
          text: <BasicText trackItem={trackItem as ITrackItem & IText} />,
          caption: (
            <BasicCaption trackItem={trackItem as ITrackItem & ICaption} />
          ),
          image: <BasicImage trackItem={trackItem as ITrackItem & IImage} />,
          video: <BasicVideo trackItem={trackItem as ITrackItem & IVideo} />,
          audio: <BasicAudio trackItem={trackItem as ITrackItem & IAudio} />
        }[trackItem.type as "text"]
      }
    </>
  );
};

/**
 * Right properties card. With a single selection it renders the type-specific
 * editor; with no selection it shows the Project panel (format, quality,
 * scene info). The menu library lives in its own floating panel now.
 */
export const ControlItem = () => {
  const { activeIds, trackItemsMap, transitionsMap } = useStore();
  const [trackItem, setTrackItem] = useState<ITrackItem | null>(null);
  const { setTrackItem: setLayoutTrackItem } = useLayoutStore();

  useEffect(() => {
    if (activeIds.length === 1) {
      const [id] = activeIds;
      const item = trackItemsMap[id];
      if (item) {
        setTrackItem(item);
        setLayoutTrackItem(item);
      } else {
        console.log(transitionsMap[id]);
        setTrackItem(null);
        setLayoutTrackItem(null);
      }
    } else {
      setTrackItem(null);
      setLayoutTrackItem(null);
    }
  }, [activeIds, trackItemsMap, transitionsMap, setLayoutTrackItem]);

  const meta = trackItem
    ? (TYPE_META[trackItem.type] ?? { label: "Properties", icon: Settings2 })
    : { label: "Project", icon: Settings2 };
  const HeaderIcon = meta.icon;

  return (
    <div className="flex h-full w-full min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-border/70 px-4">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-secondary text-[var(--primary)]">
          <HeaderIcon className="h-3.5 w-3.5" />
        </span>
        <span className="text-sm font-semibold text-foreground">
          {meta.label}
        </span>
      </div>
      <div className="min-h-0 flex-1">
        {trackItem ? (
          <ActiveControlItem trackItem={trackItem} />
        ) : (
          <ProjectPanel />
        )}
      </div>
    </div>
  );
};

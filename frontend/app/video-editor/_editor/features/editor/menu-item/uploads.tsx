import { useMemo, useState } from "react";
import { ADD_AUDIO, ADD_IMAGE, ADD_VIDEO } from "@designcombo/state";
import { dispatch } from "@designcombo/events";
import { ScrollArea } from "@editor/components/ui/scroll-area";
import {
  Music,
  Image as ImageIcon,
  Video as VideoIcon,
  Loader2,
  Plus,
  Search,
  ArrowDownAZ,
  Clock,
  UploadIcon,
  Upload
} from "lucide-react";
import { cn } from "@editor/lib/utils";
import { generateId } from "@designcombo/timeline";
import { Button } from "@editor/components/ui/button";
import useUploadStore from "../store/use-upload-store";
import ModalUpload from "@editor/components/modal-upload";

const uploadName = (u: any) =>
  u.file?.name || u.fileName || u.url || "";

type MediaFilter = "all" | "video" | "image" | "audio";
type MediaSort = "recent" | "name";

export const Uploads = () => {
  const { setShowUploadModal, uploads, pendingUploads, activeUploads } =
    useUploadStore();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<MediaFilter>("all");
  const [sort, setSort] = useState<MediaSort>("recent");

  // Client-side search + sort over the user's library (new feature).
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = q
      ? uploads.filter((u: any) =>
          String(uploadName(u)).toLowerCase().includes(q)
        )
      : [...uploads];
    if (sort === "name") {
      list = list.sort((a: any, b: any) =>
        String(uploadName(a)).localeCompare(String(uploadName(b)))
      );
    } else {
      // Most-recent first (uploads are appended in chronological order).
      list = list.reverse();
    }
    return list;
  }, [uploads, query, sort]);

  const show = (k: MediaFilter) => filter === "all" || filter === k;

  // Group completed uploads by type
  const videos = filtered.filter(
    (upload) => upload.type?.startsWith("video/") || upload.type === "video"
  );
  const images = filtered.filter(
    (upload) => upload.type?.startsWith("image/") || upload.type === "image"
  );
  const audios = filtered.filter(
    (upload) => upload.type?.startsWith("audio/") || upload.type === "audio"
  );

  const handleAddVideo = (video: any) => {
    const srcVideo = video.metadata?.uploadedUrl || video.url;

    dispatch(ADD_VIDEO, {
      payload: {
        id: generateId(),
        details: {
          src: srcVideo
        },
        metadata: {
          previewUrl: ""
        }
      },
      options: {
        resourceId: "main",
        scaleMode: "fit"
      }
    });
  };

  const handleAddImage = (image: any) => {
    const srcImage = image.metadata?.uploadedUrl || image.url;

    dispatch(ADD_IMAGE, {
      payload: {
        id: generateId(),
        type: "image",
        display: {
          from: 0,
          to: 5000
        },
        details: {
          src: srcImage
        },
        metadata: {}
      },
      options: {}
    });
  };

  const handleAddAudio = (audio: any) => {
    const srcAudio = audio.metadata?.uploadedUrl || audio.url;
    dispatch(ADD_AUDIO, {
      payload: {
        id: generateId(),
        type: "audio",
        details: {
          src: srcAudio
        },
        metadata: {}
      },
      options: {}
    });
  };

  const noUploads =
    pendingUploads.length === 0 &&
    activeUploads.length === 0 &&
    videos.length === 0 &&
    images.length === 0 &&
    audios.length === 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ModalUpload />

      {/* Upload CTA + library search */}
      <div className="flex flex-col gap-2.5 p-4 pb-3">
        <Button
          className="w-full cursor-pointer rounded-xl"
          onClick={() => setShowUploadModal(true)}
        >
          <UploadIcon className="h-4 w-4" />
          <span className="ml-1.5">Upload media</span>
        </Button>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your library…"
            className="h-9 w-full rounded-xl border border-border bg-secondary pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-[var(--primary)]/50 focus:outline-none"
          />
        </div>

        {/* Type filter + sort */}
        <div className="flex items-center gap-1.5">
          <div className="flex flex-1 items-center gap-1">
            {(
              [
                ["all", "All"],
                ["video", "Video"],
                ["image", "Photo"],
                ["audio", "Audio"]
              ] as [MediaFilter, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className={cn(
                  "h-7 rounded-lg px-2 text-[11px] font-medium transition-colors",
                  filter === k
                    ? "bg-[rgba(75,166,220,0.14)] text-[var(--primary)]"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            onClick={() => setSort((s) => (s === "recent" ? "name" : "recent"))}
            title={sort === "recent" ? "Sorted by recent" : "Sorted by name"}
            className="grid h-7 w-7 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Toggle sort"
          >
            {sort === "recent" ? (
              <Clock className="h-3.5 w-3.5" />
            ) : (
              <ArrowDownAZ className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        <p className="text-[10px] leading-snug text-muted-foreground">
          Uploads are kept on the platform for 7 days.
        </p>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        {noUploads && (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-muted-foreground">
            <Upload size={32} className="opacity-50" />
            <span className="text-sm">
              {uploads.length === 0 ? "No uploads yet" : "No matches found"}
            </span>
          </div>
        )}

        {/* Uploads in Progress Section */}
        {(pendingUploads.length > 0 || activeUploads.length > 0) && (
          <div className="px-4 pb-2">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              Uploads in Progress
            </div>
            <div className="flex flex-col gap-2">
              {pendingUploads.map((upload) => (
                <div key={upload.id} className="flex items-center gap-2">
                  <span className="flex-1 truncate text-xs">
                    {upload.file?.name || upload.url || "Unknown"}
                  </span>
                  <span className="text-xs text-muted-foreground">Pending</span>
                </div>
              ))}
              {activeUploads.map((upload) => (
                <div key={upload.id} className="flex items-center gap-2">
                  <span className="flex-1 truncate text-xs">
                    {upload.file?.name || upload.url || "Unknown"}
                  </span>
                  <div className="flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                    <span className="text-xs">{upload.progress ?? 0}%</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {upload.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-6 px-4 pb-4">
          {show("video") && (
            <UploadSection
              title="Videos"
              icon={VideoIcon}
              items={videos}
              onAdd={handleAddVideo}
            />
          )}
          {show("image") && (
            <UploadSection
              title="Photos"
              icon={ImageIcon}
              items={images}
              onAdd={handleAddImage}
              withThumb
            />
          )}
          {show("audio") && (
            <UploadSection
              title="Audio"
              icon={Music}
              items={audios}
              onAdd={handleAddAudio}
            />
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

const UploadSection = ({
  title,
  icon: Icon,
  items,
  onAdd,
  withThumb
}: {
  title: string;
  icon: typeof VideoIcon;
  items: any[];
  onAdd: (item: any) => void;
  withThumb?: boolean;
}) => {
  if (items.length === 0) return null;
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <Icon className="h-4 w-4 text-[var(--primary)]" />
        <span className="text-sm font-medium">{title}</span>
        <span className="text-[10px] text-muted-foreground">{items.length}</span>
      </div>
      <div className="grid max-w-full grid-cols-3 gap-2">
        {items.map((item, idx) => {
          const src = item.metadata?.uploadedUrl || item.url;
          return (
            <div className="flex w-full flex-col gap-1" key={item.id || idx}>
              <button
                className="group relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-secondary transition-colors hover:border-[var(--primary)]/50"
                onClick={() => onAdd(item)}
                title={uploadName(item)}
              >
                {withThumb && src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={src}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <Icon className="h-6 w-6 text-muted-foreground" />
                )}
                <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                  <Plus className="h-5 w-5 text-white" />
                </span>
              </button>
              <div className="w-full truncate text-center text-[10px] text-muted-foreground">
                {uploadName(item) || title}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

import useStore from "../store/use-store";
import { useEffect, useRef, useState } from "react";
import { Droppable } from "@editor/components/ui/droppable";
import { Loader2, PlusIcon } from "lucide-react";
import { DroppableArea } from "./droppable";
import { dispatch } from "@designcombo/events";
import { ADD_AUDIO, ADD_IMAGE, ADD_VIDEO } from "@designcombo/state";
import { generateId } from "@designcombo/timeline";
import { processUpload } from "@editor/utils/upload-service";

const SceneEmpty = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [desiredSize, setDesiredSize] = useState({ width: 0, height: 0 });
  const { size } = useStore();

  useEffect(() => {
    const container = containerRef.current!;
    const PADDING = 96;
    const containerHeight = container.clientHeight - PADDING;
    const containerWidth = container.clientWidth - PADDING;
    const { width, height } = size;

    const desiredZoom = Math.min(
      containerWidth / width,
      containerHeight / height
    );
    setDesiredSize({
      width: width * desiredZoom,
      height: height * desiredZoom
    });
    setIsLoading(false);
  }, [size]);

  // Upload each picked file to the platform, then drop it straight onto the
  // timeline (video / image / audio) using the returned media URL.
  const onSelectFiles = async (files: File[]) => {
    if (!files?.length) return;
    setIsUploading(true);
    try {
      for (const file of files) {
        try {
          const data = await processUpload(
            generateId(),
            { file },
            { onProgress: () => {}, onStatus: () => {} }
          );
          const src = data?.metadata?.uploadedUrl || data?.url;
          if (!src) continue;
          const kind =
            data?.type || (file.type ? file.type.split("/")[0] : "");
          const payload = { id: generateId(), details: { src } };
          if (kind === "video") {
            dispatch(ADD_VIDEO, {
              payload,
              options: { resourceId: "main", scaleMode: "fit" },
            });
          } else if (kind === "image") {
            dispatch(ADD_IMAGE, { payload, options: { scaleMode: "fit" } });
          } else if (kind === "audio") {
            dispatch(ADD_AUDIO, { payload });
          }
        } catch (err) {
          console.error("Upload failed:", err);
        }
      }
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className="absolute z-50 flex h-full w-full flex-1 items-center justify-center bg-card p-6"
    >
      {!isLoading ? (
        <Droppable
          maxFileCount={10}
          maxSize={500 * 1024 * 1024}
          disabled={isUploading}
          onValueChange={onSelectFiles}
          className="flex h-full w-full flex-1 items-center justify-center"
        >
          <DroppableArea
            onDragStateChange={setIsDraggingOver}
            className={`flex w-full max-w-md flex-col items-center justify-center gap-4 rounded-[24px] border-2 border-dashed px-8 py-14 text-center transition-colors duration-200 ease-in-out ${
              isDraggingOver
                ? "border-[var(--primary)] bg-[rgba(75,166,220,0.08)]"
                : "border-border bg-secondary/40"
            }`}
          >
            <div className="ve-glow grid h-14 w-14 cursor-pointer place-items-center rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] transition-transform hover:scale-105">
              {isUploading ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <PlusIcon className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-foreground">
                {isUploading ? "Uploading…" : "Start your video"}
              </p>
              <p className="text-xs text-muted-foreground">
                Click to upload, or drag and drop video, photos or audio here
              </p>
              <p className="text-[10px] text-muted-foreground/70">
                Uploads are kept on the platform for 7 days
              </p>
            </div>
          </DroppableArea>
        </Droppable>
      ) : (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-card">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      )}
    </div>
  );
};

export default SceneEmpty;

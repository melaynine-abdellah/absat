"use client";
import { useState } from "react";
import { dispatch } from "@designcombo/events";
import { ADD_VIDEO, EDIT_OBJECT } from "@designcombo/state";
import { generateId } from "@designcombo/timeline";
import { processUpload } from "@editor/utils/upload-service";

/**
 * Uploads a single video file and places it on the timeline. When `replaceId`
 * is given, swaps the source of that existing item (EDIT_OBJECT re-resolves the
 * new clip's dimensions/duration); otherwise adds it as the main video track.
 */
export function useVideoUpload() {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(false);

  const uploadVideo = async (file: File, replaceId?: string): Promise<string | null> => {
    setUploading(true);
    setProgress(0);
    setError(false);
    try {
      const data = await processUpload(
        generateId(),
        { file },
        {
          onProgress: (_id, p) => setProgress(p),
          onStatus: () => {},
        },
      );
      const result = Array.isArray(data) ? data[0] : data;
      const src = result?.metadata?.uploadedUrl ?? result?.url;
      if (!src) throw new Error("no source url");

      if (replaceId) {
        dispatch(EDIT_OBJECT, { payload: { [replaceId]: { details: { src } } } });
      } else {
        dispatch(ADD_VIDEO, {
          payload: { id: generateId(), details: { src } },
          options: { resourceId: "main", scaleMode: "fit" },
        });
      }
      return src;
    } catch {
      setError(true);
      return null;
    } finally {
      setUploading(false);
    }
  };

  return { uploadVideo, uploading, progress, error };
}

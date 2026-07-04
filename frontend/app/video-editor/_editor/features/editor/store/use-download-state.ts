import { IDesign } from "@designcombo/types";
import { create } from "zustand";
interface Output {
  url: string;
  type: string;
}

export type ExportQuality = "720p" | "1080p" | "4k";

interface DownloadState {
  projectId: string;
  exporting: boolean;
  exportType: "json" | "mp4";
  quality: ExportQuality;
  progress: number;
  output?: Output;
  payload?: IDesign;
  displayProgressModal: boolean;
  actions: {
    setProjectId: (projectId: string) => void;
    setExporting: (exporting: boolean) => void;
    setExportType: (exportType: "json" | "mp4") => void;
    setQuality: (quality: ExportQuality) => void;
    setProgress: (progress: number) => void;
    setState: (state: Partial<DownloadState>) => void;
    setOutput: (output: Output) => void;
    startExport: () => void;
    setDisplayProgressModal: (displayProgressModal: boolean) => void;
  };
}

/** Scale the design size to the target export quality, preserving aspect. */
function sizeForQuality(
  size: { width: number; height: number },
  quality: ExportQuality,
) {
  const target =
    quality === "720p" ? 720 : quality === "1080p" ? 1080 : 2160;
  const shortSide = Math.min(size.width, size.height);
  if (!shortSide || shortSide === target) return size;
  const factor = target / shortSide;
  // Even dimensions keep video encoders happy.
  const even = (n: number) => Math.round((n * factor) / 2) * 2;
  return { width: even(size.width), height: even(size.height) };
}

//const baseUrl = "https://api.combo.sh/v1";

export const useDownloadState = create<DownloadState>((set, get) => ({
  projectId: "",
  exporting: false,
  exportType: "mp4",
  quality: "1080p",
  progress: 0,
  displayProgressModal: false,
  actions: {
    setProjectId: (projectId) => set({ projectId }),
    setExporting: (exporting) => set({ exporting }),
    setExportType: (exportType) => set({ exportType }),
    setQuality: (quality) => set({ quality }),
    setProgress: (progress) => set({ progress }),
    setState: (state) => set({ ...state }),
    setOutput: (output) => set({ output }),
    setDisplayProgressModal: (displayProgressModal) =>
      set({ displayProgressModal }),
    startExport: async () => {
      try {
        // Set exporting to true at the start
        set({ exporting: true, displayProgressModal: true });

        // Assume payload to be stored in the state for POST request
        const { payload } = get();

        if (!payload) throw new Error("Payload is not defined");

        // Step 1: POST request to start rendering
        const response = await fetch(`/api/render`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            design: payload,
            options: {
              fps: 30,
              // Export size follows the selected quality (720p/1080p/4K),
              // scaled from the design aspect. Extra fields are ignored by
              // older render backends, so this stays backward-compatible.
              size: sizeForQuality(payload.size, get().quality),
              quality: get().quality,
              format: "mp4"
            }
          })
        });

        if (!response.ok) throw new Error("Failed to submit export request.");

        const jobInfo = await response.json();
        const jobId = jobInfo.render.id;

        // Step 2 & 3: Polling for status updates
        const checkStatus = async () => {
          const statusResponse = await fetch(`/api/render/${jobId}`, {
            headers: {
              "Content-Type": "application/json"
            }
          });

          if (!statusResponse.ok)
            throw new Error("Failed to fetch export status.");

          const statusInfo = await statusResponse.json();
          const { status, progress, presigned_url: url } = statusInfo.render;

          set({ progress });

          if (status === "COMPLETED") {
            set({ exporting: false, output: { url, type: get().exportType } });
          } else if (status === "PROCESSING" || status === "PENDING") {
            setTimeout(checkStatus, 2500);
          } else {
            // FAILED or unknown — stop polling and close the modal.
            console.error("Render job failed or returned unexpected status:", status);
            set({ exporting: false, displayProgressModal: false });
          }
        };

        checkStatus();
      } catch (error) {
        console.error(error);
        set({ exporting: false });
      }
    }
  }
}));

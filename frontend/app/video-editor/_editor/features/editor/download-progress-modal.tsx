import { Dialog, DialogContent } from "@editor/components/ui/dialog";
import { useDownloadState } from "./store/use-download-state";
import { Button } from "@editor/components/ui/button";
import { CircleCheckIcon, Download, XIcon } from "lucide-react";
import { DialogDescription, DialogTitle } from "@radix-ui/react-dialog";
import { download } from "@editor/utils/download";

const DownloadProgressModal = () => {
  const { progress, displayProgressModal, output, quality, actions } =
    useDownloadState();
  const isCompleted = progress === 100;

  const handleDownload = async () => {
    if (output?.url) {
      await download(output.url, "untitled.mp4");
    }
  };
  return (
    <Dialog
      open={displayProgressModal}
      onOpenChange={actions.setDisplayProgressModal}
    >
      <DialogContent className="ve-glass flex h-[420px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[520px]" style={{ borderRadius: 24 }}>
        <DialogTitle className="hidden" />
        <DialogDescription className="hidden" />
        <XIcon
          onClick={() => actions.setDisplayProgressModal(false)}
          className="absolute right-4 top-5 h-5 w-5 text-muted-foreground hover:cursor-pointer hover:text-foreground"
        />
        <div className="flex h-14 items-center border-b border-border/70 px-5 text-sm font-semibold">
          Export
        </div>
        {isCompleted ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5">
            <div className="ve-glow grid h-14 w-14 place-items-center rounded-full bg-[rgba(75,166,220,0.14)] text-[var(--primary)]">
              <CircleCheckIcon className="h-7 w-7" />
            </div>
            <div className="flex flex-col items-center gap-1 text-center">
              <div className="text-base font-bold">Export complete</div>
              <div className="text-xs text-muted-foreground">
                Your {quality.toUpperCase()} video is ready to download.
              </div>
            </div>
            <Button onClick={handleDownload} className="ve-pill h-10 gap-1.5 border-0 px-6">
              <Download className="h-4 w-4" />
              Download
            </Button>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8">
            <div className="text-5xl font-bold tabular-nums text-[var(--primary)]">
              {Math.floor(progress)}%
            </div>
            {/* Progress track */}
            <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-[var(--primary)] transition-all duration-500"
                style={{ width: `${Math.min(progress, 100)}%` }}
              />
            </div>
            <div className="text-sm font-semibold">Exporting…</div>
            <div className="text-center text-xs leading-relaxed text-muted-foreground">
              <div>Closing the browser will not cancel the export.</div>
              <div>The video will be saved in your space.</div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default DownloadProgressModal;

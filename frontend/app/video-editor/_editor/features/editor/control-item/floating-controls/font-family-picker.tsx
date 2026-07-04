import { useEffect, useRef, useState } from "react";
import { ScrollArea } from "@editor/components/ui/scroll-area";
import { Input } from "@editor/components/ui/input";
import { Button } from "@editor/components/ui/button";
import { Loader2, Upload } from "lucide-react";
import { ICompactFont, IFont } from "../../interfaces/editor";
import useDataState from "../../store/use-data-state";
import { dispatch } from "@designcombo/events";
import { EDIT_OBJECT } from "@designcombo/state";
import { loadFonts } from "../../utils/fonts";
import { processUpload } from "@editor/utils/upload-service";
import { generateId } from "@designcombo/timeline";

interface FontFamilyPickerProps {
  handleAdd?: (font: any) => void;
}

/**
 * A single font row. Lazily loads its font face when scrolled into view so the
 * family name renders as a real preview without fetching every font up front.
 */
const FontRow = ({
  font,
  onSelect,
  loading,
}: {
  font: ICompactFont;
  onSelect: (f: ICompactFont) => void;
  loading: boolean;
}) => {
  const ref = useRef<HTMLButtonElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          io.disconnect();
          loadFonts([
            { name: font.default.family, url: font.default.url },
          ]).then(() => setLoaded(true));
        }
      },
      { root: null, rootMargin: "100px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [font]);

  return (
    <button
      ref={ref}
      onClick={() => onSelect(font)}
      className="flex h-10 flex-none items-center px-3 text-left text-base hover:bg-zinc-800/50"
      style={{ fontFamily: loaded ? font.default.family : undefined }}
      title={font.family}
    >
      {loading ? (
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </span>
      ) : (
        <span className="truncate">{font.family}</span>
      )}
    </button>
  );
};

const FontFamilyPicker = ({ handleAdd }: FontFamilyPickerProps) => {
  const { compactFonts, addFonts } = useDataState();
  const [search, setSearch] = useState("");
  const [loadingFont, setLoadingFont] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFontSelect = async (font: ICompactFont) => {
    setLoadingFont(font.family);
    const fontUrl = font.default.url;
    const fontFamily = font.default.family;
    await loadFonts([{ name: fontFamily, url: fontUrl }]);

    if (handleAdd) {
      handleAdd({ fontFamily, fontUrl });
    } else {
      dispatch(EDIT_OBJECT, {
        payload: { details: { fontFamily, fontUrl } },
      });
    }
    setLoadingFont(null);
  };

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploading(true);
    try {
      const newFonts: IFont[] = [];
      for (const file of files) {
        const data = await processUpload(
          generateId(),
          { file },
          { onProgress: () => {}, onStatus: () => {} }
        );
        const url = data?.metadata?.uploadedUrl || data?.url;
        if (!url) continue;
        // Derive a family name from the file name (strip extension).
        const family = file.name.replace(/\.[^.]+$/, "");
        await loadFonts([{ name: family, url }]);
        const now = new Date().toISOString();
        newFonts.push({
          id: `upload-${family}-${generateId()}`,
          family,
          fullName: family,
          postScriptName: family,
          preview: "",
          style: family,
          url,
          category: "uploaded",
          createdAt: now,
          updatedAt: now,
          userId: null,
        });
      }
      if (newFonts.length) addFonts(newFonts);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const filteredFonts = compactFonts.filter((font) =>
    font.family.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="absolute right-full top-2 z-200 mr-2 flex max-h-[70vh] w-64 flex-col gap-2 overflow-hidden rounded-2xl border bg-popover py-2 shadow-xl">
      <div className="flex flex-col gap-2 px-3">
        <input
          ref={fileInputRef}
          type="file"
          accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={handleUploadClick}
          disabled={uploading}
        >
          {uploading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Upload className="mr-2 h-4 w-4" />
          )}
          Upload font
        </Button>
        <Input
          placeholder="Search fonts..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8"
        />
      </div>
      <ScrollArea className="h-[300px]">
        <div className="flex flex-col">
          {filteredFonts.map((font) => (
            <FontRow
              key={font.family}
              font={font}
              onSelect={handleFontSelect}
              loading={loadingFont === font.family}
            />
          ))}
          {filteredFonts.length === 0 && (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">
              No fonts found
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

export default FontFamilyPicker;

import { create } from "zustand";
import { IFont, ICompactFont } from "../interfaces/editor";
import { getCompactFontData } from "../utils/fonts";

interface DataState {
  fonts: IFont[];
  compactFonts: ICompactFont[];
  setFonts: (fonts: IFont[]) => void;
  setCompactFonts: (compactFonts: ICompactFont[]) => void;
  /** Append newly uploaded font(s) and keep compactFonts in sync. */
  addFonts: (fonts: IFont[]) => void;
}

const useDataState = create<DataState>((set, get) => ({
  fonts: [],
  compactFonts: [],
  setFonts: (fonts) => set({ fonts }),
  setCompactFonts: (compactFonts) => set({ compactFonts }),
  addFonts: (newFonts) => {
    const existing = get().fonts;
    // De-dupe by id so re-uploading the same font doesn't pile up.
    const ids = new Set(existing.map((f) => f.id));
    const merged = [...existing, ...newFonts.filter((f) => !ids.has(f.id))];
    set({ fonts: merged, compactFonts: getCompactFontData(merged) });
  },
}));

export default useDataState;

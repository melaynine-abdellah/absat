import { create } from "zustand";

/**
 * Per-layer permissions a designer grants to editors when publishing a video
 * template — same contract as the image editor's `editable_layers`:
 *   text  — editor may change the text content
 *   image — editor may replace the media source (video/image/audio)
 *   color — editor may change colors / styling
 *   props — editor may change transform & timing properties
 */
export interface LayerPermissions {
  text: boolean;
  image: boolean;
  color: boolean;
  props: boolean;
}

interface TemplateState {
  /** editable_layers of the currently-loaded template (empty when blank canvas). */
  editableLayers: Record<string, LayerPermissions>;
  /** True once a template with a non-empty permission map has been hydrated. */
  hasPermissionMap: boolean;
  setEditableLayers: (layers: Record<string, LayerPermissions>) => void;
  reset: () => void;
}

export const useTemplateStore = create<TemplateState>((set) => ({
  editableLayers: {},
  hasPermissionMap: false,
  setEditableLayers: (editableLayers) =>
    set({
      editableLayers,
      hasPermissionMap: Object.keys(editableLayers ?? {}).length > 0,
    }),
  reset: () => set({ editableLayers: {}, hasPermissionMap: false }),
}));

const LOCKED: LayerPermissions = { text: false, image: false, color: false, props: false };
const OPEN: LayerPermissions = { text: true, image: true, color: true, props: true };

/**
 * Resolve effective permissions for a track item. Without a permission map
 * (editor working from a blank canvas / own upload) everything is allowed;
 * with a map, unknown items are locked — the designer decides what opens up.
 */
export function permsFor(
  state: Pick<TemplateState, "editableLayers" | "hasPermissionMap">,
  itemId: string,
): LayerPermissions {
  if (!state.hasPermissionMap) return OPEN;
  return state.editableLayers[itemId] ?? LOCKED;
}

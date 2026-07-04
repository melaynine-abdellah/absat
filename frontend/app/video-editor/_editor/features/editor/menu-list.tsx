import { memo, useCallback } from "react";
import useLayoutStore from "./store/use-layout-store";
import { Icons } from "@editor/components/shared/icons";
import { cn } from "@editor/lib/utils";
import { useIsLargeScreen } from "@editor/hooks/use-media-query";

/**
 * Left rail — vertical icon+label buttons that open the floating menu panel.
 * Ids must match the switch in menu-item/menu-item.tsx and the IMenuItem union.
 */
const MENU_ITEMS = [
  {
    id: "uploads",
    icon: Icons.upload,
    label: "Media",
    ariaLabel: "Add and manage uploads",
  },
  {
    id: "videos",
    icon: Icons.video,
    label: "Videos",
    ariaLabel: "Add and manage video content",
  },
  {
    id: "images",
    icon: Icons.image,
    label: "Photos",
    ariaLabel: "Add and manage images",
  },
  {
    id: "audios",
    icon: Icons.audio,
    label: "Audio",
    ariaLabel: "Add and manage audio content",
  },
  {
    id: "texts",
    icon: Icons.type,
    label: "Text",
    ariaLabel: "Add and edit text elements",
  },
  {
    id: "captions",
    icon: Icons.captions,
    label: "Captions",
    ariaLabel: "Add and edit captions",
  },
  {
    id: "transitions",
    icon: Icons.transition,
    label: "Transitions",
    ariaLabel: "Add transition effects",
  },
  {
    id: "ai-voice",
    icon: Icons.volume,
    label: "AI Voice",
    ariaLabel: "Generate AI voice from text",
  },
  {
    id: "sfx",
    icon: Icons.sfx,
    label: "SFX",
    ariaLabel: "Generate SFX from text",
  },
] as const;

const MenuButton = memo<{
  item: (typeof MENU_ITEMS)[number];
  isActive: boolean;
  onClick: (menuItem: string) => void;
}>(({ item, isActive, onClick }) => {
  const handleClick = useCallback(() => {
    onClick(item.id);
  }, [item.id, onClick]);

  const IconComponent = item.icon;

  return (
    <button
      onClick={handleClick}
      aria-label={item.ariaLabel}
      aria-pressed={isActive}
      className={cn("ve-rail-btn shrink-0", isActive && "ve-rail-btn-active")}
    >
      <IconComponent width={20} height={20} />
      <span className="leading-none">{item.label}</span>
    </button>
  );
});

MenuButton.displayName = "MenuButton";

function MenuList() {
  const {
    setActiveMenuItem,
    setShowMenuItem,
    activeMenuItem,
    showMenuItem,
    drawerOpen,
    setDrawerOpen,
  } = useLayoutStore();

  const isLargeScreen = useIsLargeScreen();

  const handleMenuItemClick = useCallback(
    (menuItem: string) => {
      // Clicking the active item again collapses the panel (desktop).
      if (isLargeScreen && showMenuItem && activeMenuItem === menuItem) {
        setShowMenuItem(false);
        return;
      }
      setActiveMenuItem(menuItem as any);
      // Use drawer on mobile, floating panel on desktop
      if (!isLargeScreen) {
        setDrawerOpen(true);
      } else {
        setShowMenuItem(true);
      }
    },
    [
      isLargeScreen,
      showMenuItem,
      activeMenuItem,
      setActiveMenuItem,
      setDrawerOpen,
      setShowMenuItem,
    ],
  );

  return (
    <div className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 overflow-y-auto py-1">
      {MENU_ITEMS.map((item) => {
        const isActive =
          (drawerOpen && activeMenuItem === item.id) ||
          (showMenuItem && activeMenuItem === item.id);
        return (
          <MenuButton
            key={item.id}
            item={item}
            isActive={isActive}
            onClick={handleMenuItemClick}
          />
        );
      })}
    </div>
  );
}

export default memo(MenuList);

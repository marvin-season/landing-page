import type { ReactNode, RefObject } from "react";
import type { MasonryEntry } from "@/lib/gallery/media-utils";
import type { GalleryMediaItem } from "@/lib/gallery/types";

export type GalleryDensity = "comfortable" | "compact";
export type GallerySourceTab = "static" | "cloud" | "local";
export type GallerySortMode = "default" | "popular";

export interface GallerySourceTabItem {
  id: GallerySourceTab;
  label: string;
  count: number;
}

export interface GalleryStats {
  totalCount: number;
  imageCount: number;
  videoCount: number;
  localCount: number;
}

export interface GalleryMediaCardViewProps {
  item: GalleryMediaItem;
  masked: boolean;
  priority?: boolean;
  onOpen: (id: string) => void;
  onRemove?: (id: string) => void;
}

export interface GalleryLightboxViewProps {
  item: GalleryMediaItem | null;
  items: GalleryMediaItem[];
  currentIndex: number;
  totalCount: number;
  zoomed: boolean;
  onToggleZoom: () => void;
  jellyMode: boolean;
  onToggleJellyMode: () => void;
  jellyRange: number;
  onJellyRangeChange: (value: number) => void;
  jellyElasticity: number;
  onJellyElasticityChange: (value: number) => void;
  jellySoundEnabled: boolean;
  onToggleJellySound: () => void;
  onResetJelly: () => void;
  jellyDisabled?: boolean;
  jellyHint?: string | null;
  jellyStageSlot?: ReactNode;
  onSelectItem: (id: string) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRemove?: (id: string) => void;
}

export type GalleryUploadDestination = "r2" | "local";

export interface GalleryImportDialogViewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeTab: "file" | "url";
  onTabChange: (tab: "file" | "url") => void;
  r2Enabled: boolean;
  uploadDestination: GalleryUploadDestination;
  onUploadDestinationChange: (destination: GalleryUploadDestination) => void;
  busy: boolean;
  albumName: string;
  onAlbumNameChange: (value: string) => void;
  albumSuggestions: string[];
  urlValue: string;
  onUrlValueChange: (value: string) => void;
  urlTitle: string;
  onUrlTitleChange: (value: string) => void;
  urlError: string | null;
  isDraggingFile: boolean;
  onDragStateChange: (dragging: boolean) => void;
  onTriggerFilePicker: () => void;
  onDropFiles: (files: FileList) => void;
  onSubmitExternalUrl: () => void;
}

export interface GalleryViewProps {
  backLinkSlot: ReactNode;
  stats: GalleryStats;
  sourceTabs: GallerySourceTabItem[];
  activeSourceTab: GallerySourceTab;
  onSourceTabChange: (tab: GallerySourceTab) => void;
  sortMode: GallerySortMode;
  onSortModeChange: (mode: GallerySortMode) => void;
  density: GalleryDensity;
  onDensityChange: (density: GalleryDensity) => void;
  masked: boolean;
  onToggleMasked: () => void;
  columns: MasonryEntry[][];
  totalFilteredCount: number;
  hasMore: boolean;
  remainingCount: number;
  loadMoreSentinelRef: RefObject<HTMLDivElement | null>;
  onLoadMore: () => void;
  masonryContainerRef: RefObject<HTMLDivElement | null>;
  onOpenItem: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onOpenImportDialog: () => void;
  lightboxSlot: ReactNode;
  importDialogSlot: ReactNode;
}

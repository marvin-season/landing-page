import type { ReactNode, RefObject } from "react";
import type { MasonryEntry } from "@/lib/gallery/media-utils";
import type {
  GalleryAlbumSummary,
  GalleryMediaItem,
  GalleryMediaKind,
  GalleryTypeFilter,
} from "@/lib/gallery/types";

export type GalleryDensity = "comfortable" | "compact";

export interface GalleryStats {
  totalCount: number;
  imageCount: number;
  videoCount: number;
  localCount: number;
}

export interface GalleryMediaCardViewProps {
  item: GalleryMediaItem;
  masked: boolean;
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
  onSelectItem: (id: string) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRemove?: (id: string) => void;
}

export type ExternalKindChoice = "auto" | GalleryMediaKind;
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
  urlKind: ExternalKindChoice;
  onUrlKindChange: (value: ExternalKindChoice) => void;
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
  albums: GalleryAlbumSummary[];
  allCoverPreviewSrcs: string[];
  selectedAlbum: string;
  onSelectAlbum: (albumId: string) => void;
  typeFilter: GalleryTypeFilter;
  onTypeFilterChange: (filter: GalleryTypeFilter) => void;
  density: GalleryDensity;
  onDensityChange: (density: GalleryDensity) => void;
  masked: boolean;
  onToggleMasked: () => void;
  columns: MasonryEntry[][];
  totalFilteredCount: number;
  masonryContainerRef: RefObject<HTMLDivElement | null>;
  onOpenItem: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onOpenImportDialog: () => void;
  onResetFilters: () => void;
  lightboxSlot: ReactNode;
  importDialogSlot: ReactNode;
}

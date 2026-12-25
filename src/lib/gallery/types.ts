export type GalleryMediaKind = "image" | "video";

export type GalleryMediaSource =
  | "static"
  | "r2"
  | "local-file"
  | "external-url";

export type GalleryTypeFilter = "all" | GalleryMediaKind;

export type GallerySortMode = "default" | "popular" | "resolution";

export interface GalleryMediaItem {
  id: string;
  title: string;
  album: string;
  albumLabel: string;
  kind: GalleryMediaKind;
  source: GalleryMediaSource;
  src: string;
  posterSrc?: string;
  objectKey?: string;
  mimeType?: string;
  width?: number;
  height?: number;
  duration?: number;
  sizeBytes?: number;
  createdAt?: string;
  viewCount?: number;
  lastViewedAt?: string;
}

export interface GalleryAlbumSummary {
  id: string;
  label: string;
  count: number;
  imageCount: number;
  videoCount: number;
  coverSrc?: string;
  coverKind?: GalleryMediaKind;
  previewSrcs: string[];
}

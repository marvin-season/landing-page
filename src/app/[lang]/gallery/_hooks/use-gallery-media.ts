"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  galleryIdbStore,
  type StoredLocalMediaRecord,
} from "@/lib/gallery/idb-store";
import {
  ALL_ALBUM_ID,
  buildAlbumSummaries,
  detectMediaKindFromMime,
  detectMediaKindFromPath,
  filterGalleryItems,
  formatAlbumLabel,
} from "@/lib/gallery/media-utils";
import type {
  GalleryMediaItem,
  GalleryMediaKind,
  GalleryTypeFilter,
} from "@/lib/gallery/types";

interface MediaMetadataProbe {
  width?: number;
  height?: number;
  duration?: number;
}

function probeLocalFileMetadata(
  file: File,
  kind: GalleryMediaKind,
): Promise<MediaMetadataProbe> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    let settled = false;

    const finish = (result: MediaMetadataProbe) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      resolve(result);
    };

    const timer = window.setTimeout(() => finish({}), 4000);

    if (kind === "image") {
      const img = new Image();
      img.onload = () => {
        window.clearTimeout(timer);
        finish({
          width: img.naturalWidth || undefined,
          height: img.naturalHeight || undefined,
        });
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        finish({});
      };
      img.src = objectUrl;
      return;
    }

    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () => {
      window.clearTimeout(timer);
      finish({
        width: video.videoWidth || undefined,
        height: video.videoHeight || undefined,
        duration: Number.isFinite(video.duration) ? video.duration : undefined,
      });
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      finish({});
    };
    video.src = objectUrl;
  });
}

export function useGalleryMedia(initialStaticItems: GalleryMediaItem[]) {
  const [localItems, setLocalItems] = useState<GalleryMediaItem[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<string>(ALL_ALBUM_ID);
  const [typeFilter, setTypeFilter] = useState<GalleryTypeFilter>("all");
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [importBusy, setImportBusy] = useState(false);

  const objectUrlsRef = useRef<Map<string, string>>(new Map());

  const hydrateRecord = useCallback(
    (record: StoredLocalMediaRecord): GalleryMediaItem | null => {
      let src = record.url ?? "";
      if (record.source === "local-file") {
        if (!record.blob) return null;
        const existingUrl = objectUrlsRef.current.get(record.id);
        if (existingUrl) {
          src = existingUrl;
        } else {
          src = URL.createObjectURL(record.blob);
          objectUrlsRef.current.set(record.id, src);
        }
      }

      return {
        id: record.id,
        title: record.title,
        album: record.album,
        albumLabel: formatAlbumLabel(record.album),
        kind: record.kind,
        source: record.source,
        src,
        mimeType: record.mimeType,
        width: record.width,
        height: record.height,
        duration: record.duration,
        sizeBytes: record.sizeBytes,
        createdAt: record.createdAt,
      };
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    galleryIdbStore
      .list()
      .then((records) => {
        if (cancelled) return;
        const hydrated = records
          .map(hydrateRecord)
          .filter((item): item is GalleryMediaItem => item !== null);
        setLocalItems(hydrated);
      })
      .catch(() => {
        // Keep static gallery usable even if IndexedDB is unavailable.
      });

    return () => {
      cancelled = true;
      for (const url of objectUrlsRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      objectUrlsRef.current.clear();
    };
  }, [hydrateRecord]);

  const allItems = useMemo(
    () => [...localItems, ...initialStaticItems],
    [localItems, initialStaticItems],
  );

  const albums = useMemo(() => buildAlbumSummaries(allItems), [allItems]);

  const activeAlbum = useMemo(() => {
    if (selectedAlbum === ALL_ALBUM_ID) return ALL_ALBUM_ID;
    return albums.some((album) => album.id === selectedAlbum)
      ? selectedAlbum
      : ALL_ALBUM_ID;
  }, [albums, selectedAlbum]);

  const filteredItems = useMemo(
    () =>
      filterGalleryItems(allItems, {
        album: activeAlbum,
        typeFilter,
      }),
    [allItems, activeAlbum, typeFilter],
  );

  const activeIndex = useMemo(() => {
    if (!activeItemId) return -1;
    return filteredItems.findIndex((item) => item.id === activeItemId);
  }, [activeItemId, filteredItems]);

  const activeItem = activeIndex >= 0 ? filteredItems[activeIndex] : null;

  const openLightbox = useCallback((id: string) => {
    setActiveItemId(id);
  }, []);

  const closeLightbox = useCallback(() => {
    setActiveItemId(null);
  }, []);

  const goPrev = useCallback(() => {
    if (filteredItems.length <= 1 || activeIndex < 0) return;
    const prevIdx =
      (activeIndex - 1 + filteredItems.length) % filteredItems.length;
    setActiveItemId(filteredItems[prevIdx].id);
  }, [filteredItems, activeIndex]);

  const goNext = useCallback(() => {
    if (filteredItems.length <= 1 || activeIndex < 0) return;
    const nextIdx = (activeIndex + 1) % filteredItems.length;
    setActiveItemId(filteredItems[nextIdx].id);
  }, [filteredItems, activeIndex]);

  const importFiles = useCallback(
    async (
      files: FileList | File[],
      album?: string,
    ): Promise<{ imported: number; skipped: number }> => {
      const fileArray = Array.from(files);
      if (fileArray.length === 0) return { imported: 0, skipped: 0 };

      setImportBusy(true);
      try {
        const added: GalleryMediaItem[] = [];
        let skipped = 0;

        for (const file of fileArray) {
          const kind =
            detectMediaKindFromMime(file.type) ??
            detectMediaKindFromPath(file.name);
          if (!kind) {
            skipped += 1;
            continue;
          }

          const meta = await probeLocalFileMetadata(file, kind);
          const record = await galleryIdbStore.addLocalFile({
            file,
            filename: file.name,
            kind,
            album,
            width: meta.width,
            height: meta.height,
            duration: meta.duration,
          });
          const item = hydrateRecord(record);
          if (item) added.push(item);
        }

        if (added.length > 0) {
          setLocalItems((prev) => [...added, ...prev]);
        }

        return { imported: added.length, skipped };
      } finally {
        setImportBusy(false);
      }
    },
    [hydrateRecord],
  );

  const addExternalUrl = useCallback(
    async (input: {
      url: string;
      kind?: GalleryMediaKind;
      album?: string;
      title?: string;
    }) => {
      setImportBusy(true);
      try {
        const record = await galleryIdbStore.addExternalUrl(input);
        const item = hydrateRecord(record);
        if (item) {
          setLocalItems((prev) => [item, ...prev]);
        }
        return item;
      } finally {
        setImportBusy(false);
      }
    },
    [hydrateRecord],
  );

  const removeLocalItem = useCallback(
    async (id: string) => {
      await galleryIdbStore.remove(id);
      const url = objectUrlsRef.current.get(id);
      if (url) {
        URL.revokeObjectURL(url);
        objectUrlsRef.current.delete(id);
      }

      if (activeItemId === id) {
        if (filteredItems.length <= 1) {
          setActiveItemId(null);
        } else {
          const nextIdx =
            activeIndex + 1 < filteredItems.length
              ? activeIndex + 1
              : Math.max(0, activeIndex - 1);
          const nextItem = filteredItems[nextIdx];
          setActiveItemId(nextItem && nextItem.id !== id ? nextItem.id : null);
        }
      }

      setLocalItems((prev) => prev.filter((item) => item.id !== id));
    },
    [activeItemId, activeIndex, filteredItems],
  );

  const stats = useMemo(() => {
    let imageCount = 0;
    let videoCount = 0;
    for (const item of allItems) {
      if (item.kind === "image") imageCount += 1;
      else videoCount += 1;
    }
    return {
      totalCount: allItems.length,
      imageCount,
      videoCount,
      localCount: localItems.length,
    };
  }, [allItems, localItems.length]);

  return {
    allItems,
    albums,
    filteredItems,
    selectedAlbum: activeAlbum,
    setSelectedAlbum,
    typeFilter,
    setTypeFilter,
    activeItem,
    activeIndex,
    openLightbox,
    closeLightbox,
    goPrev,
    goNext,
    importFiles,
    addExternalUrl,
    removeLocalItem,
    importBusy,
    stats,
  };
}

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
  getExtensionFromPath,
  getGalleryMediaViewKey,
} from "@/lib/gallery/media-utils";
import type { GalleryMediaItem, GalleryMediaKind } from "@/lib/gallery/types";
import type {
  GallerySortMode,
  GallerySourceTab,
  GallerySourceTabItem,
} from "../_types";

interface MediaMetadataProbe {
  width?: number;
  height?: number;
  duration?: number;
}

const FALLBACK_MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".m4v": "video/mp4",
  ".ogv": "video/ogg",
};

function resolveFileContentType(file: File, kind: GalleryMediaKind): string {
  if (file.type?.trim()) return file.type;
  const ext = getExtensionFromPath(file.name);
  return (
    FALLBACK_MIME_BY_EXT[ext] ?? (kind === "video" ? "video/mp4" : "image/jpeg")
  );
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

export function useGalleryMedia(
  initialR2Items: GalleryMediaItem[],
  initialStaticItems: GalleryMediaItem[],
) {
  const [r2Items, setR2Items] = useState<GalleryMediaItem[]>(() =>
    initialR2Items.filter((item) => item.kind === "image"),
  );
  const [staticItems, setStaticItems] = useState<GalleryMediaItem[]>(() =>
    initialStaticItems.filter((item) => item.kind === "image"),
  );
  const [localItems, setLocalItems] = useState<GalleryMediaItem[]>([]);
  const [selectedSourceTab, setSelectedSourceTab] = useState<GallerySourceTab>(
    initialStaticItems.some((item) => item.kind === "image")
      ? "static"
      : "cloud",
  );
  const [sortMode, setSortMode] = useState<GallerySortMode>("default");
  const [selectedAlbum, setSelectedAlbum] = useState<string>(ALL_ALBUM_ID);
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
          .filter((record) => record.kind === "image")
          .map(hydrateRecord)
          .filter((item): item is GalleryMediaItem => item !== null);
        setLocalItems(hydrated);
      })
      .catch(() => {
        // Keep gallery usable even if IndexedDB is unavailable.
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
    () => [...localItems, ...r2Items, ...staticItems],
    [localItems, r2Items, staticItems],
  );

  const sourceTabs = useMemo<GallerySourceTabItem[]>(() => {
    const tabs: GallerySourceTabItem[] = [];
    if (staticItems.length > 0) {
      tabs.push({
        id: "static",
        label: "精选",
        count: staticItems.length,
      });
    }
    if (r2Items.length > 0 || staticItems.length === 0) {
      tabs.push({
        id: "cloud",
        label: "云端",
        count: r2Items.length,
      });
    }
    if (localItems.length > 0) {
      tabs.push({
        id: "local",
        label: "本机",
        count: localItems.length,
      });
    }
    return tabs;
  }, [staticItems.length, localItems.length, r2Items.length]);

  const activeSourceTab = useMemo<GallerySourceTab>(() => {
    if (sourceTabs.some((tab) => tab.id === selectedSourceTab)) {
      return selectedSourceTab;
    }
    return sourceTabs[0]?.id ?? "cloud";
  }, [selectedSourceTab, sourceTabs]);

  const sourceScopedItems = useMemo(() => {
    if (activeSourceTab === "static") return staticItems;
    if (activeSourceTab === "local") return localItems;
    return r2Items;
  }, [activeSourceTab, staticItems, localItems, r2Items]);

  const albums = useMemo(() => buildAlbumSummaries(allItems), [allItems]);

  const activeAlbum = useMemo(() => {
    if (selectedAlbum === ALL_ALBUM_ID) return ALL_ALBUM_ID;
    return albums.some((album) => album.id === selectedAlbum)
      ? selectedAlbum
      : ALL_ALBUM_ID;
  }, [albums, selectedAlbum]);

  const filteredItems = useMemo(() => {
    const filtered = filterGalleryItems(sourceScopedItems, {
      album: activeAlbum,
      typeFilter: "image",
    });
    if (sortMode !== "popular") return filtered;
    return [...filtered].sort((a, b) => {
      const diff = (b.viewCount ?? 0) - (a.viewCount ?? 0);
      if (diff !== 0) return diff;
      return (b.lastViewedAt ?? "").localeCompare(a.lastViewedAt ?? "");
    });
  }, [sourceScopedItems, activeAlbum, sortMode]);

  const activeIndex = useMemo(() => {
    if (!activeItemId) return -1;
    return filteredItems.findIndex((item) => item.id === activeItemId);
  }, [activeItemId, filteredItems]);

  const activeItem = activeIndex >= 0 ? filteredItems[activeIndex] : null;

  const applyViewUpdate = useCallback(
    (itemId: string, viewCount: number, lastViewedAt: string) => {
      const updater = (items: GalleryMediaItem[]) =>
        items.map((item) =>
          item.id === itemId ? { ...item, viewCount, lastViewedAt } : item,
        );
      setR2Items(updater);
      setStaticItems(updater);
    },
    [],
  );

  const trackView = useCallback(
    (item: GalleryMediaItem | undefined) => {
      if (!item) return;
      const mediaKey = getGalleryMediaViewKey(item);
      if (!mediaKey) return;

      const optimisticCount = (item.viewCount ?? 0) + 1;
      const optimisticTime = new Date().toISOString();
      applyViewUpdate(item.id, optimisticCount, optimisticTime);

      void fetch("/api/gallery/views", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaKey,
          title: item.title,
          album: item.album,
          kind: item.kind,
        }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as {
            record?: { viewCount: number; lastViewedAt: string };
          };
          if (data.record) {
            applyViewUpdate(
              item.id,
              data.record.viewCount,
              data.record.lastViewedAt,
            );
          }
        })
        .catch(() => {
          // Keep optimistic UI non-blocking if network fails.
        });
    },
    [applyViewUpdate],
  );

  const openLightbox = useCallback(
    (id: string) => {
      setActiveItemId(id);
      const target = filteredItems.find((item) => item.id === id);
      trackView(target);
    },
    [filteredItems, trackView],
  );

  const closeLightbox = useCallback(() => {
    setActiveItemId(null);
  }, []);

  const goPrev = useCallback(() => {
    if (filteredItems.length <= 1 || activeIndex < 0) return;
    const prevIdx =
      (activeIndex - 1 + filteredItems.length) % filteredItems.length;
    const prevItem = filteredItems[prevIdx];
    setActiveItemId(prevItem.id);
    trackView(prevItem);
  }, [filteredItems, activeIndex, trackView]);

  const goNext = useCallback(() => {
    if (filteredItems.length <= 1 || activeIndex < 0) return;
    const nextIdx = (activeIndex + 1) % filteredItems.length;
    const nextItem = filteredItems[nextIdx];
    setActiveItemId(nextItem.id);
    trackView(nextItem);
  }, [filteredItems, activeIndex, trackView]);

  const importFilesToLocal = useCallback(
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
          if (kind !== "image") {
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

  const uploadFilesToR2 = useCallback(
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
          if (kind !== "image") {
            skipped += 1;
            continue;
          }

          const contentType = resolveFileContentType(file, kind);
          const meta = await probeLocalFileMetadata(file, kind);

          const signRes = await fetch("/api/gallery/upload-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: file.name,
              contentType,
              album,
            }),
          });
          if (!signRes.ok) {
            throw new Error("无法获取云端上传签名");
          }

          const signed = (await signRes.json()) as {
            id: string;
            objectKey: string;
            album: string;
            kind: GalleryMediaKind;
            title: string;
            contentType: string;
            uploadUrl: string;
          };

          const putRes = await fetch(signed.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": signed.contentType },
            body: file,
          });
          if (!putRes.ok) {
            throw new Error("直传云端存储失败，请检查存储桶 CORS 配置");
          }

          const commitRes = await fetch("/api/gallery/assets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: signed.id,
              objectKey: signed.objectKey,
              album: signed.album,
              title: signed.title,
              kind: signed.kind,
              mimeType: signed.contentType,
              width: meta.width,
              height: meta.height,
              duration: meta.duration,
              sizeBytes: file.size || undefined,
            }),
          });
          if (!commitRes.ok) {
            throw new Error("保存云端元数据失败");
          }

          const committed = (await commitRes.json()) as {
            item: GalleryMediaItem;
          };
          added.push(committed.item);
        }

        if (added.length > 0) {
          setR2Items((prev) => [...added, ...prev]);
        }

        return { imported: added.length, skipped };
      } finally {
        setImportBusy(false);
      }
    },
    [],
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

  const advanceLightboxBeforeDelete = useCallback(
    (id: string) => {
      if (activeItemId !== id) return;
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
    },
    [activeItemId, activeIndex, filteredItems],
  );

  const removeItem = useCallback(
    async (id: string) => {
      const target = allItems.find((item) => item.id === id);
      if (!target || target.source === "static") return;

      if (target.source === "r2") {
        const res = await fetch("/api/gallery/assets", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        if (!res.ok) {
          throw new Error("删除云端资源失败");
        }
        advanceLightboxBeforeDelete(id);
        setR2Items((prev) => prev.filter((item) => item.id !== id));
        return;
      }

      await galleryIdbStore.remove(id);
      const url = objectUrlsRef.current.get(id);
      if (url) {
        URL.revokeObjectURL(url);
        objectUrlsRef.current.delete(id);
      }
      advanceLightboxBeforeDelete(id);
      setLocalItems((prev) => prev.filter((item) => item.id !== id));
    },
    [advanceLightboxBeforeDelete, allItems],
  );

  const stats = useMemo(() => {
    let imageCount = 0;
    let videoCount = 0;
    for (const item of sourceScopedItems) {
      if (item.kind === "image") imageCount += 1;
      else videoCount += 1;
    }
    return {
      totalCount: sourceScopedItems.length,
      imageCount,
      videoCount,
      localCount: localItems.length,
    };
  }, [sourceScopedItems, localItems.length]);

  return {
    allItems,
    albums,
    sourceTabs,
    activeSourceTab,
    setSelectedSourceTab,
    sortMode,
    setSortMode,
    filteredItems,
    selectedAlbum: activeAlbum,
    setSelectedAlbum,
    activeItem,
    activeIndex,
    openLightbox,
    closeLightbox,
    goPrev,
    goNext,
    importFilesToLocal,
    uploadFilesToR2,
    addExternalUrl,
    removeItem,
    importBusy,
    stats,
  };
}

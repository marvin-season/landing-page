"use client";

import { DsIcon, Toaster, toast } from "@landing-page/design-system";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@/components/link/link";
import { DEFAULT_JELLY_OPTIONS } from "@/lib/gallery/jelly-engine";
import {
  createJellySoundPlayer,
  type JellySoundPlayer,
  readJellySoundPreference,
  writeJellySoundPreference,
} from "@/lib/gallery/jelly-sound";
import {
  ALL_ALBUM_ID,
  distributeMasonryColumns,
} from "@/lib/gallery/media-utils";
import type { GalleryMediaItem } from "@/lib/gallery/types";
import { GalleryJellyCanvas } from "../_components/gallery-jelly-canvas";
import { useGalleryMedia } from "../_hooks/use-gallery-media";
import {
  type GalleryDensity,
  useMasonryColumns,
} from "../_hooks/use-masonry-columns";
import type { GalleryUploadDestination } from "../_types";
import { GalleryImportDialogView } from "../_views/gallery-import-dialog-view";
import { GalleryLightboxView } from "../_views/gallery-lightbox-view";
import { GalleryView } from "../_views/gallery-view";

export interface GalleryContainerProps {
  initialR2Items: GalleryMediaItem[];
  initialStaticItems: GalleryMediaItem[];
  r2Enabled: boolean;
}

const INITIAL_VISIBLE_COUNT = 32;
const LOAD_MORE_STEP = 32;

export function GalleryContainer({
  initialR2Items,
  initialStaticItems,
  r2Enabled,
}: GalleryContainerProps) {
  const {
    albums,
    sourceTabs,
    activeSourceTab,
    setSelectedSourceTab,
    sortMode,
    setSortMode,
    filteredItems,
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
  } = useGalleryMedia(initialR2Items, initialStaticItems);

  const [density, setDensity] = useState<GalleryDensity>("comfortable");
  const [masked, setMasked] = useState(true);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const { containerRef, columnCount } = useMasonryColumns(density, 3);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  const [zoomed, setZoomed] = useState(false);
  const [jellyMode, setJellyMode] = useState(true);
  const [jellyRange, setJellyRange] = useState(DEFAULT_JELLY_OPTIONS.range);
  const [jellyElasticity, setJellyElasticity] = useState(
    DEFAULT_JELLY_OPTIONS.elasticity,
  );
  const [jellySoundEnabled, setJellySoundEnabled] = useState(true);
  const [jellyResetToken, setJellyResetToken] = useState(0);
  const [jellyFallbackReason, setJellyFallbackReason] = useState<string | null>(
    null,
  );
  const [jellyNotice, setJellyNotice] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importTab, setImportTab] = useState<"file" | "url">("file");
  const [uploadDestination, setUploadDestination] =
    useState<GalleryUploadDestination>(r2Enabled ? "r2" : "local");
  const [albumName, setAlbumName] = useState("");
  const [urlValue, setUrlValue] = useState("");
  const [urlTitle, setUrlTitle] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jellySoundPlayerRef = useRef<JellySoundPlayer | null>(null);
  const jellyNoticeTimerRef = useRef<number | null>(null);

  const activeItemId = activeItem?.id ?? null;

  useEffect(() => {
    setJellySoundEnabled(readJellySoundPreference());
    const player = createJellySoundPlayer();
    jellySoundPlayerRef.current = player;
    return () => {
      if (jellyNoticeTimerRef.current !== null) {
        window.clearTimeout(jellyNoticeTimerRef.current);
      }
      player.destroy();
      jellySoundPlayerRef.current = null;
    };
  }, []);

  // Reset image zoom and transient jelly hints whenever the active item changes.
  useEffect(() => {
    void activeItemId;
    setZoomed(false);
    setJellyFallbackReason(null);
    setJellyNotice(null);
  }, [activeItemId]);

  const handleToggleZoom = useCallback(() => {
    setZoomed((prev) => {
      const next = !prev;
      if (next) setJellyMode(false);
      return next;
    });
  }, []);

  const handleToggleJellyMode = useCallback(() => {
    setJellyMode((prev) => {
      const next = !prev;
      if (next) setZoomed(false);
      return next;
    });
  }, []);

  const handleJellySound = useCallback(
    (strength: number) => {
      if (!jellySoundEnabled) return;
      jellySoundPlayerRef.current?.play(strength);
    },
    [jellySoundEnabled],
  );

  const handleToggleJellySound = useCallback(() => {
    setJellySoundEnabled((prev) => {
      const next = !prev;
      writeJellySoundPreference(next);
      if (next) {
        jellySoundPlayerRef.current?.play(0.45);
      }
      return next;
    });
  }, []);

  const handleResetJelly = useCallback(() => {
    setJellyRange(DEFAULT_JELLY_OPTIONS.range);
    setJellyElasticity(DEFAULT_JELLY_OPTIONS.elasticity);
    setJellyResetToken((prev) => prev + 1);
    setJellyNotice("已重置手感和形变");
    if (jellyNoticeTimerRef.current !== null) {
      window.clearTimeout(jellyNoticeTimerRef.current);
    }
    jellyNoticeTimerRef.current = window.setTimeout(() => {
      setJellyNotice(null);
    }, 2200);
  }, []);

  // Keyboard navigation while lightbox is open.
  useEffect(() => {
    if (!activeItemId) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeItemId, goPrev, goNext]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount],
  );

  const hasMore = visibleCount < filteredItems.length;
  const remainingCount = Math.max(0, filteredItems.length - visibleCount);

  const handleLoadMore = useCallback(() => {
    setVisibleCount((prev) =>
      Math.min(prev + LOAD_MORE_STEP, filteredItems.length),
    );
  }, [filteredItems.length]);

  useEffect(() => {
    void activeSourceTab;
    void sortMode;
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  }, [activeSourceTab, sortMode]);

  useEffect(() => {
    if (!hasMore) return;
    const node = loadMoreSentinelRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          handleLoadMore();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, handleLoadMore]);

  const columns = useMemo(
    () => distributeMasonryColumns(visibleItems, columnCount),
    [visibleItems, columnCount],
  );

  const albumSuggestions = useMemo(
    () => albums.map((album) => album.id),
    [albums],
  );

  const handleFilesSelected = useCallback(
    async (files: FileList) => {
      const targetAlbum = albumName.trim() || undefined;
      const useCloud = r2Enabled && uploadDestination === "r2";
      try {
        const result = useCloud
          ? await uploadFilesToR2(files, targetAlbum)
          : await importFilesToLocal(files, targetAlbum);
        if (result.imported > 0) {
          const verb = useCloud ? "已上传到云端" : "已添加到本机";
          setSelectedSourceTab(useCloud ? "cloud" : "local");
          toast.success(
            result.skipped > 0
              ? `${verb} ${result.imported} 张，跳过 ${result.skipped} 个非图片文件`
              : `${verb} ${result.imported} 张图片`,
          );
          setImportOpen(false);
        } else {
          toast.error("未找到受支持的图片文件");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "添加失败，请重试",
        );
      }
    },
    [
      albumName,
      importFilesToLocal,
      r2Enabled,
      setSelectedSourceTab,
      uploadDestination,
      uploadFilesToR2,
    ],
  );

  const handleSubmitExternalUrl = useCallback(async () => {
    setUrlError(null);
    try {
      await addExternalUrl({
        url: urlValue,
        kind: "image",
        album: albumName.trim() || undefined,
        title: urlTitle.trim() || undefined,
      });
      setSelectedSourceTab("local");
      toast.success("已添加外链图片");
      setUrlValue("");
      setUrlTitle("");
      setImportOpen(false);
    } catch (error) {
      setUrlError(
        error instanceof Error ? error.message : "添加失败，请检查链接格式",
      );
    }
  }, [addExternalUrl, albumName, setSelectedSourceTab, urlTitle, urlValue]);

  const handleRemoveItem = useCallback(
    async (id: string) => {
      try {
        await removeItem(id);
        toast.success("已移除");
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "移除失败，请重试",
        );
      }
    },
    [removeItem],
  );

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          const files = event.target.files;
          if (files && files.length > 0) {
            void handleFilesSelected(files);
          }
          event.target.value = "";
        }}
      />

      <GalleryView
        backLinkSlot={
          <Link href="/" className="inline-flex items-center gap-1.5">
            <DsIcon name="arrow-left" size="sm" />
            <span>首页</span>
          </Link>
        }
        stats={stats}
        sourceTabs={sourceTabs}
        activeSourceTab={activeSourceTab}
        onSourceTabChange={(tab) => {
          setSelectedSourceTab(tab);
          setSelectedAlbum(ALL_ALBUM_ID);
        }}
        sortMode={sortMode}
        onSortModeChange={setSortMode}
        density={density}
        onDensityChange={setDensity}
        masked={masked}
        onToggleMasked={() => setMasked((prev) => !prev)}
        columns={columns}
        totalFilteredCount={filteredItems.length}
        hasMore={hasMore}
        remainingCount={remainingCount}
        loadMoreSentinelRef={loadMoreSentinelRef}
        onLoadMore={handleLoadMore}
        masonryContainerRef={containerRef}
        onOpenItem={openLightbox}
        onRemoveItem={handleRemoveItem}
        onOpenImportDialog={() => {
          setUrlError(null);
          setImportOpen(true);
        }}
        lightboxSlot={
          <GalleryLightboxView
            item={activeItem}
            items={filteredItems}
            currentIndex={activeIndex}
            totalCount={filteredItems.length}
            zoomed={zoomed}
            onToggleZoom={handleToggleZoom}
            jellyMode={jellyMode}
            onToggleJellyMode={handleToggleJellyMode}
            jellyRange={jellyRange}
            onJellyRangeChange={setJellyRange}
            jellyElasticity={jellyElasticity}
            onJellyElasticityChange={setJellyElasticity}
            jellySoundEnabled={jellySoundEnabled}
            onToggleJellySound={handleToggleJellySound}
            onResetJelly={handleResetJelly}
            jellyDisabled={Boolean(jellyFallbackReason)}
            jellyHint={jellyFallbackReason ?? jellyNotice}
            jellyStageSlot={
              activeItem && activeItem.kind === "image" && jellyMode ? (
                <GalleryJellyCanvas
                  src={activeItem.src}
                  alt={activeItem.title}
                  range={jellyRange}
                  elasticity={jellyElasticity}
                  resetToken={jellyResetToken}
                  onSound={handleJellySound}
                  onFallbackChange={setJellyFallbackReason}
                  onFallbackClick={handleToggleZoom}
                />
              ) : null
            }
            onSelectItem={openLightbox}
            onClose={closeLightbox}
            onPrev={goPrev}
            onNext={goNext}
            onRemove={
              activeItem && activeItem.source !== "static"
                ? handleRemoveItem
                : undefined
            }
          />
        }
        importDialogSlot={
          <GalleryImportDialogView
            open={importOpen}
            onOpenChange={setImportOpen}
            activeTab={importTab}
            onTabChange={setImportTab}
            r2Enabled={r2Enabled}
            uploadDestination={uploadDestination}
            onUploadDestinationChange={setUploadDestination}
            busy={importBusy}
            albumName={albumName}
            onAlbumNameChange={setAlbumName}
            albumSuggestions={albumSuggestions}
            urlValue={urlValue}
            onUrlValueChange={(value) => {
              setUrlValue(value);
              if (urlError) setUrlError(null);
            }}
            urlTitle={urlTitle}
            onUrlTitleChange={setUrlTitle}
            urlError={urlError}
            isDraggingFile={isDraggingFile}
            onDragStateChange={setIsDraggingFile}
            onTriggerFilePicker={() => fileInputRef.current?.click()}
            onDropFiles={(files) => {
              void handleFilesSelected(files);
            }}
            onSubmitExternalUrl={() => {
              void handleSubmitExternalUrl();
            }}
          />
        }
      />

      <Toaster position="bottom-right" />
    </>
  );
}

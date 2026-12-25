"use client";

import { DsIcon, Toaster, toast } from "@landing-page/design-system";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@/components/link/link";
import {
  ALL_ALBUM_ID,
  distributeMasonryColumns,
} from "@/lib/gallery/media-utils";
import type { GalleryMediaItem } from "@/lib/gallery/types";
import { useGalleryMedia } from "../_hooks/use-gallery-media";
import {
  type GalleryDensity,
  useMasonryColumns,
} from "../_hooks/use-masonry-columns";
import type { ExternalKindChoice, GalleryUploadDestination } from "../_types";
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
    typeFilter,
    setTypeFilter,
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
  const [importOpen, setImportOpen] = useState(false);
  const [importTab, setImportTab] = useState<"file" | "url">("file");
  const [uploadDestination, setUploadDestination] =
    useState<GalleryUploadDestination>(r2Enabled ? "r2" : "local");
  const [albumName, setAlbumName] = useState("");
  const [urlValue, setUrlValue] = useState("");
  const [urlTitle, setUrlTitle] = useState("");
  const [urlKind, setUrlKind] = useState<ExternalKindChoice>("auto");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeItemId = activeItem?.id ?? null;

  // Reset image zoom whenever the active lightbox item changes.
  useEffect(() => {
    void activeItemId;
    setZoomed(false);
  }, [activeItemId]);

  // Keyboard navigation while lightbox is open.
  useEffect(() => {
    if (!activeItemId) return;

    const handleKeyDown = (event: KeyboardEvent) => {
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
    void typeFilter;
    void activeSourceTab;
    void sortMode;
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  }, [typeFilter, activeSourceTab, sortMode]);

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
              ? `${verb} ${result.imported} 项，跳过 ${result.skipped} 个不支持的文件`
              : `${verb} ${result.imported} 项`,
          );
          setImportOpen(false);
        } else {
          toast.error("未找到受支持的图片或视频文件");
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
        kind: urlKind === "auto" ? undefined : urlKind,
        album: albumName.trim() || undefined,
        title: urlTitle.trim() || undefined,
      });
      setSelectedSourceTab("local");
      toast.success("已添加外链");
      setUrlValue("");
      setUrlTitle("");
      setUrlKind("auto");
      setImportOpen(false);
    } catch (error) {
      setUrlError(
        error instanceof Error ? error.message : "添加失败，请检查链接格式",
      );
    }
  }, [
    addExternalUrl,
    albumName,
    setSelectedSourceTab,
    urlKind,
    urlTitle,
    urlValue,
  ]);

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

  const handleResetFilters = useCallback(() => {
    setSelectedAlbum(ALL_ALBUM_ID);
    setTypeFilter("all");
  }, [setSelectedAlbum, setTypeFilter]);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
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
          setTypeFilter("all");
        }}
        sortMode={sortMode}
        onSortModeChange={setSortMode}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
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
        onResetFilters={handleResetFilters}
        lightboxSlot={
          <GalleryLightboxView
            item={activeItem}
            items={filteredItems}
            currentIndex={activeIndex}
            totalCount={filteredItems.length}
            zoomed={zoomed}
            onToggleZoom={() => setZoomed((prev) => !prev)}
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
            urlKind={urlKind}
            onUrlKindChange={setUrlKind}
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

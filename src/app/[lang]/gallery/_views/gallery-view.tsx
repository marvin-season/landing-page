"use client";

import { EmptyState } from "@landing-page/biz-ui";
import { Button, DsIcon } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { ALL_ALBUM_ID } from "@/lib/gallery/media-utils";
import type { GalleryTypeFilter } from "@/lib/gallery/types";
import type { GalleryDensity, GalleryViewProps } from "../_types";
import { GalleryMediaCardView } from "./gallery-media-card-view";

const TYPE_OPTIONS: Array<{ value: GalleryTypeFilter; label: string }> = [
  { value: "all", label: "全部" },
  { value: "image", label: "图片" },
  { value: "video", label: "视频" },
];

const DENSITY_OPTIONS: Array<{ value: GalleryDensity; label: string }> = [
  { value: "comfortable", label: "舒展" },
  { value: "compact", label: "紧凑" },
];

export function GalleryView({
  backLinkSlot,
  stats,
  albums,
  selectedAlbum,
  onSelectAlbum,
  typeFilter,
  onTypeFilterChange,
  density,
  onDensityChange,
  masked,
  onToggleMasked,
  columns,
  totalFilteredCount,
  masonryContainerRef,
  onOpenItem,
  onRemoveItem,
  onOpenImportDialog,
  onResetFilters,
  lightboxSlot,
  importDialogSlot,
}: GalleryViewProps) {
  const hasFilters = selectedAlbum !== ALL_ALBUM_ID || typeFilter !== "all";
  const currentAlbum = albums.find((album) => album.id === selectedAlbum);
  const gridGapClass =
    density === "compact" ? "gap-2 sm:gap-2.5" : "gap-3.5 sm:gap-5";

  return (
    <main
      data-figma-tokens="synced"
      className="min-h-dvh bg-background text-foreground"
    >
      <header className="mx-auto flex w-full max-w-screen-2xl flex-col gap-6 px-4 pt-8 pb-6 sm:px-8 sm:pt-12 sm:pb-8 lg:px-12">
        <Button
          variant="text"
          size="sm"
          asChild
          className="h-auto w-fit rounded-none px-0 py-0 text-xs text-muted-foreground hover:text-foreground"
        >
          {backLinkSlot}
        </Button>

        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              相册集
            </h1>
            {currentAlbum ? (
              <span className="text-lg font-normal text-muted-foreground sm:text-xl">
                / {currentAlbum.label}
              </span>
            ) : null}
            <span className="text-xs text-muted-foreground tabular-nums">
              {totalFilteredCount}
              {hasFilters ? ` / ${stats.totalCount}` : ""}
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenImportDialog}
            className="rounded-md shadow-none"
          >
            <DsIcon name="plus" size="sm" />
            <span>添加媒体</span>
          </Button>
        </div>
      </header>

      <div className="sticky top-0 z-30 border-y border-border/60 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-screen-2xl flex-col gap-2 px-4 pr-24 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:pr-28 lg:px-12 lg:pr-32">
          <nav
            aria-label="相册分类"
            className="-mb-px flex items-center gap-5 overflow-x-auto"
          >
            <Button
              type="button"
              variant="text"
              size="sm"
              onClick={() => onSelectAlbum(ALL_ALBUM_ID)}
              className={cn(
                "h-11 shrink-0 rounded-none border-b-2 px-0 text-xs font-medium transition-colors",
                selectedAlbum === ALL_ALBUM_ID
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <span>全部</span>
              <span className="text-muted-foreground/80 tabular-nums">
                {stats.totalCount}
              </span>
            </Button>

            {albums.map((album) => {
              const active = selectedAlbum === album.id;
              return (
                <Button
                  key={album.id}
                  type="button"
                  variant="text"
                  size="sm"
                  onClick={() => onSelectAlbum(album.id)}
                  className={cn(
                    "h-11 shrink-0 rounded-none border-b-2 px-0 text-xs font-medium transition-colors",
                    active
                      ? "border-foreground text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span>{album.label}</span>
                  <span className="text-muted-foreground/80 tabular-nums">
                    {album.count}
                  </span>
                </Button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-4 pb-2.5 sm:pb-0">
            <div
              className="flex items-center gap-3"
              role="group"
              aria-label="媒体类型"
            >
              {TYPE_OPTIONS.map((option) => {
                const active = typeFilter === option.value;
                return (
                  <Button
                    key={option.value}
                    type="button"
                    variant="text"
                    size="sm"
                    onClick={() => onTypeFilterChange(option.value)}
                    className={cn(
                      "h-auto rounded-none px-0 py-1 text-xs transition-colors",
                      active
                        ? "font-medium text-foreground"
                        : "font-normal text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </Button>
                );
              })}
            </div>

            <span aria-hidden="true" className="h-3.5 w-px bg-border" />

            <div
              className="flex items-center gap-3"
              role="group"
              aria-label="排布密度"
            >
              {DENSITY_OPTIONS.map((option) => {
                const active = density === option.value;
                return (
                  <Button
                    key={option.value}
                    type="button"
                    variant="text"
                    size="sm"
                    onClick={() => onDensityChange(option.value)}
                    className={cn(
                      "h-auto rounded-none px-0 py-1 text-xs transition-colors",
                      active
                        ? "font-medium text-foreground"
                        : "font-normal text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </Button>
                );
              })}
            </div>
            <span aria-hidden="true" className="h-3.5 w-px bg-border" />

            <Button
              type="button"
              variant="text"
              size="sm"
              aria-pressed={masked}
              onClick={onToggleMasked}
              className={cn(
                "h-auto rounded-none px-0 py-1 text-xs transition-colors",
                masked
                  ? "font-medium text-foreground"
                  : "font-normal text-muted-foreground hover:text-foreground",
              )}
            >
              蒙版
            </Button>
          </div>
        </div>
      </div>

      <section
        ref={masonryContainerRef}
        aria-label="瀑布流展览"
        className="mx-auto w-full max-w-screen-2xl px-4 pt-6 pb-20 sm:px-8 sm:pt-8 lg:px-12"
      >
        {totalFilteredCount === 0 ? (
          <EmptyState
            icon="images"
            title={hasFilters ? "没有匹配的媒体" : "暂无媒体"}
            description={
              hasFilters
                ? "试试切换其他相册或重置筛选条件。"
                : "可将图片与视频放入 public/gallery，或直接导入本地文件与外链。"
            }
            action={
              hasFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-md shadow-none"
                  onClick={onResetFilters}
                >
                  重置筛选
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-md shadow-none"
                  onClick={onOpenImportDialog}
                >
                  <DsIcon name="plus" size="sm" />
                  <span>添加媒体</span>
                </Button>
              )
            }
          />
        ) : (
          <div className={cn("flex items-start", gridGapClass)}>
            {columns.map((column, colIndex) => (
              <div
                key={colIndex}
                className={cn("flex min-w-0 flex-1 flex-col", gridGapClass)}
              >
                {column.map(({ item }) => (
                  <GalleryMediaCardView
                    key={item.id}
                    item={item}
                    masked={masked}
                    onOpen={onOpenItem}
                    onRemove={
                      item.source !== "static" ? onRemoveItem : undefined
                    }
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </section>

      {lightboxSlot}
      {importDialogSlot}
    </main>
  );
}

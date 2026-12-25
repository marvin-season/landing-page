"use client";

import { EmptyState } from "@landing-page/biz-ui";
import { Button, DsIcon } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { ALL_ALBUM_ID } from "@/lib/gallery/media-utils";
import type { GalleryTypeFilter } from "@/lib/gallery/types";
import type { GalleryViewProps } from "../_types";
import { GalleryMediaCardView } from "./gallery-media-card-view";

const TYPE_OPTIONS: Array<{ value: GalleryTypeFilter; label: string }> = [
  { value: "all", label: "全部" },
  { value: "image", label: "图片" },
  { value: "video", label: "视频" },
];

export function GalleryView({
  backLinkSlot,
  stats,
  albums,
  allCoverPreviewSrcs,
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
    density === "compact" ? "gap-2.5 sm:gap-3" : "gap-3.5 sm:gap-5";

  return (
    <main
      data-figma-tokens="synced"
      className="min-h-dvh bg-background text-foreground"
    >
      {/* Quiet editorial gallery masthead */}
      <header className="mx-auto flex w-full max-w-screen-2xl flex-col gap-5 px-4 pt-7 pb-6 sm:px-8 sm:pt-11 sm:pb-8 lg:px-12">
        <Button
          variant="text"
          size="sm"
          asChild
          className="h-auto w-fit rounded-none px-0 py-0 text-xs text-muted-foreground hover:text-foreground"
        >
          {backLinkSlot}
        </Button>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="font-book text-4xl font-normal tracking-tight text-foreground sm:text-5xl">
                {currentAlbum ? currentAlbum.label : "相册集"}
              </h1>
              {currentAlbum ? (
                <Button
                  type="button"
                  variant="text"
                  size="sm"
                  onClick={() => onSelectAlbum(ALL_ALBUM_ID)}
                  className="h-auto rounded-none px-0 py-0 text-xs text-muted-foreground hover:text-foreground"
                >
                  返回全部
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              {totalFilteredCount} 件影像
              {albums.length > 0 ? ` · ${albums.length} 组图集` : ""}
              {masked ? " · 探照灯模式" : ""}
            </p>
          </div>
        </div>
      </header>

      {/* Curated visual album cover strip */}
      {albums.length > 0 ? (
        <section
          aria-label="图集目录"
          className="mx-auto w-full max-w-screen-2xl px-4 pb-8 sm:px-8 sm:pb-10 lg:px-12"
        >
          <div className="flex items-start gap-3.5 overflow-x-auto pb-2 sm:gap-4">
            {/* All-albums mosaic cover card */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onSelectAlbum(ALL_ALBUM_ID)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectAlbum(ALL_ALBUM_ID);
                }
              }}
              className="group flex w-36 shrink-0 cursor-pointer flex-col gap-2 text-left outline-none sm:w-44"
            >
              <div
                className={cn(
                  "relative aspect-4/3 w-full overflow-hidden rounded-lg bg-muted transition-all duration-200",
                  selectedAlbum === ALL_ALBUM_ID
                    ? "opacity-100 shadow-md"
                    : "opacity-55 group-hover:opacity-90",
                )}
              >
                {allCoverPreviewSrcs.length > 0 ? (
                  <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-0.5 bg-background/40">
                    {allCoverPreviewSrcs.slice(0, 4).map((src, idx) => (
                      // biome-ignore lint/performance/noImgElement: album mosaic cover preview.
                      <img
                        key={`${src}-${idx}`}
                        src={src}
                        alt=""
                        loading="lazy"
                        className={cn(
                          "h-full w-full object-cover transition-all duration-300",
                          masked && "scale-105 blur-md",
                        )}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                    <DsIcon name="images" size="md" />
                  </div>
                )}
                {masked ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-background/15"
                  />
                ) : null}
              </div>
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span
                  className={cn(
                    "flex min-w-0 items-center gap-1.5 truncate text-xs transition-colors",
                    selectedAlbum === ALL_ALBUM_ID
                      ? "font-medium text-foreground"
                      : "text-muted-foreground group-hover:text-foreground",
                  )}
                >
                  {selectedAlbum === ALL_ALBUM_ID ? (
                    <span
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-foreground"
                    />
                  ) : null}
                  <span className="truncate">全部图集</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground/80 tabular-nums">
                  {stats.totalCount}
                </span>
              </div>
            </div>

            {/* Individual album cover cards */}
            {albums.map((album) => {
              const active = selectedAlbum === album.id;
              return (
                <div
                  key={album.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectAlbum(album.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelectAlbum(album.id);
                    }
                  }}
                  className="group flex w-36 shrink-0 cursor-pointer flex-col gap-2 text-left outline-none sm:w-44"
                >
                  <div
                    className={cn(
                      "relative aspect-4/3 w-full overflow-hidden rounded-lg bg-muted transition-all duration-200",
                      active
                        ? "opacity-100 shadow-md"
                        : "opacity-55 group-hover:opacity-90",
                    )}
                  >
                    {album.coverSrc && album.coverKind === "image" ? (
                      // biome-ignore lint/performance/noImgElement: album cover thumbnail preview.
                      <img
                        src={album.coverSrc}
                        alt={album.label}
                        loading="lazy"
                        className={cn(
                          "h-full w-full object-cover transition-all duration-300",
                          masked && "scale-105 blur-md",
                        )}
                      />
                    ) : album.coverSrc && album.coverKind === "video" ? (
                      <video
                        src={album.coverSrc}
                        muted
                        playsInline
                        preload="metadata"
                        className={cn(
                          "h-full w-full object-cover",
                          masked && "scale-105 blur-md",
                        )}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                        <DsIcon name="images" size="md" />
                      </div>
                    )}
                    {masked ? (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-background/15"
                      />
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span
                      className={cn(
                        "flex min-w-0 items-center gap-1.5 truncate text-xs transition-colors",
                        active
                          ? "font-medium text-foreground"
                          : "text-muted-foreground group-hover:text-foreground",
                      )}
                    >
                      {active ? (
                        <span
                          aria-hidden="true"
                          className="size-1.5 shrink-0 rounded-full bg-foreground"
                        />
                      ) : null}
                      <span className="truncate">{album.label}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground/80 tabular-nums">
                      {album.count}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Full-bleed masonry photographic wall */}
      <section
        ref={masonryContainerRef}
        aria-label="瀑布流展览"
        className="mx-auto w-full max-w-screen-2xl px-4 pb-28 sm:px-8 lg:px-12"
      >
        {totalFilteredCount === 0 ? (
          <EmptyState
            icon="images"
            title={hasFilters ? "当前图集暂无匹配影像" : "相册集为空"}
            description={
              hasFilters
                ? "切换其他图集或查看全部影像。"
                : "可将图片与视频放入 public/gallery，或直接从底部栏添加本地文件与外链。"
            }
            action={
              hasFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onResetFilters}
                >
                  查看全部
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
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

      {/* Floating glass bottom dock for gallery controls */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
        <div
          role="toolbar"
          aria-label="图集控制栏"
          className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-border/70 bg-background/85 px-2 py-1.5 shadow-lg backdrop-blur-xl"
        >
          <div
            className="flex items-center gap-0.5"
            role="group"
            aria-label="媒体类型"
          >
            {TYPE_OPTIONS.map((option) => {
              const active = typeFilter === option.value;
              return (
                <Button
                  key={option.value}
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onTypeFilterChange(option.value)}
                  className={cn(
                    "h-7 rounded-full px-3 text-xs transition-colors",
                    active
                      ? "bg-foreground text-background hover:bg-foreground/90 hover:text-background"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {option.label}
                </Button>
              );
            })}
          </div>

          <span
            aria-hidden="true"
            className="mx-1 h-4 w-px shrink-0 bg-border/80"
          />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              onDensityChange(
                density === "comfortable" ? "compact" : "comfortable",
              )
            }
            className="h-7 shrink-0 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <DsIcon name="layers" size="xs" />
            <span>{density === "comfortable" ? "舒展" : "紧凑"}</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={masked}
            onClick={onToggleMasked}
            className={cn(
              "h-7 shrink-0 rounded-full px-3 text-xs transition-colors",
              masked
                ? "bg-foreground text-background hover:bg-foreground/90 hover:text-background"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <DsIcon name="sparkles" size="xs" />
            <span>探照灯</span>
          </Button>

          <span
            aria-hidden="true"
            className="mx-1 h-4 w-px shrink-0 bg-border/80"
          />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onOpenImportDialog}
            className="h-7 shrink-0 rounded-full px-2.5 text-xs text-foreground hover:bg-muted"
          >
            <DsIcon name="plus" size="xs" />
            <span>添加</span>
          </Button>
        </div>
      </div>

      {lightboxSlot}
      {importDialogSlot}
    </main>
  );
}

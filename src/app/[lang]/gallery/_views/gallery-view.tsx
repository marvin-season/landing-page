"use client";

import { EmptyState } from "@landing-page/biz-ui";
import { Button, DsIcon } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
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
  sourceTabs,
  activeSourceTab,
  onSourceTabChange,
  sortMode,
  onSortModeChange,
  typeFilter,
  onTypeFilterChange,
  density,
  onDensityChange,
  masked,
  onToggleMasked,
  columns,
  totalFilteredCount,
  hasMore,
  remainingCount,
  loadMoreSentinelRef,
  onLoadMore,
  masonryContainerRef,
  onOpenItem,
  onRemoveItem,
  onOpenImportDialog,
  onResetFilters,
  lightboxSlot,
  importDialogSlot,
}: GalleryViewProps) {
  const hasFilters = typeFilter !== "all";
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

        <div className="flex flex-col gap-2">
          <h1 className="font-book text-4xl font-normal tracking-tight text-foreground sm:text-5xl">
            相册集
          </h1>
          <p className="text-xs text-muted-foreground tabular-nums">
            {totalFilteredCount} 件影像
            {stats.imageCount > 0 ? ` · ${stats.imageCount} 图` : ""}
            {stats.videoCount > 0 ? ` · ${stats.videoCount} 视频` : ""}
            {masked ? " · 探照灯模式" : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60">
          {sourceTabs.length > 1 ? (
            <nav aria-label="资源切换" className="flex items-center gap-6">
              {sourceTabs.map((tab) => {
                const active = activeSourceTab === tab.id;
                return (
                  <Button
                    key={tab.id}
                    type="button"
                    variant="text"
                    size="sm"
                    onClick={() => onSourceTabChange(tab.id)}
                    className={cn(
                      "-mb-px h-9 rounded-none border-b-2 px-0 text-sm transition-colors",
                      active
                        ? "border-foreground font-medium text-foreground"
                        : "border-transparent font-normal text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span>{tab.label}</span>
                    <span className="text-xs text-muted-foreground/80 tabular-nums">
                      {tab.count}
                    </span>
                  </Button>
                );
              })}
            </nav>
          ) : (
            <span />
          )}

          <div
            className="flex items-center gap-3 pb-2"
            role="group"
            aria-label="排序方式"
          >
            <Button
              type="button"
              variant="text"
              size="sm"
              onClick={() => onSortModeChange("default")}
              className={cn(
                "h-auto rounded-none px-0 py-0 text-xs transition-colors",
                sortMode === "default"
                  ? "font-medium text-foreground"
                  : "font-normal text-muted-foreground hover:text-foreground",
              )}
            >
              默认
            </Button>
            <Button
              type="button"
              variant="text"
              size="sm"
              onClick={() => onSortModeChange("popular")}
              className={cn(
                "h-auto rounded-none px-0 py-0 text-xs transition-colors",
                sortMode === "popular"
                  ? "font-medium text-foreground"
                  : "font-normal text-muted-foreground hover:text-foreground",
              )}
            >
              按查看次数
            </Button>
          </div>
        </div>
      </header>

      {/* Full-bleed masonry photographic wall */}
      <section
        ref={masonryContainerRef}
        aria-label="瀑布流展览"
        className="mx-auto w-full max-w-screen-2xl px-4 pb-28 sm:px-8 lg:px-12"
      >
        {totalFilteredCount === 0 ? (
          <EmptyState
            icon="images"
            title={hasFilters ? "当前筛选下暂无影像" : "相册集为空"}
            description={
              hasFilters
                ? "切换媒体类型或查看全部影像。"
                : "可从底部栏直接添加本地文件或外部链接。"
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
          <>
            <div className={cn("flex items-start", gridGapClass)}>
              {columns.map((column, colIndex) => (
                <div
                  key={colIndex}
                  className={cn("flex min-w-0 flex-1 flex-col", gridGapClass)}
                >
                  {column.map(({ item, index }) => (
                    <GalleryMediaCardView
                      key={item.id}
                      item={item}
                      masked={masked}
                      priority={index < 8}
                      onOpen={onOpenItem}
                      onRemove={
                        item.source !== "static" ? onRemoveItem : undefined
                      }
                    />
                  ))}
                </div>
              ))}
            </div>
            {hasMore ? (
              <div
                ref={loadMoreSentinelRef}
                className="flex flex-col items-center justify-center gap-3 pt-10"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onLoadMore}
                  className="rounded-full shadow-none"
                >
                  继续加载（剩余 {remainingCount} 项）
                </Button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* Floating glass bottom dock for gallery controls */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 pb-[env(safe-area-inset-bottom)] sm:bottom-5 sm:px-4">
        <div
          role="toolbar"
          aria-label="图集控制栏"
          className="pointer-events-auto flex max-w-full items-center gap-0.5 rounded-full border border-border/70 bg-background/85 px-1.5 py-1 shadow-lg backdrop-blur-xl sm:gap-1 sm:px-2 sm:py-1.5"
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
                    "h-7 rounded-full px-2.5 text-xs transition-colors sm:px-3",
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
            className="mx-0.5 h-3.5 w-px shrink-0 bg-border/80 sm:mx-1 sm:h-4"
          />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={
              density === "comfortable" ? "切换为紧凑排布" : "切换为舒展排布"
            }
            onClick={() =>
              onDensityChange(
                density === "comfortable" ? "compact" : "comfortable",
              )
            }
            className="size-7 shrink-0 gap-1.5 rounded-full p-0 text-xs text-muted-foreground hover:bg-muted hover:text-foreground sm:h-7 sm:w-auto sm:px-2.5"
          >
            <DsIcon name="layers" size="xs" />
            <span className="hidden sm:inline">
              {density === "comfortable" ? "舒展" : "紧凑"}
            </span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="切换探照灯蒙版"
            aria-pressed={masked}
            onClick={onToggleMasked}
            className={cn(
              "size-7 shrink-0 gap-1.5 rounded-full p-0 text-xs transition-colors sm:h-7 sm:w-auto sm:px-3",
              masked
                ? "bg-foreground text-background hover:bg-foreground/90 hover:text-background"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <DsIcon name="sparkles" size="xs" />
            <span className="hidden sm:inline">探照灯</span>
          </Button>

          <span
            aria-hidden="true"
            className="mx-0.5 h-3.5 w-px shrink-0 bg-border/80 sm:mx-1 sm:h-4"
          />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="添加媒体"
            onClick={onOpenImportDialog}
            className="size-7 shrink-0 gap-1.5 rounded-full p-0 text-xs text-foreground hover:bg-muted sm:h-7 sm:w-auto sm:px-2.5"
          >
            <DsIcon name="plus" size="xs" />
            <span className="hidden sm:inline">添加</span>
          </Button>
        </div>
      </div>

      {lightboxSlot}
      {importDialogSlot}
    </main>
  );
}

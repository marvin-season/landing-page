"use client";

import { EmptyState } from "@landing-page/biz-ui";
import {
  Button,
  DsIcon,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@landing-page/design-system";
import { ALL_ALBUM_ID } from "@/lib/gallery/media-utils";
import type { GalleryTypeFilter } from "@/lib/gallery/types";
import type { GalleryViewProps } from "../_types";
import { GalleryMediaCardView } from "./gallery-media-card-view";

export function GalleryView({
  backLinkSlot,
  stats,
  albums,
  selectedAlbum,
  onSelectAlbum,
  typeFilter,
  onTypeFilterChange,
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

  return (
    <main
      data-figma-tokens="synced"
      className="min-h-dvh bg-background text-foreground"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pt-6 pb-16 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-4 border-b border-border/60 pb-5">
          <Button variant="text" size="sm" asChild className="w-fit px-0">
            {backLinkSlot}
          </Button>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                  相册集
                </h1>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {stats.totalCount} 项
                  {stats.imageCount > 0 ? ` · ${stats.imageCount} 图` : ""}
                  {stats.videoCount > 0 ? ` · ${stats.videoCount} 视频` : ""}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                自动扫描静态资源目录并按子文件夹归类，支持导入本地文件或外链预览。
              </p>
            </div>

            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={onOpenImportDialog}
            >
              <DsIcon name="image-plus" size="sm" />
              <span>导入 / 添加</span>
            </Button>
          </div>
        </header>

        <section
          aria-label="相册筛选"
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant={selectedAlbum === ALL_ALBUM_ID ? "default" : "outline"}
              size="sm"
              onClick={() => onSelectAlbum(ALL_ALBUM_ID)}
            >
              <span>全部相册</span>
              <span className="opacity-75 tabular-nums">
                {stats.totalCount}
              </span>
            </Button>

            {albums.map((album) => {
              const active = selectedAlbum === album.id;
              return (
                <Button
                  key={album.id}
                  type="button"
                  variant={active ? "default" : "outline"}
                  size="sm"
                  onClick={() => onSelectAlbum(album.id)}
                >
                  <DsIcon name="folder" size="xs" />
                  <span>{album.label}</span>
                  <span className="opacity-75 tabular-nums">{album.count}</span>
                </Button>
              );
            })}
          </div>

          <Tabs
            value={typeFilter}
            onValueChange={(value) =>
              onTypeFilterChange(value as GalleryTypeFilter)
            }
            className="shrink-0"
          >
            <TabsList>
              <TabsTrigger value="all">全部</TabsTrigger>
              <TabsTrigger value="image">图片</TabsTrigger>
              <TabsTrigger value="video">视频</TabsTrigger>
            </TabsList>
          </Tabs>
        </section>

        <section ref={masonryContainerRef} aria-label="瀑布流展览">
          {totalFilteredCount === 0 ? (
            <EmptyState
              icon="images"
              title={hasFilters ? "当前筛选条件下没有媒体" : "相册集还是空的"}
              description={
                hasFilters
                  ? "切换相册或媒体类型查看其他内容。"
                  : "可以将图片或视频放入 public/gallery 目录，或直接导入本地文件与外部链接。"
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
                    variant="default"
                    size="sm"
                    onClick={onOpenImportDialog}
                  >
                    <DsIcon name="image-plus" size="sm" />
                    <span>立即导入媒体</span>
                  </Button>
                )
              }
            />
          ) : (
            <div className="flex items-start gap-4">
              {columns.map((column, colIndex) => (
                <div
                  key={colIndex}
                  className="flex min-w-0 flex-1 flex-col gap-4"
                >
                  {column.map(({ item }) => (
                    <GalleryMediaCardView
                      key={item.id}
                      item={item}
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
      </div>

      {lightboxSlot}
      {importDialogSlot}
    </main>
  );
}

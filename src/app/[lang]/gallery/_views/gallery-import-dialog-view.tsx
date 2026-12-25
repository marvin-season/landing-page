"use client";

import { Field } from "@landing-page/biz-ui";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DsIcon,
  Input,
  Label,
  RadioGroup,
  RadioGroupItem,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import type {
  ExternalKindChoice,
  GalleryImportDialogViewProps,
} from "../_types";

export function GalleryImportDialogView({
  open,
  onOpenChange,
  activeTab,
  onTabChange,
  busy,
  albumName,
  onAlbumNameChange,
  albumSuggestions,
  urlValue,
  onUrlValueChange,
  urlTitle,
  onUrlTitleChange,
  urlKind,
  onUrlKindChange,
  urlError,
  isDraggingFile,
  onDragStateChange,
  onTriggerFilePicker,
  onDropFiles,
  onSubmitExternalUrl,
}: GalleryImportDialogViewProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader className="pb-0">
          <DialogTitle>导入媒体到相册集</DialogTitle>
          <DialogDescription>
            本地导入与外链仅保存在当前浏览器的 IndexedDB 中，可随时删除。
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 px-4 pb-2">
          <Field
            label="归属相册"
            htmlFor="gallery-import-album"
            description="留空将归入「本地导入」，也可用斜杠分层，例如：旅行 / 2026"
          >
            <Input
              id="gallery-import-album"
              placeholder="本地导入"
              value={albumName}
              onChange={(event) => onAlbumNameChange(event.target.value)}
            />
            {albumSuggestions.length > 0 ? (
              <div className="mt-1 flex flex-wrap gap-1.5">
                {albumSuggestions.slice(0, 6).map((suggestion) => (
                  <Button
                    key={suggestion}
                    type="button"
                    variant="soft"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => onAlbumNameChange(suggestion)}
                  >
                    {suggestion}
                  </Button>
                ))}
              </div>
            ) : null}
          </Field>

          <Tabs
            value={activeTab}
            onValueChange={(value) =>
              onTabChange(value === "url" ? "url" : "file")
            }
          >
            <TabsList className="w-full">
              <TabsTrigger value="file" className="flex-1">
                <DsIcon name="upload" size="sm" />
                <span>本地文件</span>
              </TabsTrigger>
              <TabsTrigger value="url" className="flex-1">
                <DsIcon name="globe" size="sm" />
                <span>外部链接</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="file" className="pt-2">
              <div
                role="button"
                tabIndex={0}
                onClick={onTriggerFilePicker}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onTriggerFilePicker();
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  onDragStateChange(true);
                }}
                onDragLeave={() => onDragStateChange(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  onDragStateChange(false);
                  if (event.dataTransfer.files.length > 0) {
                    onDropFiles(event.dataTransfer.files);
                  }
                }}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-ds-card border border-dashed px-6 py-10 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isDraggingFile
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card hover:border-primary/50 hover:bg-muted/30",
                )}
              >
                <div className="flex size-10 items-center justify-center rounded-full bg-muted text-primary">
                  {busy ? (
                    <Spinner size="md" />
                  ) : (
                    <DsIcon name="image-plus" size="lg" />
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-foreground">
                    {busy
                      ? "正在读取并保存媒体..."
                      : "点击选择或拖拽图片 / 视频到此区域"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    支持 JPG、PNG、WebP、GIF、AVIF、MP4、WebM、MOV，可一次多选
                  </p>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="url" className="flex flex-col gap-4 pt-2">
              <Field
                label="媒体链接"
                htmlFor="gallery-external-url"
                required
                error={urlError}
              >
                <Input
                  id="gallery-external-url"
                  type="url"
                  placeholder="https://example.com/photo.webp"
                  value={urlValue}
                  onChange={(event) => onUrlValueChange(event.target.value)}
                />
              </Field>

              <Field label="标题（可选）" htmlFor="gallery-external-title">
                <Input
                  id="gallery-external-title"
                  placeholder="留空则从链接文件名自动提取"
                  value={urlTitle}
                  onChange={(event) => onUrlTitleChange(event.target.value)}
                />
              </Field>

              <Field label="媒体类型">
                <RadioGroup
                  value={urlKind}
                  onValueChange={(value) =>
                    onUrlKindChange(value as ExternalKindChoice)
                  }
                  className="flex flex-row flex-wrap gap-4"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="auto" id="gallery-kind-auto" />
                    <Label htmlFor="gallery-kind-auto">自动识别</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="image" id="gallery-kind-image" />
                    <Label htmlFor="gallery-kind-image">图片</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="video" id="gallery-kind-video" />
                    <Label htmlFor="gallery-kind-video">视频</Label>
                  </div>
                </RadioGroup>
              </Field>
            </TabsContent>
          </Tabs>
        </div>

        <DialogFooter className="flex-row justify-end border-t border-border/60 pt-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            关闭
          </Button>
          {activeTab === "url" ? (
            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={busy || !urlValue.trim()}
              onClick={onSubmitExternalUrl}
            >
              {busy ? <Spinner size="sm" /> : <DsIcon name="plus" size="sm" />}
              <span>添加到相册</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={busy}
              onClick={onTriggerFilePicker}
            >
              {busy ? (
                <Spinner size="sm" />
              ) : (
                <DsIcon name="upload" size="sm" />
              )}
              <span>选择文件</span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

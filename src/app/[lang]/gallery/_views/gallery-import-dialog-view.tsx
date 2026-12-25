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
  GalleryUploadDestination,
} from "../_types";

export function GalleryImportDialogView({
  open,
  onOpenChange,
  activeTab,
  onTabChange,
  r2Enabled,
  uploadDestination,
  onUploadDestinationChange,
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
      <DialogContent className="max-w-md">
        <DialogHeader className="pb-0">
          <DialogTitle>添加媒体</DialogTitle>
          <DialogDescription>
            {r2Enabled
              ? "可直传私有云端存储，或仅保存在当前浏览器。"
              : "仅保存于当前浏览器，配置对象存储后可直传云端。"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 px-4 pb-2">
          <Field label="相册名称" htmlFor="gallery-import-album">
            <Input
              id="gallery-import-album"
              placeholder="默认归入「本地导入」"
              value={albumName}
              onChange={(event) => onAlbumNameChange(event.target.value)}
            />
            {albumSuggestions.length > 0 ? (
              <div className="mt-1 flex flex-wrap gap-1.5">
                {albumSuggestions.slice(0, 6).map((suggestion) => (
                  <Button
                    key={suggestion}
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 rounded-sm px-2 text-xs text-muted-foreground hover:text-foreground"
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
                本地文件
              </TabsTrigger>
              <TabsTrigger value="url" className="flex-1">
                外部链接
              </TabsTrigger>
            </TabsList>

            <TabsContent value="file" className="flex flex-col gap-3 pt-2">
              {r2Enabled ? (
                <Field label="存储位置">
                  <RadioGroup
                    value={uploadDestination}
                    onValueChange={(value) =>
                      onUploadDestinationChange(
                        value as GalleryUploadDestination,
                      )
                    }
                    className="flex flex-row flex-wrap gap-4"
                  >
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="r2" id="gallery-dest-r2" />
                      <Label htmlFor="gallery-dest-r2">私有云端</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="local" id="gallery-dest-local" />
                      <Label htmlFor="gallery-dest-local">仅本机浏览器</Label>
                    </div>
                  </RadioGroup>
                </Field>
              ) : null}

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
                  "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-6 py-10 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isDraggingFile
                    ? "border-foreground bg-muted/60"
                    : "border-border bg-muted/20 hover:border-foreground/40 hover:bg-muted/40",
                )}
              >
                {busy ? (
                  <Spinner size="md" />
                ) : (
                  <DsIcon
                    name="upload"
                    size="md"
                    className="text-muted-foreground"
                  />
                )}
                <p className="text-sm font-medium text-foreground">
                  {busy ? "正在保存..." : "点击或拖拽图片、视频至此"}
                </p>
                <p className="text-xs text-muted-foreground">
                  支持常见图片与视频格式，可多选
                </p>
              </div>
            </TabsContent>

            <TabsContent value="url" className="flex flex-col gap-3.5 pt-2">
              <Field
                label="链接地址"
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

              <Field label="标题" htmlFor="gallery-external-title">
                <Input
                  id="gallery-external-title"
                  placeholder="可选，留空自动提取"
                  value={urlTitle}
                  onChange={(event) => onUrlTitleChange(event.target.value)}
                />
              </Field>

              <Field label="类型">
                <RadioGroup
                  value={urlKind}
                  onValueChange={(value) =>
                    onUrlKindChange(value as ExternalKindChoice)
                  }
                  className="flex flex-row flex-wrap gap-4"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="auto" id="gallery-kind-auto" />
                    <Label htmlFor="gallery-kind-auto">自动</Label>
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
            className="rounded-md"
            onClick={() => onOpenChange(false)}
          >
            取消
          </Button>
          {activeTab === "url" ? (
            <Button
              type="button"
              variant="default"
              size="sm"
              className="rounded-md shadow-none"
              disabled={busy || !urlValue.trim()}
              onClick={onSubmitExternalUrl}
            >
              {busy ? <Spinner size="sm" /> : null}
              <span>添加</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="default"
              size="sm"
              className="rounded-md shadow-none"
              disabled={busy}
              onClick={onTriggerFilePicker}
            >
              {busy ? <Spinner size="sm" /> : null}
              <span>选择文件</span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

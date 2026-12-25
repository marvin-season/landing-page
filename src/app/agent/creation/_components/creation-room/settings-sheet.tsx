"use client";

import {
  Dialog,
  DialogContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@landing-page/design-system";
import type { ReactNode } from "react";
import type {
  CreationConfig,
  CreationPreset,
  CreationRoom,
} from "@/lib/creation/model";
import { CreationEditor } from "../creation-editor";
import type { NovelWritingContext } from "../novel/model";

export function SettingsSheet({
  room,
  ended,
  editing,
  copying,
  presets,
  archive,
  includeNovelContext = false,
  novelContext = null,
  novelContextReady = false,
  onOpenChange,
  onSave,
}: {
  room: CreationRoom;
  ended: boolean;
  editing: CreationConfig | null;
  copying: boolean;
  presets: CreationPreset[];
  archive: ReactNode;
  includeNovelContext?: boolean;
  novelContext?: NovelWritingContext | null;
  novelContextReady?: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (
    config: CreationConfig,
    novelContext?: NovelWritingContext,
  ) => Promise<void>;
}) {
  return (
    <Dialog open={Boolean(editing)} onOpenChange={onOpenChange}>
      <DialogContent
        data-creation-panel=""
        className="max-h-[min(90dvh,60rem)] max-w-5xl gap-0"
      >
        <SheetHeader className="shrink-0 pr-12">
          <SheetTitle>{copying ? "复制为新作品" : "创作设定与存档"}</SheetTitle>
          <SheetDescription>
            修改设定只影响后续章节。名称、文风和大纲也在这里；写作技法在续写输入框用
            / 限定，构思时可看到工具调用。
          </SheetDescription>
        </SheetHeader>
        {editing && (!ended || copying) ? (
          <>
            {!copying ? (
              <div className="shrink-0 px-5 pb-1">{archive}</div>
            ) : null}
            {includeNovelContext && !novelContextReady ? (
              <p className="px-5 py-4 text-sm text-muted-foreground">
                正在读取小说设定…
              </p>
            ) : (
              <CreationEditor
                key={`${copying}-${room.version}`}
                initial={editing}
                initialNovelContext={
                  includeNovelContext && novelContext ? novelContext : undefined
                }
                submitLabel={copying ? "创建作品" : "保存设定"}
                presets={presets}
                plain
                roomId={!copying ? room.id : undefined}
                onCancel={() => onOpenChange(false)}
                onSave={onSave}
              />
            )}
          </>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {archive}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

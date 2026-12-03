"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@landing-page/design-system";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { Dispatch, SetStateAction } from "react";
import { worldRequest } from "@/lib/group-chat/client";
import type {
  WorldConfig,
  WorldKind,
  WorldPreset,
  WorldRoom,
} from "@/lib/group-chat/model";
import { createNovel } from "./novel/model";
import { addNovelCopy } from "./novel/use-novel-storage";
import { WorldChoice } from "./world-choice";
import { WorldEditor } from "./world-editor";

export type CreateWorkDraft = {
  config: WorldConfig;
  kind: WorldKind;
  derived: boolean;
  sourceTemplateId?: string;
};

export function startCreateWork(
  config: WorldConfig,
  options: {
    derived?: boolean;
    kind?: WorldKind;
    sourceTemplateId?: string;
  } = {},
): CreateWorkDraft {
  return {
    config: structuredClone(config),
    kind: options.kind ?? "script",
    derived: options.derived ?? false,
    sourceTemplateId: options.sourceTemplateId,
  };
}

export function CreateWorkSheet({
  editing,
  setEditing,
  presets,
}: {
  editing: CreateWorkDraft | null;
  setEditing: Dispatch<SetStateAction<CreateWorkDraft | null>>;
  presets?: WorldPreset[];
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const editingLabel = editing?.kind === "novel" ? "小说" : "剧本";

  return (
    <Sheet
      open={Boolean(editing)}
      onOpenChange={(open) => {
        if (!open) setEditing(null);
      }}
    >
      <SheetContent
        data-worlds-panel=""
        className="w-full gap-0 overflow-hidden sm:max-w-2xl"
      >
        <SheetHeader className="shrink-0 border-b border-border pr-12">
          <SheetTitle>
            {editing?.derived ? "从模板派生" : "创建作品"}
          </SheetTitle>
          <SheetDescription>
            小说和剧本的设定项不同。切换后填写对应内容，确认后进入作品。
          </SheetDescription>
        </SheetHeader>
        {editing ? (
          <>
            <div className="shrink-0 px-5 pt-3">
              <div
                role="group"
                aria-label="作品类型"
                className="flex items-center gap-1"
              >
                {(["script", "novel"] as const).map((kind) => (
                  <WorldChoice
                    key={kind}
                    selected={editing.kind === kind}
                    onSelect={() =>
                      setEditing((current) =>
                        current ? { ...current, kind } : current,
                      )
                    }
                  >
                    {kind === "script" ? "剧本" : "小说"}
                  </WorldChoice>
                ))}
              </div>
            </div>
            <WorldEditor
              initial={editing.config}
              kind={editing.kind}
              submitLabel={editing.derived ? "确认派生" : `创建${editingLabel}`}
              presets={presets}
              onPresetSaved={() => {
                void queryClient.invalidateQueries({
                  queryKey: ["world-presets"],
                });
              }}
              onCancel={() => setEditing(null)}
              onSave={async (config) => {
                const result = await worldRequest<{ room: WorldRoom }>(
                  "rooms",
                  "POST",
                  {
                    ...config,
                    kind: editing.kind,
                    ...(editing.sourceTemplateId
                      ? { sourceTemplateId: editing.sourceTemplateId }
                      : {}),
                  },
                );
                if (editing.kind === "novel") {
                  try {
                    await addNovelCopy(
                      `${result.room.ownerId}:${result.room.id}`,
                      {
                        ...createNovel(config),
                        updatedAt: Date.now(),
                      },
                    );
                  } catch {
                    try {
                      await worldRequest(`rooms/${result.room.id}`, "DELETE");
                    } catch {
                      void queryClient.invalidateQueries({
                        queryKey: ["world-rooms"],
                      });
                      throw new Error(
                        "小说未能保存到本机，空作品也未能清理。请在作品列表删除空作品后重试。",
                      );
                    }
                    throw new Error(
                      "小说未能保存到本机。请检查浏览器存储空间后重试。",
                    );
                  }
                }
                void queryClient.invalidateQueries({
                  queryKey: ["world-rooms"],
                });
                router.push(`/agent/worlds/${result.room.id}`);
              }}
            />
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

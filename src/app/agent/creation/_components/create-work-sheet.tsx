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
import { creationRequest } from "@/lib/creation/client";
import type {
  CreationConfig,
  CreationPreset,
  CreationRoom,
} from "@/lib/creation/model";
import { CreationEditor } from "./creation-editor";
import { createNovel } from "./novel/model";
import { addNovelCopy } from "./novel/use-novel-storage";

export type CreateWorkDraft = {
  config: CreationConfig;
  derived: boolean;
  sourceTemplateId?: string;
};

export function startCreateWork(
  config: CreationConfig,
  options: {
    derived?: boolean;
    sourceTemplateId?: string;
  } = {},
): CreateWorkDraft {
  return {
    config: structuredClone(config),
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
  presets?: CreationPreset[];
}) {
  const router = useRouter();
  const queryClient = useQueryClient();

  return (
    <Sheet
      open={Boolean(editing)}
      onOpenChange={(open) => {
        if (!open) setEditing(null);
      }}
    >
      <SheetContent
        data-creation-panel=""
        className="w-full gap-0 overflow-hidden sm:max-w-2xl"
      >
        <SheetHeader className="shrink-0 border-b border-border pr-12">
          <SheetTitle>
            {editing?.derived ? "从模板派生" : "创建作品"}
          </SheetTitle>
          <SheetDescription>
            填写背景、大纲与登场角色，确认后进入小说创作台。
          </SheetDescription>
        </SheetHeader>
        {editing ? (
          <CreationEditor
            initial={editing.config}
            submitLabel={editing.derived ? "确认派生" : "创建小说"}
            presets={presets}
            onPresetSaved={() => {
              void queryClient.invalidateQueries({
                queryKey: ["world-presets"],
              });
            }}
            onCancel={() => setEditing(null)}
            onSave={async (config) => {
              const result = await creationRequest<{ room: CreationRoom }>(
                "rooms",
                "POST",
                {
                  ...config,
                  ...(editing.sourceTemplateId
                    ? { sourceTemplateId: editing.sourceTemplateId }
                    : {}),
                },
              );
              try {
                await addNovelCopy(`${result.room.ownerId}:${result.room.id}`, {
                  ...createNovel(config),
                  updatedAt: Date.now(),
                });
              } catch {
                try {
                  await creationRequest(`rooms/${result.room.id}`, "DELETE");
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
              void queryClient.invalidateQueries({ queryKey: ["world-rooms"] });
              router.push(`/agent/creation/${result.room.id}`);
            }}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

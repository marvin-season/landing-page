"use client";

import { Button } from "@landing-page/design-system";
import { Copy, Flag, RotateCcw } from "lucide-react";
import { creationRequest } from "@/lib/creation/client";
import type { CreationRoom } from "@/lib/creation/model";
import { useNovelConfirm } from "../novel/novel-confirm-dialog";

export function ArchiveActions({
  room,
  ended,
  pending,
  onPending,
  onCopy,
  onEnded,
}: {
  room: CreationRoom;
  ended: boolean;
  pending: boolean;
  onPending: (work: () => Promise<void>) => void;
  onCopy: () => void;
  onEnded: (room: CreationRoom) => void;
}) {
  const confirm = useNovelConfirm();
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={onCopy}>
        <Copy data-icon="inline-start" />
        仅复制创作设定
      </Button>
      {!ended ? (
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() =>
            void onPending(async () => {
              if (
                !(await confirm({
                  title: "标记为已完结",
                  description:
                    "标记为已完结后将暂停 AI 续写与润色（仍可手动编辑和导出，随时可重新开启 AI 创作）。",
                  confirmLabel: "标记完结",
                }))
              )
                return;
              const data = await creationRequest<{ room: CreationRoom }>(
                `rooms/${room.id}`,
                "PATCH",
                { action: "end" },
              );
              onEnded(data.room);
            })
          }
        >
          <Flag data-icon="inline-start" />
          标记为已完结
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() =>
            void onPending(async () => {
              const data = await creationRequest<{ room: CreationRoom }>(
                `rooms/${room.id}`,
                "PATCH",
                { action: "reopen" },
              );
              onEnded(data.room);
            })
          }
        >
          <RotateCcw data-icon="inline-start" />
          重新开启 AI 创作
        </Button>
      )}
    </div>
  );
}

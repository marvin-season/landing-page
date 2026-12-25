"use client";

import { Button } from "@landing-page/design-system";
import { Copy, Flag } from "lucide-react";
import { worldRequest } from "@/lib/group-chat/client";
import type { WorldRoom } from "@/lib/group-chat/model";

export function ArchiveActions({
  room,
  ended,
  pending,
  onPending,
  onCopy,
  onEnded,
}: {
  room: WorldRoom;
  ended: boolean;
  pending: boolean;
  onPending: (work: () => Promise<void>) => void;
  onCopy: () => void;
  onEnded: (room: WorldRoom) => void;
}) {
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
                !window.confirm(
                  "结束此作品的 AI 创作？仍可手动编辑和导出。想继续使用 AI，可从文件菜单复制整本小说。",
                )
              )
                return;
              const data = await worldRequest<{ room: WorldRoom }>(
                `rooms/${room.id}`,
                "PATCH",
                { action: "end" },
              );
              onEnded(data.room);
            })
          }
        >
          <Flag data-icon="inline-start" />
          结束 AI 创作
        </Button>
      ) : null}
    </div>
  );
}

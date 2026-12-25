"use client";

import type { ComponentProps, ReactNode } from "react";
import { LocalLink as Link } from "@/app/[lang]/bookkeeping/_components/shared/local-link";
import { bookkeepingPath } from "@/lib/bookkeeping-pwa/routes";

function AnnouncementLink(props: ComponentProps<typeof Link>) {
  return (
    <Link
      className="text-primary underline underline-offset-4 hover:text-primary/80"
      {...props}
    />
  );
}

// Author rich built-in bodies here; builtin.ts retains plain text for search/API.
export const builtinAnnouncementBodies: Record<string, ReactNode> = {
  "builtin:local-data-backup": (
    <div className="flex flex-col gap-4">
      <p>数据仅存本机，不会云同步，可离线记账。</p>
      <p>
        换设备、卸载应用或清理浏览器前，请先到
        <AnnouncementLink
          href={bookkeepingPath("settings", { section: "backup" })}
        >
          备份&amp;还原
        </AnnouncementLink>
        导出数据。
      </p>
      <p>
        <AnnouncementLink
          href={bookkeepingPath("settings", { section: "companion-album" })}
        >
          自定义图集
        </AnnouncementLink>
        可上传图片或导入示例，需单独导出，不包含在账本备份中。
      </p>
    </div>
  ),
};

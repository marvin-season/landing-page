import { DotPulse } from "ldrs/react";
import "ldrs/react/DotPulse.css";

export function NovelWaitingDots() {
  return (
    <div
      aria-hidden="true"
      className="inline-flex h-4 shrink-0 items-center text-primary motion-reduce:hidden"
    >
      <DotPulse size={20} speed={1.3} color="currentColor" />
    </div>
  );
}

export function NovelChapterWait({
  title,
  compressing,
}: {
  title: string;
  compressing: boolean;
}) {
  return (
    <div
      role="status"
      className="flex items-center gap-2 py-5 text-sm text-muted-foreground"
    >
      <NovelWaitingDots />
      {compressing ? "正在压缩模型上下文…" : `${title}正在构思…详见下方输入框`}
    </div>
  );
}

import type { ReactNode } from "react";
import "./creation.css";

export default function CreationLayout({ children }: { children: ReactNode }) {
  return (
    <div
      lang="zh-CN"
      data-creation-board=""
      className="h-full min-h-0 text-foreground"
    >
      {children}
    </div>
  );
}

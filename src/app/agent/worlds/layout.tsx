import type { ReactNode } from "react";
import "./worlds.css";

export default function WorldsLayout({ children }: { children: ReactNode }) {
  return (
    <div
      lang="zh-CN"
      data-worlds-board=""
      className="h-full min-h-0 text-foreground"
    >
      {children}
    </div>
  );
}

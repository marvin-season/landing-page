import type { Metadata } from "next";
import { IterationPilotContainer } from "./_containers/iteration-pilot-container";

export const metadata: Metadata = {
  title: "Figma 驱动迭代试点",
  description:
    "Figma Variables 自动同步、组件映射与 UI/逻辑物理隔离的落地试点工作台。",
};

export default function FigmaPilotPage() {
  return <IterationPilotContainer />;
}

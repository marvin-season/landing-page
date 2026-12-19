import type { Metadata } from "next";
import { getSiteOrigin } from "@/lib/site-origin";
import { worldsHomePath } from "@/lib/worlds-paths";
import { StoryBoard } from "../_components/story-board";

const title = "开放世界｜AI 小说续写与多角色剧本创作";
const description =
  "开放世界是一个 AI 故事创作工作台。用小说模式逐章续写、润色和整理剧情，或用剧本模式设定世界与角色，推动多角色对话。支持从预设模板开始，也可以导入已有小说。";

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(await getSiteOrigin()),
    title,
    description,
    alternates: { canonical: worldsHomePath },
    openGraph: {
      type: "website",
      locale: "zh_CN",
      url: worldsHomePath,
      title,
      description,
    },
  };
}

export default function WorldsPage() {
  return <StoryBoard />;
}

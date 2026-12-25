import type { Metadata } from "next";
import { getSiteOrigin } from "@/lib/site-origin";
import { worldsHomePath } from "@/lib/worlds-paths";
import { StoryBoard } from "../_components/story-board";

const title = "创作｜AI 长篇小说续写与润色工作台";
const description =
  "创作是一个 AI 长篇小说写作工作台。支持逐章续写、整章与选段润色、剧情整理与多版本管理，可从预设模板开始，也可以导入已有小说。";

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

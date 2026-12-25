import { setI18n } from "@lingui/react/server";
import type { Metadata } from "next";
import { scanDefaultStaticGallery } from "@/lib/gallery/scanner";
import { getI18nInstance, type PageLangParam } from "@/lib/i18n/appRouterI18n";
import { GalleryContainer } from "./_containers/gallery-container";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "相册集",
  description: "图片与视频资源瀑布流展览，支持相册分类与本地导入预览。",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function GalleryPage({ params }: PageLangParam) {
  const { lang } = await params;
  setI18n(getI18nInstance(lang));

  const staticItems = scanDefaultStaticGallery();

  return <GalleryContainer initialStaticItems={staticItems} />;
}

import { Button } from "@landing-page/design-system";
import { setI18n } from "@lingui/react/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { BrandStatusPage } from "@/components/brand-status-page";
import { Link } from "@/components/link/link";
import { checkGalleryAccess } from "@/lib/gallery/access";
import { scanDefaultStaticGallery } from "@/lib/gallery/scanner";
import { getI18nInstance, type PageLangParam } from "@/lib/i18n/appRouterI18n";
import { sourceLocale } from "@/lib/i18n/locales";
import { getAuthorizationUrl } from "@/lib/page-auth";
import { getUserRole } from "~/server/db/auth-users";
import { isR2Configured } from "~/server/gallery/r2";
import {
  attachGalleryViewCounts,
  loadGalleryViewCountMap,
  loadSignedR2GalleryItems,
} from "~/server/gallery/service";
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

function getGalleryReturnPath(lang: string) {
  return lang === sourceLocale ? "/gallery" : `/${lang}/gallery`;
}

export default async function GalleryPage({ params }: PageLangParam) {
  const { lang } = await params;
  setI18n(getI18nInstance(lang));

  const session = await auth();
  const access = await checkGalleryAccess({
    userId: session?.user?.id,
    getRole: getUserRole,
  });

  const galleryPath = getGalleryReturnPath(lang);

  if (!access.allowed) {
    if (access.reason === "unauthenticated") {
      redirect(getAuthorizationUrl(galleryPath, lang));
    }

    async function switchAccount() {
      "use server";
      await signOut({
        redirectTo: getAuthorizationUrl(galleryPath, lang),
      });
    }

    return (
      <BrandStatusPage
        eyebrow="403 · SUPER ADMIN"
        title="仅超级管理员可访问"
        description="当前账号没有进入相册集的权限，请切换为超级管理员账号后继续。"
        actions={
          <>
            <Button asChild>
              <Link href="/">返回首页</Link>
            </Button>
            <form action={switchAccount}>
              <Button type="submit" variant="outline">
                切换账号
              </Button>
            </form>
          </>
        }
      />
    );
  }

  const r2Enabled = isR2Configured();
  const [r2ItemsRaw, staticItemsRaw, viewCountMap] = await Promise.all([
    r2Enabled ? loadSignedR2GalleryItems() : Promise.resolve([]),
    Promise.resolve(scanDefaultStaticGallery()),
    loadGalleryViewCountMap(),
  ]);

  const r2Items = attachGalleryViewCounts(r2ItemsRaw, viewCountMap);
  const staticItems = attachGalleryViewCounts(staticItemsRaw, viewCountMap);

  return (
    <GalleryContainer
      initialR2Items={r2Items}
      initialStaticItems={staticItems}
      r2Enabled={r2Enabled}
    />
  );
}

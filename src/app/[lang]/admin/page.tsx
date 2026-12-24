import { Trans } from "@lingui/react/macro";
import { setI18n } from "@lingui/react/server";
import { Link } from "@/components/link/link";
import { getI18nInstance, type PageLangParam } from "@/lib/i18n/appRouterI18n";
import { PrefetchUsersLink } from "./_components/prefetch-users-link";
import type { AdminToolItem } from "./_types";
import { AdminHomeView } from "./_views/admin-home-view";

export default async function AdminPage({ params }: PageLangParam) {
  const { lang } = await params;
  // Pages can render independently of their layout during RSC navigation.
  setI18n(getI18nInstance(lang));

  const tools: AdminToolItem[] = [
    {
      href: "/admin/bookkeeping",
      title: <Trans>记账公告</Trans>,
      description: <Trans>管理记账公告、草稿与发布时间</Trans>,
      linkWrapper: (card) => (
        <Link href="/admin/bookkeeping" className="block">
          {card}
        </Link>
      ),
    },
    {
      href: "/admin/users",
      title: "闲人止步",
      description: "管理用户列表，创建管理员或访客",
      linkWrapper: (card) => (
        <PrefetchUsersLink href="/admin/users" className="block">
          {card}
        </PrefetchUsersLink>
      ),
    },
  ];

  return <AdminHomeView heading="管理入口" tools={tools} />;
}

import { DsIcon } from "@landing-page/design-system";
import { Trans } from "@lingui/react/macro";
import type { ReactNode } from "react";

export interface HomeProfileData {
  name: ReactNode;
  eyebrow: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  summary: ReactNode;
  action: {
    href: string;
    label: ReactNode;
    analyticsId: string;
    external: boolean;
  };
}

export const defaultHomeProfile: HomeProfileData = {
  name: <Trans>Explore AI</Trans>,
  eyebrow: <Trans>Ideas start with curiosity</Trans>,
  title: <Trans>Your AI workspace</Trans>,
  subtitle: <Trans>Ask, learn, and create with AI.</Trans>,
  summary: (
    <Trans>
      Explore knowledge, work through questions, and turn ideas into something
      useful with AI conversations and creative tools.
    </Trans>
  ),
  action: {
    href: "/agent",
    label: <Trans>Chat with AI</Trans>,
    analyticsId: "agent",
    external: false,
  },
};

export interface HomeNavLinkData {
  href: string;
  target?: "_blank";
  analyticsId: string;
  title: ReactNode;
  description: ReactNode;
  badge: string;
  iconSlot: ReactNode;
}

export const navLinks: HomeNavLinkData[] = [
  {
    href: "/knowledge",
    analyticsId: "knowledge",
    title: <Trans>Knowledge</Trans>,
    description: (
      <Trans>
        Documentation on frontend development, AI applications, and engineering
        practices
      </Trans>
    ),
    badge: "Core",
    iconSlot: <DsIcon name="book-open" size="md" />,
  },
  {
    href: "/figma-pilot",
    analyticsId: "figma_pilot",
    title: "Design System",
    description: "Figma 驱动的语义色板、72 个矢量图标与 17 个基础组件实时预览",
    badge: "DS",
    iconSlot: <DsIcon name="layers" size="md" />,
  },
  {
    href: "/bookkeeping",
    analyticsId: "bookkeeping",
    title: <Trans>记露</Trans>,
    description: (
      <>
        <Trans>个人记账</Trans> · <Trans>支出统计</Trans> ·
        <Trans>热量记录</Trans>
      </>
    ),
    badge: "NEW",
    iconSlot: <DsIcon name="wallet" size="md" />,
  },
  {
    href: "/agent",
    analyticsId: "agent",
    title: <Trans>Agent UI</Trans>,
    description: <Trans>Main chat flow powered by Mastra</Trans>,
    badge: "Chat",
    iconSlot: <DsIcon name="bot" size="md" />,
  },
  {
    href: "/agent/creation",
    analyticsId: "worlds",
    title: "创作",
    description: "AI 长篇小说续写、润色与剧情整理工作台",
    badge: "NEW",
    iconSlot: <DsIcon name="book-open" size="md" />,
  },
  {
    href: "/saltline-fable-5.2",
    target: "_blank",
    analyticsId: "saltline_fable",
    title: "Saltline Fable 5.2",
    description: "打开 Saltline Fable 5.2",
    badge: "NEW",
    iconSlot: <DsIcon name="book-open" size="md" />,
  },
  {
    href: "/gallery",
    analyticsId: "gallery",
    title: "相册集",
    description: "图片与视频瀑布流展览，支持目录自动归类与本地导入",
    badge: "NEW",
    iconSlot: <DsIcon name="images" size="md" />,
  },
  {
    href: "/resume",
    analyticsId: "resume",
    title: "个人介绍",
    description: "对 AI 前景的认知与对未来的看法",
    badge: "Profile",
    iconSlot: <DsIcon name="file-user" size="md" />,
  },
  {
    href: "https://marvin-season.github.io/registry-template/",
    analyticsId: "registry_template",
    title: <Trans>Design System & Component Libs</Trans>,
    description: <Trans>Reusable UI components and design references</Trans>,
    badge: "External",
    iconSlot: <DsIcon name="shapes" size="md" />,
  },
  {
    href: "/changelog",
    analyticsId: "changelog",
    title: <Trans>Product updates</Trans>,
    description: <Trans>Three iterations of the Docs workspace</Trans>,
    badge: "Changelog",
    iconSlot: <DsIcon name="history" size="md" />,
  },
];

import { DsIcon } from "@landing-page/design-system";
import { Trans } from "@lingui/react/macro";
import { BookOpen, Bot, FileUser, Globe, Shapes, Wallet } from "lucide-react";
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
    iconSlot: <BookOpen className="size-4" aria-hidden="true" />,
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
    iconSlot: <Wallet className="size-4" aria-hidden="true" />,
  },
  {
    href: "/agent",
    analyticsId: "agent",
    title: <Trans>Agent UI</Trans>,
    description: <Trans>Main chat flow powered by Mastra</Trans>,
    badge: "Chat",
    iconSlot: <Bot className="size-4" aria-hidden="true" />,
  },
  {
    href: "/agent/worlds",
    analyticsId: "worlds",
    title: <Trans>开放世界</Trans>,
    description: <Trans>设定一个世界，与多个角色一起展开故事</Trans>,
    badge: "NEW",
    iconSlot: <Globe className="size-4" aria-hidden="true" />,
  },
  {
    href: "/saltline-fable-5.2",
    target: "_blank",
    analyticsId: "saltline_fable",
    title: "Saltline Fable 5.2",
    description: "打开 Saltline Fable 5.2",
    badge: "NEW",
    iconSlot: <BookOpen className="size-4" aria-hidden="true" />,
  },
  {
    href: "/resume",
    analyticsId: "resume",
    title: <Trans>About me in detail</Trans>,
    description: <Trans>Experience, projects, and personal profile</Trans>,
    badge: "Profile",
    iconSlot: <FileUser className="size-4" aria-hidden="true" />,
  },
  {
    href: "https://marvin-season.github.io/registry-template/",
    analyticsId: "registry_template",
    title: <Trans>Design System & Component Libs</Trans>,
    description: <Trans>Reusable UI components and design references</Trans>,
    badge: "External",
    iconSlot: <Shapes className="size-4" aria-hidden="true" />,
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

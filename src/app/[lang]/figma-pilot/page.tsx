import type { Metadata } from "next";
import { DesignSystemOverviewContainer } from "./_containers/design-system-overview-container";
import { loadDesignSystemCatalog } from "./_services/catalog-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Figma 设计系统总览",
  description:
    "与 Figma「设计原型组件」总 Frame 1:1 对应的设计系统总览页：Tokens、Icons 与全部基础组件实时预览。",
};

export default function FigmaPilotPage() {
  const catalog = loadDesignSystemCatalog();
  return <DesignSystemOverviewContainer catalog={catalog} />;
}

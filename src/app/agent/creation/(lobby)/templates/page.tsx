import type { Metadata } from "next";
import { loadCreationTemplates } from "@/lib/creation/creation-templates";
import { CreationTemplatesLobby } from "../../_components/creation-templates-lobby";

export const metadata: Metadata = {
  title: "模板 · 创作",
  robots: { index: false, follow: false },
};

export default function CreationTemplatesPage() {
  return <CreationTemplatesLobby templates={loadCreationTemplates()} />;
}

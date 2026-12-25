import type { Metadata } from "next";
import { auth } from "@/auth";
import { exampleCreation } from "@/lib/creation/creation-templates";
import { CreationLobby } from "../../_components/creation-lobby";

export const metadata: Metadata = {
  title: "我的作品 · 创作",
  robots: { index: false, follow: false },
};

export default async function CreationWorksPage() {
  const session = await auth();
  return (
    <CreationLobby
      ownerId={session?.user?.id}
      defaultConfig={exampleCreation}
    />
  );
}

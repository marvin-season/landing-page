import type { PageLangParam } from "@/lib/i18n/appRouterI18n";
import Experience from "./_components/experience";
import Intro from "./_components/intro";
import Stack from "./_components/stack";
import { ResumeView } from "./_views/resume-view";

export default async function ResumePage({ params }: PageLangParam) {
  await params;

  return (
    <ResumeView
      stackSlot={<Stack />}
      introSlot={<Intro />}
      experienceSlot={<Experience />}
    />
  );
}

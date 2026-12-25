import type { PageLangParam } from "@/lib/i18n/appRouterI18n";
import { ProfileContainer } from "./_containers/profile-container";

export default async function ResumePage({ params }: PageLangParam) {
  await params;

  return <ProfileContainer />;
}

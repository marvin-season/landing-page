import "server-only";

import { Button, DsIcon } from "@landing-page/design-system";
import { Link } from "@/components/link/link";
import { profileContent } from "../_services/profile-data";
import { ResumeView } from "../_views/resume-view";

export function ProfileContainer() {
  return (
    <ResumeView
      backLinkSlot={
        <Link href="/">
          <DsIcon name="arrow-left" size="md" />
          返回首页
        </Link>
      }
      eyebrow={profileContent.eyebrow}
      authorName={profileContent.authorName}
      authorRole={profileContent.authorRole}
      headline={profileContent.headline}
      lead={profileContent.lead}
      signals={profileContent.signals}
      prospectsHeading={profileContent.prospectsHeading}
      prospectsLead={profileContent.prospectsLead}
      prospects={profileContent.prospects}
      horizonsHeading={profileContent.horizonsHeading}
      horizonsLead={profileContent.horizonsLead}
      horizons={profileContent.horizons}
      principlesHeading={profileContent.principlesHeading}
      principlesLead={profileContent.principlesLead}
      principles={profileContent.principles}
      closingQuote={profileContent.closingQuote}
      closingNote={profileContent.closingNote}
      actionSlots={profileContent.actions.map((action) => (
        <Button key={action.href} variant={action.variant} size="md" asChild>
          <Link
            href={action.href}
            eventName="Profile CTA Click"
            eventProperties={{
              target: action.analyticsId,
              location: "profile",
            }}
          >
            {action.label}
            <DsIcon name="arrow-right" size="sm" />
          </Link>
        </Button>
      ))}
    />
  );
}

import { DsIcon } from "@landing-page/design-system";
import { Trans } from "@lingui/react/macro";
import { Link } from "@/components/link/link";
import { changelogReleases } from "../_services/changelog-data";
import { ChangelogView } from "../_views/changelog-view";

export function ChangelogContainer() {
  return (
    <ChangelogView
      releases={changelogReleases}
      eyebrowLabel={<Trans>Changelog</Trans>}
      heading={<Trans>Product updates</Trans>}
      description={
        <Trans>
          Three shipped iterations of the Docs workspace, from reading files to
          citing PDF text to selection-aware AI.
        </Trans>
      }
      versionsHeading={<Trans>Release versions</Trans>}
      currentBadgeLabel={<Trans>Current</Trans>}
      backLinkSlot={
        <Link href="/">
          <DsIcon name="arrow-left" size="md" />
          <Trans>Back to home</Trans>
        </Link>
      }
      ctaLinkSlot={
        <Link
          href="/knowledge"
          eventName="Changelog CTA Click"
          eventProperties={{ target: "knowledge", location: "changelog" }}
        >
          <Trans>Open Docs workspace</Trans>
          <DsIcon name="arrow-right" size="md" />
        </Link>
      }
    />
  );
}

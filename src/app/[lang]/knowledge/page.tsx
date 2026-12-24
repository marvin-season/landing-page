import { DsIcon } from "@landing-page/design-system";
import { msg } from "@lingui/core/macro";
import type { Metadata } from "next";
import { Link } from "@/components/link/link";
import { getI18nInstance, type PageLangParam } from "@/lib/i18n/appRouterI18n";
import { KnowledgeScenes } from "./_components/knowledge-scenes";
import { KnowledgeOverviewView } from "./_views/knowledge-overview-view";

const pageTitle = msg`Docs & Knowledge`;
const pageDescription = msg`Read PDF and Markdown documents without an account. Select passages, collect quotes with page references, and return to highlighted PDF text in a dedicated document workspace.`;

export async function generateMetadata({
  params,
}: PageLangParam): Promise<Metadata> {
  const { lang } = await params;
  const i18n = getI18nInstance(lang);
  const title = i18n._(pageTitle);
  const description = i18n._(pageDescription);

  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary", title, description },
  };
}

export default async function KnowledgePage({ params }: PageLangParam) {
  const { lang } = await params;
  const i18n = getI18nInstance(lang);

  return (
    <div
      data-figma-tokens="synced"
      className="min-h-dvh bg-background text-foreground"
    >
      <KnowledgeScenes
        overview={
          <KnowledgeOverviewView
            backLinkSlot={
              <Link href="/">
                <DsIcon name="arrow-left" size="md" />
                {i18n._(msg`Back to home`)}
              </Link>
            }
            badgeLabel={i18n._(msg`Docs`)}
            title={i18n._(msg`Docs & Knowledge`)}
            subtitle={i18n._(
              msg`Read, explore, and ask questions. Your documents and ideas, side by side.`,
            )}
            featuresAriaLabel={i18n._(msg`Read and explore documents`)}
            features={[
              {
                id: "read",
                icon: "file-text",
                title: i18n._(msg`Read PDF and Markdown files`),
                description: i18n._(
                  msg`Open a PDF or Markdown document without an account. Browse PDF pages, adjust the zoom, or read formatted Markdown in one workspace.`,
                ),
              },
              {
                id: "quote",
                icon: "quote",
                title: i18n._(msg`Keep the passages that matter`),
                description: i18n._(
                  msg`Select a passage and add it to your conversation as a quote. Keep the document name and page number alongside your questions and notes.`,
                ),
              },
              {
                id: "locate",
                icon: "scan-text",
                title: i18n._(msg`Find every quote in context`),
                description: i18n._(
                  msg`Click a PDF quote to return to its page and highlight the original passage. Read surrounding paragraphs without losing your place in the conversation.`,
                ),
              },
            ]}
            footnote={i18n._(
              msg`Try the included sample or open your own file. Documents and notes stay in the current page session; AI replies and scanned-document OCR are not available yet.`,
            )}
          />
        }
      />
    </div>
  );
}

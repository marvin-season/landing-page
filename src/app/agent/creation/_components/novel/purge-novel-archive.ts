import { novelSettingsHintKey } from "@/lib/creation/standalone-novel-config";
import { deleteContinuationDraft } from "./chapter-draft-backup";
import { deleteChapterEditorDrafts } from "./chapter-editor-drafts";
import { deleteNovelHistory } from "./novel-history-store";
import { deleteNovelRecord } from "./novel-local-store";
import { deleteLocalNovelRun } from "./novel-run-client";
import { deletePendingResultBackup } from "./pending-result-backup";

export function novelArchiveLock(key: string) {
  return `novel-archive:${key}`;
}

export async function purgeNovelArchive(
  key: string,
  storage: Pick<Storage, "removeItem">,
) {
  // Keep the archive in the library until every auxiliary database is clean.
  // A failed or interrupted cleanup can then be retried from the same row.
  await deleteLocalNovelRun(key);
  await deleteContinuationDraft(key);
  await deleteChapterEditorDrafts(key);
  await deletePendingResultBackup(key);
  await deleteNovelHistory(key);
  storage.removeItem(`novel-pending:v1:${key}`);
  storage.removeItem(`novel-thinking-history:v1:${key}`);
  storage.removeItem(`novel-reading:v1:${key}`);
  storage.removeItem(novelSettingsHintKey(key.slice(key.lastIndexOf(":") + 1)));
  await deleteNovelRecord(key);
}

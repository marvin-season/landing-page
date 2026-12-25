import { after } from "next/server";
import { auth } from "@/auth";
import { createNovelHandlers } from "@/lib/creation/novel";
import { createNovelRunStore } from "@/lib/creation/novel-run-store";
import { creationStore, getCreationDatabase } from "@/lib/creation/store";
import { mastra } from "~/mastra-server";
import { getUserRole } from "~/server/db/auth-users";
import { novelQuotaStore } from "~/server/db/novel-quota";

export const runtime = "nodejs";
export const maxDuration = 300;

const handle = createNovelHandlers({
  getUser: async () => (await auth())?.user?.id ?? null,
  getRole: getUserRole,
  store: creationStore,
  mastra,
  runs: createNovelRunStore(getCreationDatabase),
  schedule: after,
  quota: novelQuotaStore,
});

export { handle as DELETE, handle as GET, handle as POST };

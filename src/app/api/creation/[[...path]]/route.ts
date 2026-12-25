import { auth } from "@/auth";
import { createCreationHandlers } from "@/lib/creation/http";
import { completeText, listModels } from "@/lib/creation/provider";
import { creationStore } from "@/lib/creation/store";
import { getUserRole } from "~/server/db/auth-users";
import { novelQuotaStore } from "~/server/db/novel-quota";

export const runtime = "nodejs";
const handle = createCreationHandlers({
  store: creationStore,
  complete: completeText,
  models: listModels,
  getUser: async () => (await auth())?.user?.id ?? null,
  getRole: getUserRole,
  quota: novelQuotaStore,
});
async function route(
  request: Request,
  context: { params: Promise<{ path?: string[] }> },
) {
  return handle(request, (await context.params).path ?? []);
}

export { route as GET, route as POST, route as PATCH, route as DELETE };

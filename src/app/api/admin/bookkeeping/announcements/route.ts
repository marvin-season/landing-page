import { auth } from "@/auth";
import { createAnnouncementHandlers } from "@/lib/bookkeeping-announcements/http";
import { announcementStore } from "~/server/db/announcements";
import { getUserRole } from "~/server/db/auth-users";

export const runtime = "nodejs";
const handler = createAnnouncementHandlers({
  store: announcementStore,
  getActor: async () => {
    const session = await auth();
    if (!session?.user?.id) return null;
    return { id: session.user.id, role: await getUserRole(session.user.id) };
  },
}).admin;

export { handler as GET, handler as POST, handler as PATCH, handler as DELETE };

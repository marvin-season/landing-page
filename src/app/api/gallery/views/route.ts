import { auth } from "@/auth";
import { createGalleryViewsHttpHandlers } from "@/lib/gallery/views-http";
import { getUserRole } from "~/server/db/auth-users";
import { galleryViewStore } from "~/server/db/gallery-views";

export const runtime = "nodejs";

const handlers = createGalleryViewsHttpHandlers({
  getActor: async () => {
    const session = await auth();
    if (!session?.user?.id) return null;
    try {
      return {
        id: session.user.id,
        role: await getUserRole(session.user.id),
      };
    } catch {
      return { id: session.user.id, role: null };
    }
  },
  store: galleryViewStore,
});

export const GET = handlers.listViews;
export const POST = handlers.recordView;

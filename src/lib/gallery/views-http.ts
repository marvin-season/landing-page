import { z } from "zod";
import type { UserRole } from "@/lib/auth-users/roles";
import type {
  GalleryMediaViewRecord,
  RecordGalleryViewInput,
} from "~/server/db/gallery-views";

export type GalleryViewActor = { id: string; role: UserRole | null } | null;

const recordViewSchema = z.object({
  mediaKey: z.string().trim().min(1).max(512),
  title: z.string().trim().min(1).max(255),
  album: z.string().trim().min(1).max(120),
  kind: z.enum(["image", "video"]),
});

export interface GalleryViewsHttpDeps {
  getActor: () => Promise<GalleryViewActor>;
  store: {
    recordView: (
      input: RecordGalleryViewInput,
    ) => Promise<GalleryMediaViewRecord>;
    list: () => Promise<GalleryMediaViewRecord[]>;
  };
}

export function createGalleryViewsHttpHandlers(deps: GalleryViewsHttpDeps) {
  const json = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });

  async function requireSuperAdmin(
    request: Request,
    isWrite: boolean,
  ): Promise<Response | null> {
    const actor = await deps.getActor();
    if (!actor) return json({ error: "unauthorized" }, 401);
    if (actor.role !== "super_admin") return json({ error: "forbidden" }, 403);

    if (isWrite) {
      const origin = request.headers.get("origin");
      if (origin !== new URL(request.url).origin) {
        return json({ error: "forbidden" }, 403);
      }
      if (
        !request.headers.get("content-type")?.startsWith("application/json")
      ) {
        return json({ error: "invalid_input" }, 400);
      }
    }
    return null;
  }

  return {
    async listViews(request: Request): Promise<Response> {
      try {
        const denied = await requireSuperAdmin(request, false);
        if (denied) return denied;
        const records = await deps.store.list();
        return json({ records });
      } catch {
        return json({ error: "unavailable" }, 503);
      }
    },

    async recordView(request: Request): Promise<Response> {
      try {
        const denied = await requireSuperAdmin(request, true);
        if (denied) return denied;
        const input = recordViewSchema.parse(await request.json());
        const record = await deps.store.recordView(input);
        return json({ record });
      } catch (error) {
        if (error instanceof z.ZodError || error instanceof SyntaxError) {
          return json({ error: "invalid_input" }, 400);
        }
        return json({ error: "unavailable" }, 503);
      }
    },
  };
}

import { auth } from "@/auth";
import { createGalleryHttpHandlers } from "@/lib/gallery/http";
import { getUserRole } from "~/server/db/auth-users";
import { galleryAssetStore } from "~/server/db/gallery-assets";
import {
  createR2ReadUrl,
  createR2UploadUrl,
  deleteR2Object,
  isR2Configured,
} from "~/server/gallery/r2";

export const runtime = "nodejs";

const handlers = createGalleryHttpHandlers({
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
  isR2Configured,
  store: galleryAssetStore,
  createUploadUrl: createR2UploadUrl,
  createReadUrl: createR2ReadUrl,
  deleteObject: deleteR2Object,
});

export const GET = handlers.listAssets;
export const POST = handlers.commitAsset;
export const DELETE = handlers.deleteAsset;

import { z } from "zod";
import type { UserRole } from "@/lib/auth-users/roles";
import {
  DEFAULT_LOCAL_ALBUM,
  deriveTitleFromUrlOrFilename,
  detectMediaKindFromMime,
  detectMediaKindFromPath,
  formatAlbumLabel,
} from "@/lib/gallery/media-utils";
import type { GalleryMediaItem } from "@/lib/gallery/types";
import {
  type CreateGalleryAssetInput,
  GalleryAssetNotFound,
  type GalleryAssetRecord,
} from "~/server/db/gallery-assets";
import {
  buildGalleryObjectKey,
  R2NotConfiguredError,
} from "~/server/gallery/r2";

export type GalleryActor = { id: string; role: UserRole | null } | null;

const uploadUrlSchema = z.object({
  filename: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(1).max(120),
  album: z.string().trim().max(120).optional(),
});

const commitAssetSchema = z.object({
  id: z.string().trim().min(1).max(128),
  objectKey: z.string().trim().min(1).max(512),
  album: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(255),
  kind: z.enum(["image", "video"]),
  mimeType: z.string().trim().min(1).max(120),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  duration: z.number().positive().optional(),
  sizeBytes: z.number().int().positive().optional(),
});

const deleteAssetSchema = z.object({
  id: z.string().trim().min(1).max(128),
});

function normalizeAlbum(album?: string): string {
  const cleaned = album
    ?.trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/");
  return cleaned || DEFAULT_LOCAL_ALBUM;
}

export interface GalleryHttpDeps {
  getActor: () => Promise<GalleryActor>;
  isR2Configured: () => boolean;
  store: {
    list: () => Promise<GalleryAssetRecord[]>;
    create: (input: CreateGalleryAssetInput) => Promise<GalleryAssetRecord>;
    remove: (id: string) => Promise<GalleryAssetRecord>;
  };
  createUploadUrl: (objectKey: string, contentType: string) => Promise<string>;
  createReadUrl: (objectKey: string) => Promise<string>;
  deleteObject: (objectKey: string) => Promise<void>;
  createId?: () => string;
}

export function createGalleryHttpHandlers(deps: GalleryHttpDeps) {
  const createId = deps.createId ?? (() => crypto.randomUUID());

  const json = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });

  async function requireSuperAdmin(
    request: Request,
    requireWriteOrigin: boolean,
  ): Promise<{ actor: { id: string; role: "super_admin" } } | Response> {
    const actor = await deps.getActor();
    if (!actor) return json({ error: "unauthorized" }, 401);
    if (actor.role !== "super_admin") return json({ error: "forbidden" }, 403);

    if (requireWriteOrigin) {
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

    return { actor: { id: actor.id, role: "super_admin" } };
  }

  async function toSignedItem(
    record: GalleryAssetRecord,
  ): Promise<GalleryMediaItem> {
    const [src, posterSrc] = await Promise.all([
      deps.createReadUrl(record.objectKey),
      record.posterKey
        ? deps.createReadUrl(record.posterKey)
        : Promise.resolve(undefined),
    ]);
    return {
      id: record.id,
      title: record.title,
      album: record.album,
      albumLabel: formatAlbumLabel(record.album),
      kind: record.kind,
      source: "r2",
      src,
      posterSrc,
      objectKey: record.objectKey,
      mimeType: record.mimeType,
      width: record.width ?? undefined,
      height: record.height ?? undefined,
      duration: record.duration ?? undefined,
      sizeBytes: record.sizeBytes ?? undefined,
      createdAt: record.createdAt,
    };
  }

  async function handleError(error: unknown): Promise<Response> {
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return json({ error: "invalid_input" }, 400);
    }
    if (error instanceof GalleryAssetNotFound) {
      return json({ error: "not_found" }, 404);
    }
    if (error instanceof R2NotConfiguredError) {
      return json({ error: "r2_not_configured" }, 503);
    }
    return json({ error: "unavailable" }, 503);
  }

  return {
    async listAssets(request: Request): Promise<Response> {
      try {
        const authResult = await requireSuperAdmin(request, false);
        if (authResult instanceof Response) return authResult;

        if (!deps.isR2Configured()) {
          return json({ items: [], r2Enabled: false });
        }

        const records = (await deps.store.list()).filter(
          (record) => record.kind === "image",
        );
        const items = await Promise.all(records.map(toSignedItem));
        return json({ items, r2Enabled: true });
      } catch (error) {
        return handleError(error);
      }
    },

    async requestUploadUrl(request: Request): Promise<Response> {
      try {
        const authResult = await requireSuperAdmin(request, true);
        if (authResult instanceof Response) return authResult;

        if (!deps.isR2Configured()) {
          return json({ error: "r2_not_configured" }, 503);
        }

        const body = uploadUrlSchema.parse(await request.json());
        const kind =
          detectMediaKindFromMime(body.contentType) ??
          detectMediaKindFromPath(body.filename);
        if (kind !== "image") {
          return json({ error: "unsupported_media_type" }, 400);
        }

        const id = createId();
        const album = normalizeAlbum(body.album);
        const objectKey = buildGalleryObjectKey(album, body.filename, id);
        const uploadUrl = await deps.createUploadUrl(
          objectKey,
          body.contentType,
        );

        return json({
          id,
          objectKey,
          album,
          kind,
          title: deriveTitleFromUrlOrFilename(body.filename),
          contentType: body.contentType,
          uploadUrl,
        });
      } catch (error) {
        return handleError(error);
      }
    },

    async commitAsset(request: Request): Promise<Response> {
      try {
        const authResult = await requireSuperAdmin(request, true);
        if (authResult instanceof Response) return authResult;

        if (!deps.isR2Configured()) {
          return json({ error: "r2_not_configured" }, 503);
        }

        const body = commitAssetSchema.parse(await request.json());
        const album = normalizeAlbum(body.album);
        const record = await deps.store.create({
          id: body.id,
          objectKey: body.objectKey,
          album,
          title: body.title,
          kind: body.kind,
          mimeType: body.mimeType,
          width: body.width ?? null,
          height: body.height ?? null,
          duration: body.duration ?? null,
          sizeBytes: body.sizeBytes ?? null,
          createdBy: authResult.actor.id,
        });

        return json({ item: await toSignedItem(record) }, 201);
      } catch (error) {
        return handleError(error);
      }
    },

    async deleteAsset(request: Request): Promise<Response> {
      try {
        const authResult = await requireSuperAdmin(request, true);
        if (authResult instanceof Response) return authResult;

        const body = deleteAssetSchema.parse(await request.json());
        const removed = await deps.store.remove(body.id);

        if (deps.isR2Configured()) {
          await deps.deleteObject(removed.objectKey);
          if (removed.posterKey) {
            await deps.deleteObject(removed.posterKey);
          }
        }

        return json({ success: true });
      } catch (error) {
        return handleError(error);
      }
    },
  };
}

import { getBuiltinAnnouncements } from "@/lib/bookkeeping-announcements/builtin";
import {
  ANNOUNCEMENT_PAGE_SIZE,
  type Announcement,
  type AnnouncementCursor,
  announcementInputSchema,
  databaseIdSchema,
  paginateAnnouncements,
} from "@/lib/bookkeeping-announcements/model";
import type { PrismaClient } from "../../generated/prisma/client";
import { getPrisma } from "./client";

export class AnnouncementNotFound extends Error {}

function toAnnouncement(row: {
  id: string;
  title: string;
  body: string;
  publishedAt: string;
  published: number;
  pinned: number;
}): Announcement {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    publishedAt: row.publishedAt,
    published: Number(row.published) === 1,
    pinned: Number(row.pinned) === 1,
    source: "database",
  };
}

export function createAnnouncementStore(
  getClient: () => PrismaClient = getPrisma,
) {
  return {
    async list({
      cursor,
      q,
      locale,
      admin = false,
      now = new Date().toISOString(),
    }: {
      cursor: AnnouncementCursor | null;
      q: string;
      locale: string;
      admin?: boolean;
      now?: string;
    }) {
      const asOf = cursor && cursor.asOf < now ? cursor.asOf : now;
      const where = ["created_at <= ?"];
      const args: Array<string | number> = [asOf];
      if (!admin) {
        where.push("published = 1 AND published_at <= ?");
        args.push(asOf);
      }
      if (cursor) {
        const pinned = Number(cursor.pinned);
        where.push(
          "(pinned < ? OR (pinned = ? AND (published_at < ? OR (published_at = ? AND id < ?))))",
        );
        args.push(
          pinned,
          pinned,
          cursor.publishedAt,
          cursor.publishedAt,
          cursor.id,
        );
      }
      if (q) {
        where.push("(title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\')");
        const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
        args.push(pattern, pattern);
      }
      args.push(ANNOUNCEMENT_PAGE_SIZE + 1);
      // Prisma's SQLite filters do not keep this keyset order or LIKE ESCAPE.
      const rows = await getClient().$queryRawUnsafe<
        Array<{
          id: string;
          title: string;
          body: string;
          publishedAt: string;
          published: number;
          pinned: number;
        }>
      >(
        `SELECT id, title, body, published_at AS publishedAt, published, pinned FROM bookkeeping_announcements WHERE ${where.join(" AND ")} ORDER BY pinned DESC, published_at DESC, id DESC LIMIT ?`,
        ...args,
      );
      const builtin = admin
        ? []
        : getBuiltinAnnouncements(locale).filter(
            (item) =>
              item.publishedAt <= asOf &&
              `${item.title}\n${item.body}`
                .toLocaleLowerCase()
                .includes(q.toLocaleLowerCase()),
          );
      return paginateAnnouncements(
        [...rows.map(toAnnouncement), ...builtin],
        cursor,
        asOf,
      );
    },
    async save(input: unknown, userId: string, id?: string) {
      const value = announcementInputSchema.parse(input);
      if (id) databaseIdSchema.parse(id);
      const prisma = getClient();
      const now = new Date().toISOString();
      const recordId = id ?? `db:${crypto.randomUUID()}`;
      const data = {
        title: value.title,
        body: value.body,
        publishedAt: value.publishedAt,
        published: Number(value.published),
        pinned: Number(value.pinned),
        updatedAt: now,
        updatedBy: userId,
      };
      if (id) {
        const result = await prisma.bookkeepingAnnouncement.updateMany({
          where: { id },
          data,
        });
        if (!result.count) throw new AnnouncementNotFound();
      } else {
        await prisma.bookkeepingAnnouncement.create({
          data: { ...data, id: recordId, createdAt: now },
        });
      }
      return { ...value, id: recordId, source: "database" as const };
    },
    async remove(id: string) {
      databaseIdSchema.parse(id);
      const result = await getClient().bookkeepingAnnouncement.deleteMany({
        where: { id },
      });
      if (!result.count) throw new AnnouncementNotFound();
    },
  };
}

export const announcementStore = createAnnouncementStore();

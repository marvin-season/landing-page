import { getBuiltinAnnouncements } from "@/lib/bookkeeping-announcements/builtin";
import {
  ANNOUNCEMENT_PAGE_SIZE,
  type Announcement,
  type AnnouncementCursor,
  announcementInputSchema,
  databaseIdSchema,
  paginateAnnouncements,
} from "@/lib/bookkeeping-announcements/model";
import { Prisma, type PrismaClient } from "../../generated/prisma/client";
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
      const where: Prisma.Sql[] = [Prisma.sql`created_at <= ${asOf}`];
      if (!admin) {
        where.push(Prisma.sql`published = 1 AND published_at <= ${asOf}`);
      }
      if (cursor) {
        const pinned = Number(cursor.pinned);
        where.push(Prisma.sql`
          (pinned < ${pinned} OR (pinned = ${pinned} AND (published_at < ${cursor.publishedAt} OR (published_at = ${cursor.publishedAt} AND id < ${cursor.id}))))
        `);
      }
      if (q) {
        const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
        where.push(
          Prisma.sql`(title LIKE ${pattern} ESCAPE '\\' OR body LIKE ${pattern} ESCAPE '\\')`,
        );
      }
      // Prisma's SQLite filters do not keep this keyset order or LIKE ESCAPE.
      const rows = await getClient().$queryRaw<
        Array<{
          id: string;
          title: string;
          body: string;
          publishedAt: string;
          published: number;
          pinned: number;
        }>
      >(Prisma.sql`
        SELECT id, title, body, published_at AS publishedAt, published, pinned
        FROM bookkeeping_announcements
        WHERE ${Prisma.join(where, " AND ")}
        ORDER BY pinned DESC, published_at DESC, id DESC
        LIMIT ${ANNOUNCEMENT_PAGE_SIZE + 1}
      `);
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

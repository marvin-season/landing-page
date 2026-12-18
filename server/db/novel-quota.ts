import {
  novelDailyCharLimit,
  novelQuotaExceededMessage,
  utcDayKey,
} from "@/lib/novel-quota/limits";
import { Prisma, type PrismaClient } from "../../generated/prisma/client";
import { getPrisma } from "./client";

export class NovelQuotaError extends Error {
  constructor(
    message: string,
    readonly status = 429,
  ) {
    super(message);
    this.name = "NovelQuotaError";
  }
}

export type NovelQuotaSnapshot = {
  day: string;
  used: number;
  limit: number;
};

function usedChars(value: number | null | undefined) {
  const used = Number(value ?? 0);
  return Number.isFinite(used) ? Math.max(0, Math.trunc(used)) : 0;
}

export function createNovelQuotaStore(
  getClient: () => PrismaClient = getPrisma,
) {
  return {
    async readUsage(
      fingerprint: string,
      day = utcDayKey(),
    ): Promise<NovelQuotaSnapshot> {
      const row = await getClient().novelFingerprintQuota.findUnique({
        where: { fingerprint_day: { fingerprint, day } },
        select: { chars: true },
      });
      return {
        day,
        used: usedChars(row?.chars),
        limit: novelDailyCharLimit,
      };
    },

    /**
     * 预扣本次 prompt 字符。已超额或本次会超过每日上限时抛出 NovelQuotaError。
     * 同一 run 只应调用一次。写入是一条带上限条件的 upsert，并发预扣不会互相覆盖。
     */
    async reserveInput(fingerprint: string, chars: number, now = new Date()) {
      const amount = Math.max(0, Math.trunc(chars));
      const day = utcDayKey(now);
      const updatedAt = now.toISOString();
      if (amount > novelDailyCharLimit) {
        throw new NovelQuotaError(novelQuotaExceededMessage());
      }
      const rows = await getClient().$queryRaw<Array<{ chars: number }>>(
        Prisma.sql`
          INSERT INTO novel_fingerprint_quota (fingerprint, day, chars, updated_at)
          VALUES (${fingerprint}, ${day}, ${amount}, ${updatedAt})
          ON CONFLICT(fingerprint, day) DO UPDATE SET
            chars = novel_fingerprint_quota.chars + ${amount},
            updated_at = ${updatedAt}
          WHERE novel_fingerprint_quota.chars + ${amount} <= ${novelDailyCharLimit}
          RETURNING chars
        `,
      );
      const row = rows[0];
      if (!row) throw new NovelQuotaError(novelQuotaExceededMessage());
      return {
        day,
        used: usedChars(row.chars),
        limit: novelDailyCharLimit,
      } satisfies NovelQuotaSnapshot;
    },

    /** 任务结束后追加模型输出字符；跨日则记到新的一天。 */
    async addOutput(fingerprint: string, chars: number, now = new Date()) {
      const amount = Math.max(0, Math.trunc(chars));
      const day = utcDayKey(now);
      if (!amount) return this.readUsage(fingerprint, day);
      const updatedAt = now.toISOString();
      const row = await getClient().novelFingerprintQuota.upsert({
        where: { fingerprint_day: { fingerprint, day } },
        create: { fingerprint, day, chars: amount, updatedAt },
        update: { chars: { increment: amount }, updatedAt },
        select: { chars: true },
      });
      return {
        day,
        used: usedChars(row.chars),
        limit: novelDailyCharLimit,
      } satisfies NovelQuotaSnapshot;
    },
  };
}

export type NovelQuotaStore = ReturnType<typeof createNovelQuotaStore>;

export const novelQuotaStore = createNovelQuotaStore();

import { createAnnouncementHandlers } from "@/lib/bookkeeping-announcements/http";
import { announcementStore } from "~/server/db/announcements";

export const runtime = "nodejs";
export const GET = createAnnouncementHandlers({
  store: announcementStore,
  getActor: async () => null,
}).publicList;

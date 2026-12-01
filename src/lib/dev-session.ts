import type { Session } from "next-auth";
import { SUPER_ADMIN_USERNAME } from "@/lib/auth-users/store";

const DEV_SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;

export function developmentSession(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  now = Date.now(),
): Session | null {
  if (nodeEnv !== "development") return null;

  return {
    user: {
      id: SUPER_ADMIN_USERNAME,
      name: SUPER_ADMIN_USERNAME,
      email: `${SUPER_ADMIN_USERNAME}@local.dev`,
    },
    expires: new Date(now + DEV_SESSION_MAX_AGE_MS).toISOString(),
  };
}

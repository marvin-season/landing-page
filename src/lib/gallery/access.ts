import type { UserRole } from "@/lib/auth-users/roles";

export type GalleryAccessResult =
  | { allowed: true; username: string }
  | { allowed: false; reason: "unauthenticated" | "forbidden" };

export async function checkGalleryAccess(deps: {
  userId?: string | null;
  getRole: (username: string) => Promise<UserRole | null>;
}): Promise<GalleryAccessResult> {
  const username = deps.userId?.trim();
  if (!username) {
    return { allowed: false, reason: "unauthenticated" };
  }

  try {
    const role = await deps.getRole(username);
    if (role === "super_admin") {
      return { allowed: true, username };
    }
    return { allowed: false, reason: "forbidden" };
  } catch {
    // Fail closed if role lookup fails or storage is unavailable.
    return { allowed: false, reason: "forbidden" };
  }
}

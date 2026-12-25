export const creationAvatars = [
  "male-01",
  "male-02",
  "male-03",
  "female-01",
  "female-02",
  "female-03",
  "female-04",
  "female-05",
  "female-06",
  "female-07",
] as const;

export type CreationAvatar = (typeof creationAvatars)[number];

export function creationAvatarFromSeed(seed: string): CreationAvatar {
  let hash = 0;
  for (const char of seed)
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return creationAvatars[hash % creationAvatars.length]!;
}

export function creationAvatarSrc(avatar: CreationAvatar) {
  return `/creation/avatars/${avatar}.webp`;
}

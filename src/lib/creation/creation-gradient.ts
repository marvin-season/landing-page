export const creationGradients = [
  "violet",
  "sky",
  "emerald",
  "amber",
  "rose",
  "indigo",
] as const;

export type CreationGradient = (typeof creationGradients)[number];

export function creationGradientFromSeed(seed: string): CreationGradient {
  let hash = 0;
  for (const char of seed)
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return creationGradients[hash % creationGradients.length]!;
}

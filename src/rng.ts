/**
 * Seeded randomness. Every function here is pure 32-bit integer math, so a seed gives the same
 * sequence in Node, Workers and browsers. Nothing in this package uses `Math.random`.
 */

/** A uniform random number in [0, 1). */
export type Rng = () => number;

/** mulberry32: a small, fast generator with a 32-bit state. */
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a over a string: a stable unsigned 32-bit hash. */
export function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** A seed from any mix of strings and numbers, for example a date and an attempt number. */
export function hashSeed(...parts: Array<string | number>): number {
  return fnv1a(parts.map(String).join("\u0000"));
}

/** A new seed derived from `seed` and a salt, so related runs do not share a sequence. */
export function deriveSeed(seed: number, salt: number | string): number {
  return hashSeed(seed >>> 0, salt);
}

/** A random integer in [0, max). */
export function randomInt(rng: Rng, max: number): number {
  return Math.floor(rng() * max);
}

/** Shuffles `items` in place (Fisher–Yates) and returns it. */
export function shuffle<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    const swap = items[i] as T;
    items[i] = items[j] as T;
    items[j] = swap;
  }
  return items;
}

/** Picks one item with probability proportional to its weight; null for an empty or zero list. */
export function pickWeighted<T>(
  items: readonly T[],
  weightOf: (item: T) => number,
  rng: Rng,
): T | null {
  let total = 0;
  for (const item of items) total += Math.max(0, weightOf(item));
  if (total <= 0) return null;
  let target = rng() * total;
  for (const item of items) {
    target -= Math.max(0, weightOf(item));
    if (target < 0) return item;
  }
  return items[items.length - 1] ?? null;
}

import { describe, expect, it } from "vitest";

import { deriveSeed, fnv1a, hashSeed, mulberry32, pickWeighted, shuffle } from "./rng.ts";

describe("rng", () => {
  it("gives the same sequence for the same seed, in [0, 1)", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const values = Array.from({ length: 100 }, () => a());
    expect(values).toEqual(Array.from({ length: 100 }, () => b()));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(mulberry32(43)()).not.toBe(values[0]);
  });

  it("hashes stably and separates its parts", () => {
    expect(fnv1a("")).toBe(0x811c9dc5);
    expect(fnv1a("a")).toBe(0xe40c292c);
    expect(hashSeed("2026-11-05", 1)).toBe(hashSeed("2026-11-05", 1));
    expect(hashSeed("ab", "c")).not.toBe(hashSeed("a", "bc"));
    expect(deriveSeed(7, 1)).not.toBe(deriveSeed(7, 2));
  });

  it("shuffles deterministically and keeps every item", () => {
    const one = shuffle([1, 2, 3, 4, 5, 6, 7, 8], mulberry32(1));
    const two = shuffle([1, 2, 3, 4, 5, 6, 7, 8], mulberry32(1));
    expect(one).toEqual(two);
    expect([...one].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("never picks a zero-weight item", () => {
    const rng = mulberry32(3);
    for (let i = 0; i < 200; i++) {
      expect(pickWeighted(["a", "b", "c"], (x) => (x === "b" ? 0 : 1), rng)).not.toBe("b");
    }
    expect(pickWeighted([], () => 1, rng)).toBeNull();
    expect(pickWeighted(["a"], () => 0, rng)).toBeNull();
  });
});

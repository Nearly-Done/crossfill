import { describe, expect, it } from "vitest";

import { countAnd, countBits, nextSetBit, popcount32 } from "./bits.ts";

describe("bits", () => {
  it("counts bits", () => {
    expect(popcount32(0)).toBe(0);
    expect(popcount32(0xffffffff)).toBe(32);
    expect(popcount32(0x80000001)).toBe(2);
    expect(countBits(Uint32Array.of(0b1011, 0xffffffff))).toBe(35);
    expect(countAnd(Uint32Array.of(0b1111), Uint32Array.of(0b0110))).toBe(2);
    expect(
      countAnd(Uint32Array.of(0xffffffff), Uint32Array.of(0xffffffff), 5),
    ).toBeGreaterThanOrEqual(5);
  });

  it("finds the next set bit inside a range", () => {
    const mask = new Uint32Array(3);
    for (const bit of [3, 31, 32, 70])
      mask[bit >>> 5] = ((mask[bit >>> 5] as number) | (1 << (bit & 31))) >>> 0;
    expect(nextSetBit(mask, 0, 96)).toBe(3);
    expect(nextSetBit(mask, 4, 96)).toBe(31);
    expect(nextSetBit(mask, 32, 96)).toBe(32);
    expect(nextSetBit(mask, 33, 96)).toBe(70);
    expect(nextSetBit(mask, 33, 70)).toBe(-1);
    expect(nextSetBit(mask, 71, 96)).toBe(-1);
  });
});

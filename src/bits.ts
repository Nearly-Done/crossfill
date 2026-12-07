/** Bitset helpers over `Uint32Array`s. Bit `i` lives in word `i >>> 5` at position `i & 31`. */

export function popcount32(value: number): number {
  let v = value - ((value >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24) & 0xff;
}

export function countBits(mask: Uint32Array): number {
  let count = 0;
  for (let i = 0; i < mask.length; i++) {
    const word = mask[i] as number;
    if (word !== 0) count += popcount32(word);
  }
  return count;
}

/** Bits set in both `a` and `b`, counting no further than `cap`. */
export function countAnd(a: Uint32Array, b: Uint32Array, cap = Infinity): number {
  let count = 0;
  for (let i = 0; i < a.length; i++) {
    const word = (a[i] as number) & (b[i] as number);
    if (word !== 0) {
      count += popcount32(word);
      if (count >= cap) return count;
    }
  }
  return count;
}

export function and(a: Uint32Array, b: Uint32Array): Uint32Array {
  const out = new Uint32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = (a[i] as number) & (b[i] as number);
  return out;
}

/** The first set bit at or after `from` and before `to`, or -1. */
export function nextSetBit(mask: Uint32Array, from: number, to: number): number {
  if (from >= to) return -1;
  let wordIndex = from >>> 5;
  let word = ((mask[wordIndex] ?? 0) >>> (from & 31)) << (from & 31);
  // `>>> n << n` with n = 0 is a no-op; with n > 0 it clears the bits below `from`.
  word >>>= 0;
  for (;;) {
    if (word !== 0) {
      const bit = (wordIndex << 5) + (31 - Math.clz32(word & -word));
      return bit < to ? bit : -1;
    }
    wordIndex++;
    if (wordIndex << 5 >= to || wordIndex >= mask.length) return -1;
    word = mask[wordIndex] as number;
  }
}

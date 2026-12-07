import { and, countBits } from "./bits.ts";
import { fnv1a } from "./rng.ts";
import type { WordEntry } from "./types.ts";

const LETTERS = 26;
const A = 65;

/** Words in one bucket that share a score tier (`floor(score / TIER_WIDTH)`). */
const TIER_WIDTH = 5;

/** Every indexed word of one length. Word ids run in score order: id 0 has the highest score. */
export interface LengthBucket {
  length: number;
  words: string[];
  scores: Float64Array;
  /** Letters as 0–25, `length` per word. */
  codes: Uint8Array;
  /** `Uint32` words per bitset. */
  blocks: number;
  /** Every word in the bucket. */
  all: Uint32Array;
  /** `byPos[pos * 26 + letter]`: words with `letter` at `pos`. */
  byPos: Uint32Array[];
  /** Start ids of each score tier, highest tier first, then the bucket size. */
  tiers: number[];
}

/** Options for `buildWordIndex`. */
export interface WordIndexOptions {
  /** Shortest word kept. Default 3. */
  minLength?: number;
  /** Longest word kept. Default 15. */
  maxLength?: number;
  /** Words scoring below this are left out. */
  minScore?: number;
}

/** Words grouped by length with letter-at-position bitsets, for fast pattern queries. */
export class WordIndex {
  readonly minLength: number;
  readonly maxLength: number;
  readonly size: number;
  private readonly buckets: Map<number, LengthBucket>;
  private readonly scoreOf: Map<string, number>;

  constructor(
    buckets: Map<number, LengthBucket>,
    scoreOf: Map<string, number>,
    min: number,
    max: number,
  ) {
    this.buckets = buckets;
    this.scoreOf = scoreOf;
    this.minLength = min;
    this.maxLength = max;
    this.size = scoreOf.size;
  }

  /** Every indexed word of one length, or undefined when there are none. */
  bucket(length: number): LengthBucket | undefined {
    return this.buckets.get(length);
  }

  /** True when `word` is in the index. */
  has(word: string): boolean {
    return this.scoreOf.has(word);
  }

  /** The score of `word`, or undefined when it is not in the index. */
  score(word: string): number | undefined {
    return this.scoreOf.get(word);
  }

  /** How many words of each length the index holds. */
  countsByLength(): Map<number, number> {
    const counts = new Map<number, number>();
    for (const [length, bucket] of this.buckets) counts.set(length, bucket.words.length);
    return counts;
  }

  /** Words matching `pattern`, where `.` or `?` is any letter, as a bitset over the bucket. */
  maskForPattern(pattern: string): Uint32Array | null {
    const bucket = this.buckets.get(pattern.length);
    if (!bucket) return null;
    let mask = bucket.all;
    for (let pos = 0; pos < pattern.length; pos++) {
      const code = pattern.charCodeAt(pos) - A;
      if (code < 0 || code >= LETTERS) continue;
      mask = and(mask, bucket.byPos[pos * LETTERS + code] as Uint32Array);
    }
    return mask;
  }

  countForPattern(pattern: string): number {
    const mask = this.maskForPattern(pattern);
    return mask ? countBits(mask) : 0;
  }

  /** Words matching `pattern`, best score first. */
  wordsForPattern(pattern: string, limit = Infinity): string[] {
    const bucket = this.buckets.get(pattern.length);
    const mask = this.maskForPattern(pattern);
    if (!bucket || !mask) return [];
    const out: string[] = [];
    for (let id = 0; id < bucket.words.length && out.length < limit; id++) {
      if (((mask[id >>> 5] as number) >>> (id & 31)) & 1) out.push(bucket.words[id] as string);
    }
    return out;
  }
}

/**
 * Builds an index. Words are upper-cased and kept only if they are A–Z within the length range;
 * a word listed twice keeps its highest score. Within a score tier, words are ordered by a hash
 * rather than alphabetically, so a filler that takes "the first good word" does not favour A.
 */
export function buildWordIndex(
  words: Iterable<WordEntry>,
  options: WordIndexOptions = {},
): WordIndex {
  const minLength = options.minLength ?? 3;
  const maxLength = options.maxLength ?? 15;
  const minScore = options.minScore ?? -Infinity;

  const scoreOf = new Map<string, number>();
  for (const entry of words) {
    const word = entry.word.trim().toUpperCase();
    if (word.length < minLength || word.length > maxLength || !/^[A-Z]+$/.test(word)) continue;
    if (!(entry.score >= minScore)) continue;
    const previous = scoreOf.get(word);
    if (previous === undefined || entry.score > previous) scoreOf.set(word, entry.score);
  }

  const byLength = new Map<number, Array<{ word: string; score: number; hash: number }>>();
  for (const [word, score] of scoreOf) {
    let list = byLength.get(word.length);
    if (!list) byLength.set(word.length, (list = []));
    list.push({ word, score, hash: fnv1a(word) });
  }

  const buckets = new Map<number, LengthBucket>();
  for (const [length, list] of byLength) {
    list.sort((a, b) => {
      const tierDiff = tierOf(b.score) - tierOf(a.score);
      if (tierDiff !== 0) return tierDiff;
      if (a.hash !== b.hash) return a.hash - b.hash;
      return a.word < b.word ? -1 : a.word > b.word ? 1 : 0;
    });
    buckets.set(length, makeBucket(length, list));
  }

  return new WordIndex(buckets, scoreOf, minLength, maxLength);
}

function tierOf(score: number): number {
  return Math.floor(score / TIER_WIDTH);
}

function makeBucket(length: number, list: Array<{ word: string; score: number }>): LengthBucket {
  const n = list.length;
  const blocks = Math.ceil(n / 32);
  const words = list.map((item) => item.word);
  const scores = Float64Array.from(list, (item) => item.score);
  const codes = new Uint8Array(n * length);
  const byPos = Array.from({ length: length * LETTERS }, () => new Uint32Array(blocks));
  const all = new Uint32Array(blocks);
  const tiers: number[] = [];

  for (let id = 0; id < n; id++) {
    const word = words[id] as string;
    const block = id >>> 5;
    const bit = 1 << (id & 31);
    all[block] = ((all[block] as number) | bit) >>> 0;
    for (let pos = 0; pos < length; pos++) {
      const code = word.charCodeAt(pos) - A;
      codes[id * length + pos] = code;
      const set = byPos[pos * LETTERS + code] as Uint32Array;
      set[block] = ((set[block] as number) | bit) >>> 0;
    }
    if (id === 0 || tierOf(scores[id] as number) !== tierOf(scores[id - 1] as number)) {
      tiers.push(id);
    }
  }
  tiers.push(n);

  return { length, words, scores, codes, blocks, all, byPos, tiers };
}

/**
 * Parses a scored word list: one `WORD;SCORE` per line (the format of most crossword
 * constructor lists). A line without a score gets `defaultScore`; blank and malformed lines
 * are skipped.
 */
export function parseWordList(text: string, defaultScore = 50): WordEntry[] {
  const entries: WordEntry[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const separator = line.lastIndexOf(";");
    const word = (separator === -1 ? line : line.slice(0, separator)).trim().toUpperCase();
    const score = separator === -1 ? defaultScore : Number(line.slice(separator + 1));
    if (!/^[A-Z]+$/.test(word) || !Number.isFinite(score)) continue;
    entries.push({ word, score });
  }
  return entries;
}

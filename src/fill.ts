import { and, countBits, nextSetBit } from "./bits.ts";
import { computeMetrics } from "./metrics.ts";
import { numberEntries } from "./numbering.ts";
import { deriveSeed, mulberry32, randomInt, type Rng } from "./rng.ts";
import { extractSlots } from "./template.ts";
import type {
  Abortable,
  FillBudget,
  FillProgress,
  FillResult,
  FillStatus,
  Slot,
  Template,
  WordEntry,
} from "./types.ts";
import { buildWordIndex, type LengthBucket, type WordIndex } from "./word-index.ts";

const LETTERS = 26;

/** The defaults `fill` uses for every option you leave out. */
export const FILL_DEFAULTS = {
  maxWorkUnits: 10_000,
  restarts: 30,
  candidateWindow: 32,
  maxCandidatesPerSlot: 6,
  jitter: 8,
  opennessWeight: 4,
};

/** Options for `fill`. Give either `words` or `index`; everything else is optional but `seed`. */
export interface FillOptions {
  /** Words to fill from. Give `index` instead to reuse one index across many fills. */
  words?: Iterable<WordEntry>;
  /** A prebuilt index (see `buildWordIndex`); faster than `words` when filling many grids. */
  index?: WordIndex;
  /** Any 32-bit integer. The same seed and inputs always give the same grid. */
  seed: number;
  /** Work units per attempt and extra attempts. Defaults: `FILL_DEFAULTS`. */
  budget?: Partial<FillBudget>;
  /** Stops the fill early with status `"aborted"` when `signal.aborted` becomes true. */
  signal?: Abortable;
  /** Words scoring below this are never placed. */
  minScore?: number;
  /** Words never to place, for example recent answers. */
  exclude?: Iterable<string>;
  /** Candidates ranked together before any is tried. */
  candidateWindow?: number;
  /** Candidates tried in one slot before backtracking further. */
  maxCandidatesPerSlot?: number;
  /** Random score points added to each candidate, so equal words are picked fairly. */
  jitter?: number;
  /** Weight of the "keep crossing slots open" term in candidate ranking. */
  opennessWeight?: number;
  /** Called as the search runs, for progress bars and logging. */
  onProgress?: (progress: FillProgress) => void;
}

class Stop extends Error {
  constructor(readonly status: "budget" | "aborted") {
    super(status);
  }
}

interface Crossing {
  slot: number;
  pos: number;
}

/**
 * Fills every slot of `template` with a distinct word. Deterministic: the same template, words,
 * seed and options always give the same result. The work is bounded by `budget`, never a clock.
 */
export function fill(template: Template, options: FillOptions): FillResult {
  const index = options.index ?? buildWordIndex(options.words ?? [], { maxLength: template.size });
  const budget = { ...pick(FILL_DEFAULTS, ["maxWorkUnits", "restarts"]), ...options.budget };
  const window = options.candidateWindow ?? FILL_DEFAULTS.candidateWindow;
  const maxPerSlot = options.maxCandidatesPerSlot ?? FILL_DEFAULTS.maxCandidatesPerSlot;
  const jitter = options.jitter ?? FILL_DEFAULTS.jitter;
  const openness = options.opennessWeight ?? FILL_DEFAULTS.opennessWeight;
  const minScore = options.minScore ?? -Infinity;
  const exclude = new Set([...(options.exclude ?? [])].map((word) => word.toUpperCase()));

  const { size, blocks } = template;
  const slots = extractSlots(template);
  const n = slots.length;
  const buckets = slots.map((slot) => index.bucket(slot.length));
  const crossings = findCrossings(slots, size * size);
  const degree = crossings.map((list) => list.filter(Boolean).length);

  let totalUnits = 0;
  const result = (status: FillStatus, attempts: number, letters?: Int8Array): FillResult => {
    const text = renderLetters(blocks, letters);
    if (status !== "filled" || !letters) {
      return {
        status,
        letters: text,
        entries: [],
        metrics: null,
        workUnits: totalUnits,
        attempts,
        seed: options.seed,
      };
    }
    const entries = numberEntries(template, slots, text);
    const words = slots.map((slot) => slot.cells.map((cell) => text[cell]).join(""));
    return {
      status,
      letters: text,
      entries,
      metrics: computeMetrics(template, slots, words, (word) => index.score(word) ?? 0),
      workUnits: totalUnits,
      attempts,
      seed: options.seed,
    };
  };

  if (n === 0 || buckets.some((bucket) => !bucket)) return result("exhausted", 0);

  for (let attempt = 0; attempt <= budget.restarts; attempt++) {
    if (options.signal?.aborted) return result("aborted", attempt);
    const rng = mulberry32(deriveSeed(options.seed, attempt));
    const letters = new Int8Array(size * size).fill(-1);
    const masks = buckets.map((bucket) => (bucket as LengthBucket).all);
    const counts = buckets.map((bucket) => (bucket as LengthBucket).words.length);
    const assigned = new Int32Array(n).fill(-1);
    const used = new Set<string>();
    let filled = 0;
    let units = 0;

    const tick = () => {
      units++;
      totalUnits++;
      if ((units & 255) === 0) {
        if (options.signal?.aborted) throw new Stop("aborted");
        options.onProgress?.({ workUnits: totalUnits, filled, total: n, attempt });
      }
      if (units >= budget.maxWorkUnits) throw new Stop("budget");
    };

    const chooseSlot = (): number => {
      let best = -1;
      for (let s = 0; s < n; s++) {
        if (assigned[s] !== -1) continue;
        if (best === -1) {
          best = s;
          continue;
        }
        const diff = (counts[s] as number) - (counts[best] as number);
        if (diff < 0) best = s;
        else if (diff === 0) {
          const degreeDiff = (degree[s] as number) - (degree[best] as number);
          if (
            degreeDiff > 0 ||
            (degreeDiff === 0 && (slots[s] as Slot).length > (slots[best] as Slot).length)
          ) {
            best = s;
          }
        }
      }
      return best;
    };

    const place = (s: number, id: number) => {
      const slot = slots[s] as Slot;
      const bucket = buckets[s] as LengthBucket;
      const undo: Array<{ cell?: number; slot?: number; mask?: Uint32Array; count?: number }> = [];
      for (let pos = 0; pos < slot.length; pos++) {
        const cell = slot.cells[pos] as number;
        if (letters[cell] !== -1) continue;
        const code = bucket.codes[id * slot.length + pos] as number;
        letters[cell] = code;
        undo.push({ cell });
        const crossing = crossings[s]?.[pos];
        if (crossing && assigned[crossing.slot] === -1) {
          const other = buckets[crossing.slot] as LengthBucket;
          undo.push({
            slot: crossing.slot,
            mask: masks[crossing.slot] as Uint32Array,
            count: counts[crossing.slot] as number,
          });
          const mask = and(
            masks[crossing.slot] as Uint32Array,
            other.byPos[crossing.pos * LETTERS + code] as Uint32Array,
          );
          masks[crossing.slot] = mask;
          counts[crossing.slot] = countBits(mask);
        }
      }
      assigned[s] = id;
      used.add(bucket.words[id] as string);
      filled++;
      return () => {
        for (let i = undo.length - 1; i >= 0; i--) {
          const step = undo[i] as (typeof undo)[number];
          if (step.cell !== undefined) letters[step.cell] = -1;
          else if (step.slot !== undefined) {
            masks[step.slot] = step.mask as Uint32Array;
            counts[step.slot] = step.count as number;
          }
        }
        assigned[s] = -1;
        used.delete(bucket.words[id] as string);
        filled--;
      };
    };

    const solve = (): boolean => {
      if (filled === n) return true;
      const s = chooseSlot();
      if ((counts[s] as number) === 0) return false;
      const slot = slots[s] as Slot;
      const bucket = buckets[s] as LengthBucket;

      // For each unfilled crossing cell: how many crossing words survive each letter.
      const checks: Array<{ pos: number; table: Int32Array }> = [];
      for (let pos = 0; pos < slot.length; pos++) {
        const crossing = crossings[s]?.[pos];
        if (!crossing || letters[slot.cells[pos] as number] !== -1) continue;
        const other = buckets[crossing.slot] as LengthBucket;
        const mask = masks[crossing.slot] as Uint32Array;
        const table =
          mask === other.all
            ? fullTable(other, crossing.pos)
            : letterTable(mask, other, crossing.pos);
        checks.push({ pos, table });
      }

      const cursor = candidateCursor(masks[s] as Uint32Array, bucket, rng);
      let tried = 0;
      for (;;) {
        const ranked: Array<{ id: number; rank: number }> = [];
        while (ranked.length < window) {
          const id = cursor();
          if (id === -1) break;
          tick();
          const word = bucket.words[id] as string;
          const score = bucket.scores[id] as number;
          if (score < minScore || used.has(word) || exclude.has(word)) continue;
          let minCount = Infinity;
          for (const check of checks) {
            const count = check.table[
              bucket.codes[id * slot.length + check.pos] as number
            ] as number;
            if (count < minCount) minCount = count;
            if (count === 0) break;
          }
          if (minCount === 0) continue;
          const open = minCount === Infinity ? 0 : openness * Math.log1p(minCount);
          ranked.push({ id, rank: score + open + rng() * jitter });
        }
        if (ranked.length === 0) return false;
        ranked.sort((a, b) => b.rank - a.rank);
        for (const { id } of ranked) {
          const undo = place(s, id);
          if (solve()) return true;
          undo();
          if (++tried >= maxPerSlot) return false;
        }
      }
    };

    try {
      if (solve()) return result("filled", attempt + 1, letters);
      return result("exhausted", attempt + 1);
    } catch (error) {
      if (!(error instanceof Stop)) throw error;
      if (error.status === "aborted") return result("aborted", attempt + 1);
    }
  }
  return result("budget", budget.restarts + 1);
}

/** Letter counts at `pos` over the words still in `mask`, walking only the set bits. */
function letterTable(mask: Uint32Array, bucket: LengthBucket, pos: number): Int32Array {
  const table = new Int32Array(LETTERS);
  const { codes, length } = bucket;
  for (let block = 0; block < mask.length; block++) {
    let word = mask[block] as number;
    while (word !== 0) {
      const low = word & -word;
      const id = (block << 5) + (31 - Math.clz32(low));
      const code = codes[id * length + pos] as number;
      table[code] = (table[code] as number) + 1;
      word = (word ^ low) >>> 0;
    }
  }
  return table;
}

/** Letter counts at `pos` over a whole bucket, computed once per bucket and position. */
const fullTables = new WeakMap<LengthBucket, Map<number, Int32Array>>();
function fullTable(bucket: LengthBucket, pos: number): Int32Array {
  let byPos = fullTables.get(bucket);
  if (!byPos) fullTables.set(bucket, (byPos = new Map()));
  let table = byPos.get(pos);
  if (!table) byPos.set(pos, (table = letterTable(bucket.all, bucket, pos)));
  return table;
}

/** For each slot, the crossing slot and its position at each of the slot's cells. */
function findCrossings(slots: readonly Slot[], cellCount: number): Array<Array<Crossing | null>> {
  const byCell: Array<Array<{ slot: number; pos: number }>> = Array.from(
    { length: cellCount },
    () => [],
  );
  for (const slot of slots) {
    slot.cells.forEach((cell, pos) => byCell[cell]?.push({ slot: slot.index, pos }));
  }
  return slots.map((slot) =>
    slot.cells.map((cell) => byCell[cell]?.find((entry) => entry.slot !== slot.index) ?? null),
  );
}

/**
 * Yields the ids set in `mask`, best score tier first. Within a tier it starts at a random id
 * and wraps, so words of equal score take turns across seeds.
 */
function candidateCursor(mask: Uint32Array, bucket: LengthBucket, rng: Rng): () => number {
  let tier = 0;
  let start = 0;
  let end = 0;
  let offset = 0;
  let position = 0;
  // 0: scanning [offset, end); 1: scanning [start, offset); 2: move to the next tier.
  let phase = 2;
  return () => {
    for (;;) {
      if (phase === 2) {
        if (tier >= bucket.tiers.length - 1) return -1;
        start = bucket.tiers[tier] as number;
        end = bucket.tiers[tier + 1] as number;
        tier++;
        if (end <= start) continue;
        offset = start + randomInt(rng, end - start);
        position = offset;
        phase = 0;
      }
      const id = nextSetBit(mask, position, phase === 0 ? end : offset);
      if (id !== -1) {
        position = id + 1;
        return id;
      }
      if (phase === 0) {
        phase = 1;
        position = start;
      } else {
        phase = 2;
      }
    }
  };
}

function renderLetters(blocks: Uint8Array, letters?: Int8Array): string {
  let out = "";
  for (let cell = 0; cell < blocks.length; cell++) {
    if (blocks[cell]) out += "#";
    else {
      const code = letters?.[cell] ?? -1;
      out += code >= 0 ? String.fromCharCode(65 + code) : " ";
    }
  }
  return out;
}

function pick<T extends object, K extends keyof T>(source: T, keys: K[]): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const key of keys) out[key] = source[key];
  return out;
}

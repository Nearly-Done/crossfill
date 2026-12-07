/** Grid style. American grids are fully checked; British grids use a lattice, about half checked. */
export type Style = "american" | "british";

/** The direction an answer reads. */
export type Direction = "across" | "down";

/** A black-square pattern. `blocks[row * size + col]` is 1 for a black square, 0 for a white one. */
export interface Template {
  /** Content-addressed: the same pattern always has the same id (see `templateId`). */
  id: string;
  style: Style;
  size: number;
  blocks: Uint8Array;
}

/** A run of white cells that takes one answer. */
export interface Slot {
  index: number;
  row: number;
  col: number;
  direction: Direction;
  length: number;
  /** Cell indexes (`row * size + col`) in reading order. */
  cells: number[];
}

/** A word and its score. Higher scores are preferred; scores are compared, never interpreted. */
export interface WordEntry {
  word: string;
  score: number;
}

/** Anything with an `aborted` flag, such as an `AbortSignal`. */
export interface Abortable {
  readonly aborted: boolean;
}

/** How much work `fill` may do. Work is counted in units, never in time. */
export interface FillBudget {
  /** Work units per attempt. One unit is one candidate word tried in one slot. */
  maxWorkUnits: number;
  /** Extra attempts with derived seeds after an attempt runs out of work units. */
  restarts: number;
}

/** Passed to `FillOptions.onProgress` as the search runs. */
export interface FillProgress {
  workUnits: number;
  filled: number;
  total: number;
  attempt: number;
}

/**
 * How a fill ended: `filled`; `budget` (every attempt ran out of work units: try another template);
 * `exhausted` (the search finished without a fill, or a slot length has no words); `aborted`.
 */
export type FillStatus = "filled" | "exhausted" | "budget" | "aborted";

/** One numbered answer in a filled grid. */
export interface Entry {
  number: number;
  row: number;
  col: number;
  direction: Direction;
  word: string;
  length: number;
}

/** Shape and quality measures of a filled grid. */
export interface Metrics {
  size: number;
  whiteCells: number;
  /** White cells over all cells, 0–1. */
  density: number;
  /** White cells that belong to two answers, over white cells, 0–1. */
  checkedShare: number;
  answerCount: number;
  meanLength: number;
  minScore: number;
  meanScore: number;
  lengthHistogram: Record<number, number>;
}

/** What `fill` returns. */
export interface FillResult {
  status: FillStatus;
  /** `size * size` characters in reading order: a letter, `#` for black, or a space if unfilled. */
  letters: string;
  /** Numbered answers; empty unless `status` is `"filled"`. */
  entries: Entry[];
  metrics: Metrics | null;
  /** Work units spent over every attempt. */
  workUnits: number;
  attempts: number;
  seed: number;
}

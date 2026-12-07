import { fnv1a } from "./rng.ts";
import type { Slot, Style, Template } from "./types.ts";
import type { WordIndex } from "./word-index.ts";

/** Shortest run of white cells that counts as an answer. Shorter runs must be length 1. */
export const MIN_SLOT_LENGTH = 3;

/** `#` for black and `.` for white, row by row with no separators. */
export function blocksToString(blocks: Uint8Array): string {
  let out = "";
  for (let i = 0; i < blocks.length; i++) out += blocks[i] ? "#" : ".";
  return out;
}

/** Parses `#`/`.` text (whitespace ignored) into blocks. */
export function parseBlocks(text: string): Uint8Array {
  const cells = text.replace(/\s+/g, "");
  if (!/^[#.]*$/.test(cells)) throw new Error("blocks may contain only '#' and '.'");
  return Uint8Array.from(cells, (char) => (char === "#" ? 1 : 0));
}

/** A stable id from the pattern itself, so regenerating a known pattern gives the same id. */
export function templateId(style: Style, size: number, blocks: Uint8Array): string {
  const hash = fnv1a(blocksToString(blocks)).toString(16).padStart(8, "0");
  return `${style}-${size}-${hash}`;
}

/**
 * A template from a hand-made pattern: a `Uint8Array` of 1 (black) and 0 (white), or `#`/`.` text
 * (whitespace ignored). Throws when the cell count is not `size * size`. Does not validate: call
 * `validateTemplate` for that.
 */
export function templateFromBlocks(
  style: Style,
  size: number,
  blocks: Uint8Array | string,
): Template {
  const cells = typeof blocks === "string" ? parseBlocks(blocks) : Uint8Array.from(blocks);
  if (cells.length !== size * size) {
    throw new Error(`a ${size}x${size} template needs ${size * size} cells, got ${cells.length}`);
  }
  return { id: templateId(style, size, cells), style, size, blocks: cells };
}

/** Every run of `MIN_SLOT_LENGTH` or more white cells: across slots first, then down. */
export function extractSlots(template: Template): Slot[] {
  const { size, blocks } = template;
  const slots: Slot[] = [];
  for (const direction of ["across", "down"] as const) {
    for (let line = 0; line < size; line++) {
      let start = 0;
      while (start < size) {
        const cellAt = (offset: number) =>
          direction === "across" ? line * size + offset : offset * size + line;
        if (blocks[cellAt(start)]) {
          start++;
          continue;
        }
        let end = start;
        while (end < size && !blocks[cellAt(end)]) end++;
        const length = end - start;
        if (length >= MIN_SLOT_LENGTH) {
          const cells: number[] = [];
          for (let offset = start; offset < end; offset++) cells.push(cellAt(offset));
          slots.push({
            index: slots.length,
            row: direction === "across" ? line : start,
            col: direction === "across" ? start : line,
            direction,
            length,
            cells,
          });
        }
        start = end;
      }
    }
  }
  return slots;
}

/** Run lengths through every cell, across and down (0 for black cells). */
export function runLengths(
  size: number,
  blocks: Uint8Array,
): { across: Uint8Array; down: Uint8Array } {
  const across = new Uint8Array(size * size);
  const down = new Uint8Array(size * size);
  for (let line = 0; line < size; line++) {
    for (const [runs, cellAt] of [
      [across, (offset: number) => line * size + offset],
      [down, (offset: number) => offset * size + line],
    ] as const) {
      let start = 0;
      while (start < size) {
        if (blocks[cellAt(start)]) {
          start++;
          continue;
        }
        let end = start;
        while (end < size && !blocks[cellAt(end)]) end++;
        for (let offset = start; offset < end; offset++) runs[cellAt(offset)] = end - start;
        start = end;
      }
    }
  }
  return { across, down };
}

/** True when every white cell can reach every other through white neighbours. */
export function isConnected(size: number, blocks: Uint8Array): boolean {
  let first = -1;
  let whites = 0;
  for (let i = 0; i < blocks.length; i++) {
    if (!blocks[i]) {
      whites++;
      if (first === -1) first = i;
    }
  }
  if (whites === 0) return false;
  const seen = new Uint8Array(blocks.length);
  const stack = [first];
  seen[first] = 1;
  let reached = 0;
  while (stack.length > 0) {
    const cell = stack.pop() as number;
    reached++;
    const row = Math.floor(cell / size);
    const col = cell % size;
    const neighbours = [
      row > 0 ? cell - size : -1,
      row < size - 1 ? cell + size : -1,
      col > 0 ? cell - 1 : -1,
      col < size - 1 ? cell + 1 : -1,
    ];
    for (const next of neighbours) {
      if (next >= 0 && !blocks[next] && !seen[next]) {
        seen[next] = 1;
        stack.push(next);
      }
    }
  }
  return reached === whites;
}

/** True when the pattern looks the same after a 180° rotation. */
export function isSymmetric(size: number, blocks: Uint8Array): boolean {
  const last = size * size - 1;
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i] !== blocks[last - i]) return false;
  }
  return true;
}

/** Options for `validateTemplate`. */
export interface ValidateOptions {
  /** Longest allowed slot; defaults to the grid size. */
  maxSlot?: number;
}

/** The result of `validateTemplate`: `ok`, or the first rule the template breaks. */
export type Validation = { ok: true } | { ok: false; reason: string };

/**
 * Checks the rules every template must meet: square, 180° rotational symmetry, connected, no
 * run of exactly two white cells, every white cell in at least one slot, and at least four
 * slots. American templates are also fully checked: every white cell is in two slots.
 */
export function validateTemplate(template: Template, options: ValidateOptions = {}): Validation {
  const { size, blocks, style } = template;
  const maxSlot = options.maxSlot ?? size;
  if (blocks.length !== size * size) return { ok: false, reason: "not square" };
  if (!isSymmetric(size, blocks)) return { ok: false, reason: "not symmetric" };

  const runs = runLengths(size, blocks);
  for (let cell = 0; cell < blocks.length; cell++) {
    if (blocks[cell]) continue;
    const across = runs.across[cell] as number;
    const down = runs.down[cell] as number;
    if (across === 2 || down === 2) return { ok: false, reason: "two-letter run" };
    if (across < MIN_SLOT_LENGTH && down < MIN_SLOT_LENGTH) {
      return { ok: false, reason: "cell in no slot" };
    }
    if (style === "american" && (across < MIN_SLOT_LENGTH || down < MIN_SLOT_LENGTH)) {
      return { ok: false, reason: "unchecked cell" };
    }
    if (across > maxSlot || down > maxSlot) return { ok: false, reason: "slot too long" };
  }
  if (!isConnected(size, blocks)) return { ok: false, reason: "not connected" };
  if (extractSlots(template).length < 4) return { ok: false, reason: "too few slots" };
  return { ok: true };
}

/** Options for `screenTemplate`. */
export interface ScreenOptions {
  /** Fewest words the index must hold for each slot length in the template. */
  minPerLength?: number;
  /** Most slots of one length per available word of that length. */
  maxSlotsPerWord?: number;
}

/** The result of `screenTemplate`: `ok`, and every slot length the index is short of. */
export interface Screening {
  ok: boolean;
  shortfalls: Array<{ length: number; slots: number; available: number }>;
}

/** Checks a word index has enough words of every slot length to have a fair chance at a fill. */
export function screenTemplate(
  template: Template,
  index: WordIndex,
  options: ScreenOptions = {},
): Screening {
  const minPerLength = options.minPerLength ?? 50;
  const maxSlotsPerWord = options.maxSlotsPerWord ?? 0.25;
  const slotsByLength = new Map<number, number>();
  for (const slot of extractSlots(template)) {
    slotsByLength.set(slot.length, (slotsByLength.get(slot.length) ?? 0) + 1);
  }
  const counts = index.countsByLength();
  const shortfalls: Screening["shortfalls"] = [];
  for (const [length, slots] of [...slotsByLength].sort((a, b) => a[0] - b[0])) {
    const available = counts.get(length) ?? 0;
    if (available < minPerLength || slots > available * maxSlotsPerWord) {
      shortfalls.push({ length, slots, available });
    }
  }
  return { ok: shortfalls.length === 0, shortfalls };
}

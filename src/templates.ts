import { deriveSeed, mulberry32, randomInt, type Rng } from "./rng.ts";
import {
  isConnected,
  MIN_SLOT_LENGTH,
  runLengths,
  templateFromBlocks,
  validateTemplate,
} from "./template.ts";
import type { Style, Template } from "./types.ts";

/** Options for `generateTemplate`. */
export interface TemplateOptions {
  /** Grid width and height. British templates need an odd size. */
  size: number;
  /** Share of cells to make black, 0–1. Defaults: 0.17 American, 0.32 British. */
  blackShare?: number;
  /** Longest slot. Defaults: the grid size for American, size − 2 for British. */
  maxSlot?: number;
  /** Rejected moves in a row before a pattern is given up. */
  maxRejections?: number;
  /** Fresh patterns tried before `generateTemplate` returns null. */
  maxPatterns?: number;
}

/** A random symmetric template of the given style, or null if none passed validation. */
export function generateTemplate(
  style: Style,
  options: TemplateOptions,
  seed: number,
): Template | null {
  const maxPatterns = options.maxPatterns ?? 40;
  for (let attempt = 0; attempt < maxPatterns; attempt++) {
    const rng = mulberry32(deriveSeed(seed, `template-${attempt}`));
    const template =
      style === "american"
        ? generateAmericanTemplate(options, rng)
        : generateBritishTemplate(options, rng);
    if (template) return template;
  }
  return null;
}

/**
 * A fully checked American template: starts all white and adds black squares in symmetric pairs,
 * keeping every white run at least three long and the white cells connected.
 */
export function generateAmericanTemplate(options: TemplateOptions, rng: Rng): Template | null {
  const { size } = options;
  if (size < 5) return null;
  const blocks = new Uint8Array(size * size);
  const maxSlot = options.maxSlot ?? (size >= 13 ? size - 2 : size);
  const built = addBlocks(blocks, size, {
    target: Math.round(size * size * (options.blackShare ?? 0.17)),
    maxSlot,
    allowSingles: false,
    maxRejections: options.maxRejections ?? 400,
    rng,
    // Three-letter answers lean on crosswordese; accept a move that adds one only sometimes.
    threeLetterOdds: 0.35,
  });
  if (!built) return null;
  const template = templateFromBlocks("american", size, blocks);
  if (!validateTemplate(template, { maxSlot }).ok) return null;
  const stats = slotStats(size, blocks);
  if (stats.meanLength < 4.2 || stats.meanLength > 6) return null;
  if (stats.threeShare > 0.35) return null;
  return template;
}

/**
 * A British lattice template: black squares at every (odd row, odd column), so letters on even
 * rows and columns are checked and the rest are not, then symmetric cuts to break long slots.
 * Odd sizes only.
 */
export function generateBritishTemplate(options: TemplateOptions, rng: Rng): Template | null {
  const { size } = options;
  if (size < 5 || size % 2 === 0) return null;
  const blocks = new Uint8Array(size * size);
  for (let row = 1; row < size; row += 2) {
    for (let col = 1; col < size; col += 2) blocks[row * size + col] = 1;
  }
  const maxSlot = options.maxSlot ?? Math.max(MIN_SLOT_LENGTH, size - 2);
  const built = addBlocks(blocks, size, {
    target: Math.round(size * size * (options.blackShare ?? 0.32)),
    maxSlot,
    allowSingles: true,
    maxRejections: options.maxRejections ?? 400,
    rng,
    // Cut only unchecked cells (row + col odd), so every cut raises the checked share.
    canCut: (cell) => (Math.floor(cell / size) + (cell % size)) % 2 === 1,
  });
  if (!built) return null;
  const template = templateFromBlocks("british", size, blocks);
  if (!validateTemplate(template, { maxSlot }).ok) return null;
  const stats = slotStats(size, blocks);
  if (stats.checkedShare < 0.35 || stats.checkedShare > 0.7) return null;
  return template;
}

interface AddOptions {
  target: number;
  maxSlot: number;
  allowSingles: boolean;
  maxRejections: number;
  rng: Rng;
  /** Cells that may be made black; every white cell when omitted. */
  canCut?: (cell: number) => boolean;
  /** Chance of keeping a move that adds three-letter slots; 1 when omitted. */
  threeLetterOdds?: number;
}

/**
 * Adds symmetric pairs of black squares until `target` blacks and no slot longer than `maxSlot`,
 * rejecting any move that breaks the pattern rules. False if long slots could not be broken.
 */
function addBlocks(blocks: Uint8Array, size: number, options: AddOptions): boolean {
  const { rng } = options;
  const last = size * size - 1;
  let blacks = blocks.reduce((sum, cell) => sum + cell, 0);
  let rejections = 0;

  const tryCell = (cell: number): boolean => {
    const mirror = last - cell;
    if (blocks[cell] || blocks[mirror]) return false;
    const threesBefore = options.threeLetterOdds === undefined ? 0 : slotStats(size, blocks).threes;
    blocks[cell] = 1;
    blocks[mirror] = 1;
    const keep =
      patternOk(blocks, size, options.allowSingles) &&
      (options.threeLetterOdds === undefined ||
        slotStats(size, blocks).threes <= threesBefore ||
        rng() < options.threeLetterOdds);
    if (keep) {
      blacks += cell === mirror ? 1 : 2;
      return true;
    }
    blocks[cell] = 0;
    blocks[mirror] = 0;
    return false;
  };

  while (rejections < options.maxRejections) {
    const long = longCells(blocks, size, options.maxSlot);
    if (long.length === 0 && blacks >= options.target) return true;
    const canCut = options.canCut ?? (() => true);
    const longCuts = long.filter(canCut);
    const pool = longCuts.length > 0 && rng() < 0.85 ? longCuts : whiteCells(blocks).filter(canCut);
    const cell = pool[randomInt(rng, pool.length)];
    if (cell === undefined) return false;
    if (tryCell(cell)) rejections = 0;
    else rejections++;
  }
  return longCells(blocks, size, options.maxSlot).length === 0 && blacks >= options.target * 0.85;
}

function whiteCells(blocks: Uint8Array): number[] {
  const cells: number[] = [];
  for (let i = 0; i < blocks.length; i++) if (!blocks[i]) cells.push(i);
  return cells;
}

/** White cells in a run longer than `maxSlot`. */
function longCells(blocks: Uint8Array, size: number, maxSlot: number): number[] {
  const runs = runLengths(size, blocks);
  const cells: number[] = [];
  for (let i = 0; i < blocks.length; i++) {
    if (
      !blocks[i] &&
      ((runs.across[i] as number) > maxSlot || (runs.down[i] as number) > maxSlot)
    ) {
      cells.push(i);
    }
  }
  return cells;
}

/** Local rules checked after every move: run lengths, no 2×2 black block, connected. */
function patternOk(blocks: Uint8Array, size: number, allowSingles: boolean): boolean {
  const runs = runLengths(size, blocks);
  for (let cell = 0; cell < blocks.length; cell++) {
    if (blocks[cell]) continue;
    const across = runs.across[cell] as number;
    const down = runs.down[cell] as number;
    if (across === 2 || down === 2) return false;
    if (across < MIN_SLOT_LENGTH && down < MIN_SLOT_LENGTH) return false;
    if (!allowSingles && (across === 1 || down === 1)) return false;
  }
  for (let row = 0; row < size - 1; row++) {
    for (let col = 0; col < size - 1; col++) {
      const cell = row * size + col;
      if (blocks[cell] && blocks[cell + 1] && blocks[cell + size] && blocks[cell + size + 1]) {
        return false;
      }
    }
  }
  return isConnected(size, blocks);
}

/** Slot count, mean slot length, checked share and three-letter slots of a pattern. */
export function slotStats(
  size: number,
  blocks: Uint8Array,
): { slots: number; meanLength: number; checkedShare: number; threes: number; threeShare: number } {
  const runs = runLengths(size, blocks);
  let whites = 0;
  let checked = 0;
  let slotCells = 0;
  let slots = 0;
  let threes = 0;
  for (let cell = 0; cell < blocks.length; cell++) {
    if (blocks[cell]) continue;
    whites++;
    const across = runs.across[cell] as number;
    const down = runs.down[cell] as number;
    if (across >= MIN_SLOT_LENGTH && down >= MIN_SLOT_LENGTH) checked++;
    if (across >= MIN_SLOT_LENGTH) slotCells++;
    if (down >= MIN_SLOT_LENGTH) slotCells++;
    const row = Math.floor(cell / size);
    const col = cell % size;
    if (across >= MIN_SLOT_LENGTH && (col === 0 || blocks[cell - 1])) {
      slots++;
      if (across === MIN_SLOT_LENGTH) threes++;
    }
    if (down >= MIN_SLOT_LENGTH && (row === 0 || blocks[cell - size])) {
      slots++;
      if (down === MIN_SLOT_LENGTH) threes++;
    }
  }
  return {
    slots,
    meanLength: slots ? slotCells / slots : 0,
    checkedShare: whites ? checked / whites : 0,
    threes,
    threeShare: slots ? threes / slots : 0,
  };
}

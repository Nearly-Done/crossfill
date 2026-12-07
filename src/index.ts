/**
 * crossfill: crossword grid templates and a seeded constraint-propagation filler.
 *
 * @packageDocumentation
 */
export { fill, FILL_DEFAULTS, type FillOptions } from "./fill.ts";
export { computeMetrics } from "./metrics.ts";
export { numberEntries } from "./numbering.ts";
export {
  deriveSeed,
  fnv1a,
  hashSeed,
  mulberry32,
  pickWeighted,
  randomInt,
  type Rng,
  shuffle,
} from "./rng.ts";
export {
  blocksToString,
  extractSlots,
  isConnected,
  isSymmetric,
  MIN_SLOT_LENGTH,
  parseBlocks,
  runLengths,
  type Screening,
  type ScreenOptions,
  screenTemplate,
  templateFromBlocks,
  templateId,
  type ValidateOptions,
  validateTemplate,
  type Validation,
} from "./template.ts";
export {
  generateAmericanTemplate,
  generateBritishTemplate,
  generateTemplate,
  slotStats,
  type TemplateOptions,
} from "./templates.ts";
export type * from "./types.ts";
export {
  buildWordIndex,
  type LengthBucket,
  parseWordList,
  WordIndex,
  type WordIndexOptions,
} from "./word-index.ts";

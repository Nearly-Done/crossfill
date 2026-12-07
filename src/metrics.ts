import type { Metrics, Slot, Template } from "./types.ts";

/** Shape and quality measures for a template filled with `words` (one per slot, in slot order). */
export function computeMetrics(
  template: Template,
  slots: readonly Slot[],
  words: readonly string[],
  scoreOf: (word: string) => number,
): Metrics {
  const { size, blocks } = template;
  const slotsPerCell = new Uint8Array(size * size);
  for (const slot of slots) {
    for (const cell of slot.cells) slotsPerCell[cell] = (slotsPerCell[cell] as number) + 1;
  }

  let whiteCells = 0;
  let checked = 0;
  for (let cell = 0; cell < blocks.length; cell++) {
    if (blocks[cell]) continue;
    whiteCells++;
    if ((slotsPerCell[cell] as number) >= 2) checked++;
  }

  const lengthHistogram: Record<number, number> = {};
  let totalLength = 0;
  for (const slot of slots) {
    lengthHistogram[slot.length] = (lengthHistogram[slot.length] ?? 0) + 1;
    totalLength += slot.length;
  }

  const scores = words.map(scoreOf);
  const total = scores.reduce((sum, score) => sum + score, 0);

  return {
    size,
    whiteCells,
    density: whiteCells / (size * size),
    checkedShare: whiteCells ? checked / whiteCells : 0,
    answerCount: slots.length,
    meanLength: slots.length ? totalLength / slots.length : 0,
    minScore: scores.length ? Math.min(...scores) : 0,
    meanScore: scores.length ? total / scores.length : 0,
    lengthHistogram,
  };
}

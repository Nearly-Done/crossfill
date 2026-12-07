import type { Entry, Slot, Template } from "./types.ts";

/**
 * Numbers a filled grid's slots in the usual way: scanning row by row, each cell that starts an
 * across or a down slot takes the next number. Returns across entries then down, by number.
 * `(number, direction)` is unique by construction.
 */
export function numberEntries(
  template: Template,
  slots: readonly Slot[],
  letters: string,
): Entry[] {
  const starts = new Set<number>();
  for (const slot of slots) starts.add(slot.cells[0] as number);
  const numberAt = new Map<number, number>();
  let next = 1;
  for (let cell = 0; cell < template.size * template.size; cell++) {
    if (starts.has(cell)) numberAt.set(cell, next++);
  }
  const entries = slots.map((slot) => ({
    number: numberAt.get(slot.cells[0] as number) as number,
    row: slot.row,
    col: slot.col,
    direction: slot.direction,
    word: slot.cells.map((cell) => letters[cell]).join(""),
    length: slot.length,
  }));
  return entries.sort(
    (a, b) =>
      (a.direction === b.direction ? 0 : a.direction === "across" ? -1 : 1) || a.number - b.number,
  );
}

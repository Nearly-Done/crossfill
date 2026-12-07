import { describe, expect, it } from "vitest";

import { fill } from "./fill.ts";
import { fixtureEntries } from "./fixtures/words.ts";
import { computeMetrics } from "./metrics.ts";
import { extractSlots, templateFromBlocks } from "./template.ts";
import { generateTemplate } from "./templates.ts";
import type { FillResult, Template } from "./types.ts";
import { buildWordIndex } from "./word-index.ts";

const index = buildWordIndex(fixtureEntries());
const british = (size: number, maxSlot: number, seed: number) =>
  generateTemplate("british", { size, maxSlot }, seed) as Template;

function expectValidFill(template: Template, result: FillResult, dictionary = index) {
  expect(result.status).toBe("filled");
  const { size } = template;
  const slots = extractSlots(template);
  expect(result.entries).toHaveLength(slots.length);

  const words = result.entries.map((e) => e.word);
  expect(new Set(words).size).toBe(words.length);
  for (const entry of result.entries) {
    expect(dictionary.has(entry.word), entry.word).toBe(true);
    const letters = [...entry.word].map((_, i) =>
      entry.direction === "across"
        ? result.letters[entry.row * size + entry.col + i]
        : result.letters[(entry.row + i) * size + entry.col],
    );
    expect(letters.join("")).toBe(entry.word);
  }

  const keys = result.entries.map((e) => `${e.number}${e.direction}`);
  expect(new Set(keys).size).toBe(keys.length);
  for (const direction of ["across", "down"]) {
    const numbers = result.entries.filter((e) => e.direction === direction).map((e) => e.number);
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
  }

  // Every white cell has a letter and belongs to an answer.
  const covered = new Set(slots.flatMap((s) => s.cells));
  for (let cell = 0; cell < size * size; cell++) {
    if (template.blocks[cell]) expect(result.letters[cell]).toBe("#");
    else {
      expect(result.letters[cell]).toMatch(/[A-Z]/);
      expect(covered.has(cell)).toBe(true);
    }
  }
}

describe("fill", () => {
  it("fills British grids from the fixture list", () => {
    for (const [size, maxSlot, seed] of [
      [9, 5, 1],
      [9, 5, 2],
      [11, 6, 3],
    ] as const) {
      const template = british(size, maxSlot, seed);
      expectValidFill(template, fill(template, { index, seed }));
    }
  });

  it("fills a fully checked American grid", () => {
    const words = ["CAT", "ORE", "WED", "COW", "ARE", "TED"];
    const dictionary = buildWordIndex([
      ...words.map((word) => ({ word, score: 50 })),
      ...fixtureEntries(40)
        .filter((e) => e.word.length === 3)
        .slice(0, 80),
    ]);
    const template = templateFromBlocks("american", 3, ".........");
    expectValidFill(template, fill(template, { index: dictionary, seed: 1 }), dictionary);
  });

  it("is deterministic for a seed and varies across seeds", () => {
    const template = british(11, 6, 3);
    const one = fill(template, { index, seed: 10 });
    const two = fill(template, { index, seed: 10 });
    expect(two).toEqual(one);
    const others = [11, 12, 13].map((seed) => fill(template, { index, seed }).letters);
    expect(others.some((letters) => letters !== one.letters)).toBe(true);
  });

  it("builds its own index from words", () => {
    const template = british(9, 5, 1);
    expectValidFill(template, fill(template, { words: fixtureEntries(), seed: 1 }));
  });

  it("respects minScore and exclude", () => {
    const words = fixtureEntries(50).map((e, i) => ({ ...e, score: i % 7 === 0 ? 10 : 50 }));
    const low = new Set(words.filter((e) => e.score < 50).map((e) => e.word));
    const scored = buildWordIndex(words);
    const template = british(9, 5, 2);
    const first = fill(template, { index: scored, seed: 4, minScore: 50 });
    expectValidFill(template, first, scored);
    expect(first.entries.some((e) => low.has(e.word))).toBe(false);

    const banned = first.entries.slice(0, 5).map((e) => e.word);
    const second = fill(template, { index: scored, seed: 4, minScore: 50, exclude: banned });
    expect(second.entries.some((e) => banned.includes(e.word))).toBe(false);
  });

  it("stops at the work budget and on abort", () => {
    const template = british(11, 6, 3);
    const capped = fill(template, { index, seed: 1, budget: { maxWorkUnits: 50, restarts: 0 } });
    expect(capped.status).toBe("budget");
    expect(capped.workUnits).toBeLessThanOrEqual(50);
    expect(capped.entries).toEqual([]);
    expect(capped.metrics).toBeNull();

    const restarted = fill(template, { index, seed: 1, budget: { maxWorkUnits: 50, restarts: 2 } });
    expect(restarted.attempts).toBe(3);
    expect(restarted.workUnits).toBeLessThanOrEqual(150);

    const aborted = fill(template, { index, seed: 1, signal: { aborted: true } });
    expect(aborted.status).toBe("aborted");
  });

  it("reports exhausted when a slot length has no words", () => {
    const template = templateFromBlocks("american", 9, ".........".repeat(9));
    expect(fill(template, { index, seed: 1 }).status).toBe("exhausted");
  });
});

describe("metrics", () => {
  it("measures a filled template", () => {
    const template = templateFromBlocks("british", 5, "..... .#.#. ..... .#.#. .....");
    const slots = extractSlots(template);
    const metrics = computeMetrics(
      template,
      slots,
      slots.map(() => "ABCDE"),
      () => 40,
    );
    expect(metrics).toMatchObject({
      size: 5,
      whiteCells: 21,
      answerCount: 6,
      meanLength: 5,
      minScore: 40,
      meanScore: 40,
      lengthHistogram: { 5: 6 },
    });
    expect(metrics.density).toBeCloseTo(21 / 25);
    expect(metrics.checkedShare).toBeCloseTo(9 / 21);
  });
});

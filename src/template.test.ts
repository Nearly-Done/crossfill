import { describe, expect, it } from "vitest";

import { fixtureEntries } from "./fixtures/words.ts";
import { hashSeed } from "./rng.ts";
import {
  blocksToString,
  extractSlots,
  isConnected,
  isSymmetric,
  parseBlocks,
  runLengths,
  screenTemplate,
  templateFromBlocks,
  templateId,
  validateTemplate,
} from "./template.ts";
import { generateTemplate, slotStats } from "./templates.ts";
import type { Style } from "./types.ts";
import { buildWordIndex } from "./word-index.ts";

const FIVE = `
  #....
  .....
  .....
  .....
  ....#
`;

describe("templates", () => {
  it("round-trips blocks and gives content-addressed ids", () => {
    const blocks = parseBlocks(FIVE);
    expect(blocksToString(blocks)).toBe(`#${".".repeat(23)}#`);
    const one = templateFromBlocks("american", 5, FIVE);
    const two = templateFromBlocks("american", 5, blocksToString(blocks));
    expect(one.id).toBe(two.id);
    expect(one.id).toBe(templateId("american", 5, blocks));
    expect(one.id).toMatch(/^american-5-[0-9a-f]{8}$/);
    expect(() => templateFromBlocks("american", 4, FIVE)).toThrow(/16 cells/);
  });

  it("extracts across then down slots", () => {
    const slots = extractSlots(templateFromBlocks("american", 5, FIVE));
    expect(slots).toHaveLength(10);
    expect(slots[0]).toMatchObject({
      row: 0,
      col: 1,
      direction: "across",
      length: 4,
      cells: [1, 2, 3, 4],
    });
    expect(slots[5]).toMatchObject({ row: 1, col: 0, direction: "down", length: 4 });
    expect(slots.filter((s) => s.direction === "across")).toHaveLength(5);
  });

  it("rejects broken patterns", () => {
    const check = (style: Style, size: number, text: string) =>
      validateTemplate(templateFromBlocks(style, size, text));
    expect(check("american", 5, FIVE)).toEqual({ ok: true });
    expect(check("american", 5, "#.... ..... ..... ..... .....")).toEqual({
      ok: false,
      reason: "not symmetric",
    });
    expect(check("american", 5, "..#.. ..... ..... ..... ..#..")).toEqual({
      ok: false,
      reason: "two-letter run",
    });
    expect(check("american", 5, "..... .#.#. ..... .#.#. .....")).toEqual({
      ok: false,
      reason: "unchecked cell",
    });
    expect(check("british", 5, "..... .#.#. ..... .#.#. .....")).toEqual({ ok: true });
    expect(check("american", 5, "..... ..... ..... ..... .....").ok).toBe(true);
    expect(validateTemplate(templateFromBlocks("american", 5, FIVE), { maxSlot: 4 }).ok).toBe(
      false,
    );
  });

  it.each([
    ["american", 9],
    ["american", 11],
    ["american", 13],
    ["american", 15],
    ["british", 9],
    ["british", 11],
    ["british", 13],
    ["british", 15],
  ] as Array<[Style, number]>)("generates valid %s %i×%i templates", (style, size) => {
    for (let i = 1; i <= 10; i++) {
      const template = generateTemplate(style, { size }, hashSeed("test", i));
      expect(template, `seed ${i}`).not.toBeNull();
      const t = template!;
      expect(validateTemplate(t).ok).toBe(true);
      expect(isSymmetric(size, t.blocks)).toBe(true);
      expect(isConnected(size, t.blocks)).toBe(true);
      const runs = runLengths(size, t.blocks);
      const stats = slotStats(size, t.blocks);
      for (let cell = 0; cell < t.blocks.length; cell++) {
        if (t.blocks[cell]) continue;
        expect(runs.across[cell]).not.toBe(2);
        expect(runs.down[cell]).not.toBe(2);
      }
      if (style === "american") {
        expect(stats.checkedShare).toBe(1);
        expect(stats.threeShare).toBeLessThanOrEqual(0.35);
      } else {
        expect(stats.checkedShare).toBeGreaterThanOrEqual(0.35);
        expect(stats.checkedShare).toBeLessThanOrEqual(0.7);
      }
    }
  });

  it("is deterministic and refuses even British sizes", () => {
    const a = generateTemplate("american", { size: 13 }, 5)!;
    const b = generateTemplate("american", { size: 13 }, 5)!;
    expect(a.id).toBe(b.id);
    expect(generateTemplate("british", { size: 12, maxPatterns: 3 }, 1)).toBeNull();
  });

  it("screens out templates the word list cannot cover", () => {
    const index = buildWordIndex(fixtureEntries());
    const open = templateFromBlocks("american", 5, ".....".repeat(5));
    expect(screenTemplate(open, index).ok).toBe(true);
    const wide = templateFromBlocks("american", 9, ".........".repeat(9));
    const screening = screenTemplate(wide, index);
    expect(screening.ok).toBe(false);
    expect(screening.shortfalls).toEqual([{ length: 9, slots: 18, available: 0 }]);
  });
});

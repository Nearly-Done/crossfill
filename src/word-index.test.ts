import { describe, expect, it } from "vitest";

import { fixtureEntries, fixtureWords } from "./fixtures/words.ts";
import { mulberry32, randomInt } from "./rng.ts";
import { buildWordIndex, parseWordList } from "./word-index.ts";

describe("word index", () => {
  it("normalises, filters and keeps the best score of a duplicate", () => {
    const index = buildWordIndex(
      [
        { word: "cat", score: 10 },
        { word: "CAT", score: 30 },
        { word: "DOG-S", score: 50 },
        { word: "AT", score: 50 },
        { word: "LOW", score: 5 },
      ],
      { minScore: 10 },
    );
    expect(index.size).toBe(1);
    expect(index.score("CAT")).toBe(30);
    expect(index.has("LOW")).toBe(false);
  });

  it("orders ids by score tier, best first, and not alphabetically within a tier", () => {
    const words = fixtureWords.filter((w) => w.length === 4);
    const index = buildWordIndex(words.map((word, i) => ({ word, score: i < 50 ? 60 : 50 })));
    const bucket = index.bucket(4)!;
    const scores = [...bucket.scores];
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(bucket.tiers).toEqual([0, 50, words.length]);
    const tier = bucket.words.slice(50);
    expect(tier).not.toEqual([...tier].sort());
  });

  it("matches a brute-force pattern search", () => {
    const index = buildWordIndex(fixtureEntries());
    const rng = mulberry32(9);
    for (let i = 0; i < 200; i++) {
      const sample = fixtureWords[randomInt(rng, fixtureWords.length)]!;
      const pattern = [...sample].map((ch) => (rng() < 0.5 ? ch : ".")).join("");
      const regex = new RegExp(`^${pattern}$`);
      const expected = fixtureWords.filter((w) => regex.test(w)).sort();
      expect(index.countForPattern(pattern)).toBe(expected.length);
      expect(index.wordsForPattern(pattern).sort()).toEqual(expected);
    }
  });

  it("parses WORD;SCORE lists", () => {
    expect(parseWordList("abc;50\r\nDEF\n\nbad word;40\nGHI;x\nJKL; 55 \n", 25)).toEqual([
      { word: "ABC", score: 50 },
      { word: "DEF", score: 25 },
      { word: "JKL", score: 55 },
    ]);
  });
});

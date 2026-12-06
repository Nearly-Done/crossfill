# @nearly-done/crossword

Crossword grids in two stages: generate a symmetric black-square template, then fill its slots with a seeded constraint-propagation search. Pure TypeScript with no runtime dependencies; runs in Node, browsers and Cloudflare Workers. MIT licensed.

No word list ships with the package (apart from a small fixture for tests). Bring your own scored list: real grids need tens of thousands of words.

## Use

```ts
import { buildWordIndex, fill, generateTemplate, parseWordList } from "@nearly-done/crossword";

const index = buildWordIndex(parseWordList(text), { minScore: 50, maxLength: 13 });
const template = generateTemplate("american", { size: 13 }, seed);
const result = template && fill(template, { index, seed });

if (result?.status === "filled") {
  result.entries; // [{ number, row, col, direction, word, length }]
  result.letters; // size * size characters, "#" for black
  result.metrics; // density, checked share, answer count, mean length, scores
}
```

- **Determinism.** The same template, words, seed and options always give the same grid. Nothing reads the clock or `Math.random`. Use `hashSeed(date, attempt)` to derive seeds.
- **Budget.** Work is counted in units (one candidate word tried in one slot), never in time. A fill makes up to `restarts + 1` attempts of `maxWorkUnits` each, with a new derived seed per attempt; many short attempts beat one long one. `signal` (anything with `aborted`) stops it early.
- **Status.** `filled`, `budget` (every attempt ran out of units: try another template), `exhausted` (the search finished without a fill, or a slot length has no words) or `aborted`.

## Templates

| Style      | Shape                                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `american` | Fully checked: every white cell is in an across and a down answer. Rotational symmetry, no answer shorter than 3, connected    |
| `british`  | Lattice: black squares at every (odd row, odd column), so about half the letters are checked. Odd sizes only, same other rules |

`generateTemplate(style, { size, blackShare?, maxSlot? }, seed)` returns a template that passes `validateTemplate`, or null. Template ids are content hashes (`american-13-1a2b3c4d`), so a pattern keeps its id however it was made. `screenTemplate(template, index)` checks the index has enough words for every slot length before you spend a fill on it. `templateFromBlocks(style, size, "#....…")` loads a hand-made pattern.

## The filler

Each step picks the unfilled slot with the fewest candidate words, breaking ties by more crossings and then length. Candidates come from per-length bitsets of letter-at-position, so a slot's candidates are an AND of a few bitsets. Before placing a word the filler checks that every crossing slot keeps at least one candidate, and ranks candidates by score plus a bonus for keeping crossings open plus seeded jitter. Equal-score words are visited from a random offset, so grids vary by seed. A slot gives up after `maxCandidatesPerSlot` tries and the search backtracks. No word appears twice in a grid, and every run of three or more letters is an answer.

## Benchmark

With a `WORD;SCORE` list (the apps keep theirs at `.temp/words/spreadthewordlist_caps.txt`; without `WORDS` the small fixture list is used):

```sh
make bench WORDS=../blockhack/.temp/words/spreadthewordlist_caps.txt ARGS="--style american --size 15 --seeds 40 --show"
```

Seeds are fixed, so runs are comparable across changes. Baseline on Apple silicon, Node 24, Spread the Wordlist with minimum score 50, 40 seeds each, 13×13, default options:

| Style    | Filled | Fill p50 | Fill p95 | Density | Checked | Answers | Mean length | Mean score |
| -------- | ------ | -------- | -------- | ------- | ------- | ------- | ----------- | ---------- |
| American | 37/40  | 13 ms    | 1.2 s    | 82%     | 100%    | 55      | 5.0         | 53.9       |
| British  | 40/40  | 1 ms     | 1 ms     | 68%     | 37%     | 26      | 6.1         | 55.0       |

A template that does not fill within the budget usually never will; generate another rather than raising the budget.

## Using it from an app

The package is not published. Nearly Done apps consume it from this checkout, beside their own, the way they consume `ops`:

- `package.json`: `"@nearly-done/crossword": "link:../../../crossword"` (the path from the package that imports it);
- TypeScript: a `paths` entry and a project reference to `../crossword/tsconfig.lib.json`; Vitest: an alias to `../crossword/src/index.ts`;
- a `doctor::` step that fails when `../crossword` is missing or its `lib` version is outside the series the app was built against.

There is no build step: apps bundle the TypeScript source.

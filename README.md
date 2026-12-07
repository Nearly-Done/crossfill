# crossfill

[![npm](https://img.shields.io/npm/v/crossfill)](https://www.npmjs.com/package/crossfill)
[![CI](https://github.com/Nearly-Done/crossfill/actions/workflows/ci.yml/badge.svg)](https://github.com/Nearly-Done/crossfill/actions/workflows/ci.yml)
[![License: 0BSD](https://img.shields.io/badge/license-0BSD-blue)](LICENSE)

Crossword grids in two stages: generate a symmetric black-square template, then fill its slots from your word list with a seeded constraint-propagation search.

- **Pure TypeScript, no runtime dependencies.** Runs in Node, browsers, Deno, Bun, Cloudflare Workers and other edge runtimes.
- **Deterministic.** The same template, words, seed and options always give the same grid. Nothing reads the clock or `Math.random`.
- **Bounded.** Work is counted in units, never in time, so a fill costs the same on every machine.
- **American and British styles.** Fully checked American grids, or lattice-style British grids.
- **Free for any use.** [0BSD](LICENSE): use, copy, modify and ship it, with or without attribution.

No word list ships with the package apart from a small fixture for tests and examples. Bring your own scored list: real grids need tens of thousands of words ([Word lists](#word-lists)).

## Install

```sh
npm install crossfill
# or: pnpm add crossfill · yarn add crossfill · bun add crossfill · deno add npm:crossfill
```

The package is also published to GitHub Packages as `@nearly-done/crossfill`, and every [GitHub release](https://github.com/Nearly-Done/crossfill/releases) has the `.tgz` attached (`npm install ./crossfill-x.y.z.tgz`).

crossfill is ESM only. It needs Node 20 or later; CommonJS code can `require()` it on Node 20.19+ and 22.12+, or use `await import("crossfill")`.

## Quick start

```ts
import { buildWordIndex, fill, generateTemplate, hashSeed, parseWordList } from "crossfill";

// One WORD;SCORE per line. Build the index once and reuse it for every fill.
const index = buildWordIndex(parseWordList(text), { minScore: 50, maxLength: 13 });

const seed = hashSeed("2026-12-06", 0);
const template = generateTemplate("american", { size: 13 }, seed);
const result = template && fill(template, { index, seed });

if (result?.status === "filled") {
  result.entries; // [{ number, row, col, direction, word, length }]
  result.letters; // size * size characters in reading order, "#" for black
  result.metrics; // density, checked share, answer count, mean length, scores
}
```

Runnable versions for Node, the browser and Cloudflare Workers are in [`examples/`](examples/).

## How it works

- **Determinism.** The same template, words, seed and options always give the same grid. Use `hashSeed(...parts)` to derive a seed from a date, a puzzle number or anything else, and `deriveSeed(seed, salt)` for related runs.
- **Budget.** Work is counted in units (one candidate word tried in one slot), never in time. A fill makes up to `restarts + 1` attempts of `maxWorkUnits` each, with a new derived seed per attempt; many short attempts beat one long one. Pass `signal` (an `AbortSignal` or anything with `aborted`) to stop early.
- **Status.** `filled`, `budget` (every attempt ran out of units: try another template), `exhausted` (the search finished without a fill, or a slot length has no words) or `aborted`.

A template that does not fill within the budget usually never will. Generate another rather than raising the budget.

## Templates

| Style      | Shape                                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `american` | Fully checked: every white cell is in an across and a down answer. Rotational symmetry, no answer shorter than 3, connected    |
| `british`  | Lattice: black squares at every (odd row, odd column), so about half the letters are checked. Odd sizes only, same other rules |

- `generateTemplate(style, { size, blackShare?, maxSlot? }, seed)` returns a template that passes `validateTemplate`, or `null`.
- Template ids are content hashes (`american-13-1a2b3c4d`), so a pattern keeps its id however it was made.
- `screenTemplate(template, index)` checks the index has enough words for every slot length before you spend a fill on it.
- `templateFromBlocks(style, size, "#....…")` loads a hand-made pattern; `blocksToString` writes one back.

## The filler

Each step picks the unfilled slot with the fewest candidate words, breaking ties by more crossings and then length. Candidates come from per-length bitsets of letter-at-position, so a slot's candidates are an AND of a few bitsets. Before placing a word the filler checks that every crossing slot keeps at least one candidate, and ranks candidates by score plus a bonus for keeping crossings open plus seeded jitter. Equal-score words are visited from a random offset, so grids vary by seed. A slot gives up after `maxCandidatesPerSlot` tries and the search backtracks. No word appears twice in a grid, and every run of three or more letters is an answer.

## Word lists

`parseWordList(text)` reads the common `WORD;SCORE` format (one entry per line; a missing score gets the default of 50). Higher scores are preferred; scores are compared, never interpreted. Any list works as long as you build `WordEntry` objects (`{ word, score }`) from it.

One freely available scored list is [Spread the Wordlist](https://www.spreadthewordlist.com). Check each list's terms before you ship it in a product; crossfill does not bundle or endorse any of them.

`crossfill/fixtures` exports about 1,000 common words (`fixtureWords`, `fixtureEntries(score?)`), written for this package. It is enough for tests and small British grids, not for real puzzles.

## API

| Export                                                                                                           | What it does                                           |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `generateTemplate`, `generateAmericanTemplate`, `generateBritishTemplate`                                        | Random symmetric templates                             |
| `templateFromBlocks`, `parseBlocks`, `blocksToString`, `templateId`                                              | Load, save and identify hand-made patterns             |
| `validateTemplate`, `screenTemplate`, `isConnected`, `isSymmetric`, `runLengths`, `slotStats`, `MIN_SLOT_LENGTH` | Check and measure templates                            |
| `extractSlots`, `numberEntries`                                                                                  | Slots of a template and their clue numbers             |
| `parseWordList`, `buildWordIndex`, `WordIndex`                                                                   | Read word lists and index them for pattern queries     |
| `fill`, `FILL_DEFAULTS`                                                                                          | The filler and its default options                     |
| `computeMetrics`                                                                                                 | Shape and quality measures of a filled grid            |
| `hashSeed`, `deriveSeed`, `mulberry32`, `fnv1a`, `randomInt`, `shuffle`, `pickWeighted`                          | Seeded randomness, for your own code around the filler |

Every export has a doc comment, so your editor shows the details. Types (`Template`, `Slot`, `Entry`, `FillResult`, `Metrics`, …) are exported too.

## Benchmark

From a clone, with a `WORD;SCORE` list (without `--words` the fixture list is used):

```sh
pnpm bench --words path/to/wordlist.txt --style american --size 15 --seeds 40 --show
```

Seeds are fixed, so runs are comparable across changes. Baseline on Apple silicon, Node 24, Spread the Wordlist with minimum score 50, 40 seeds each, 13×13, default options:

| Style    | Filled | Fill p50 | Fill p95 | Density | Checked | Answers | Mean length | Mean score |
| -------- | ------ | -------- | -------- | ------- | ------- | ------- | ----------- | ---------- |
| American | 37/40  | 13 ms    | 1.2 s    | 82%     | 100%    | 55      | 5.0         | 53.9       |
| British  | 40/40  | 1 ms     | 1 ms     | 68%     | 37%     | 26      | 6.1         | 55.0       |

## How crossfill is made

crossfill is written by AI. Its code, tests and documentation were produced by Anthropic's Claude, working in Claude Code under the direction and review of Nearly Done. People decide what gets built and review every change; the test suite and the fixed-seed benchmark check the results. Commits made with AI carry a `Co-Authored-By` trailer naming the model.

Evaluate it the way you would any dependency: read the code, run the tests, and pin a version.

## Contributing

Issues and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers setup, tests, the repository layout and how releases work; [spec/](spec/README.md) explains the design. Please follow the [code of conduct](CODE_OF_CONDUCT.md), and report security issues privately as described in [SECURITY.md](SECURITY.md).

## License

[0BSD](LICENSE). You can use crossfill for anything, commercial or not, without asking and without attribution.

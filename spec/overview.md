# Overview

crossfill builds crossword grids in two stages: a generated symmetric black-square template (American, fully checked, or British, lattice), then a seeded constraint-propagation fill of its slots from a scored word list. It is pure TypeScript with no runtime dependencies and runs anywhere modern JavaScript does. It is licensed 0BSD: free for any use, attribution optional.

It began as the grid engine of two daily crossword apps and was published on its own so anyone can use it.

## In scope

- Template generation, validation and content-hash ids.
- The word index (per-length letter bitsets) and the seeded filler, bounded by work units, never by a clock.
- Numbering and grid metrics.
- Seeded randomness helpers, so code around the filler can stay deterministic too.
- A small fixture word list for tests and examples (`src/fixtures/words.ts`, exported as `crossfill/fixtures`), written for this package.

## Out of scope

- Word lists: none ships with the package beyond the fixture. Callers bring their own.
- Clues, storage, HTTP and UI: those belong to the apps that use crossfill.

## Invariants

- The same template, words, seed and options always give the same grid. Nothing reads the clock or `Math.random`.
- `src/` imports nothing outside itself: no runtime dependencies, no Node built-ins, no frameworks (ESLint enforces it, and the build compiles `src/` with no ambient types).
- A change to fill output for a given seed is a breaking change: apps rely on regenerating the same grid.

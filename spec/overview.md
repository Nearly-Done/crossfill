# Overview

`@nearly-done/crossword` builds crossword grids in two stages: a generated symmetric black-square template (American, fully checked, or British, lattice), then a seeded constraint-propagation fill of its slots from a scored word list. It is pure TypeScript with no runtime dependencies and runs in Node, browsers and Cloudflare Workers. MIT licensed.

It was extracted from Blockhack's `packages/crossword` on 2026-12-06 so that Blockhack and Downright share one engine.

## Who uses it

| App | For |
| --- | --- |
| `blockhack` | The daily puzzle's grid (`packages/api/src/grid-builder.ts`) |
| `downright` | The same |

## In scope

- Template generation, validation and content-hash ids.
- The word index (per-length letter bitsets) and the seeded filler, bounded by work units, never by a clock.
- Numbering and grid metrics.
- A small fixture word list for tests (`src/fixtures/words.ts`).

## Out of scope

- Word lists: none ships with the package. Apps keep theirs in Postgres and never commit them.
- Clues, storage, HTTP and UI: those are the apps'.
- Publishing to npm: the package is `private` and consumed from this checkout ([architecture.md](architecture.md#how-apps-consume-it)).

## Invariants

- The same template, words, seed and options always give the same grid. Nothing reads the clock or `Math.random`.
- `src/` imports nothing outside itself: no Node built-ins, no app code (ESLint enforces it).

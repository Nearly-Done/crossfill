# Architecture

TypeScript 6 on Node 24, pnpm 11. Tests: Vitest. Lint: ESLint, Prettier and knip on the fleet's shared rules from `ops`. One package at the repo root.

## Layout

| Path | What |
| --- | --- |
| `src/` | The library: `template.ts` and `templates.ts` (generation, validation, ids), `word-index.ts` and `bits.ts` (the index), `fill.ts` (the filler), `numbering.ts`, `metrics.ts`, `rng.ts`, `types.ts`; `index.ts` is the public API |
| `src/fixtures/words.ts` | The small test word list, exported as `@nearly-done/crossword/fixtures` |
| `bench/` | `make bench`: fills over fixed seeds, to compare a heuristic change run to run |
| `ops.json`, `Makefile`, `versions.json` | The ops project contract (kind `node`; the vault is empty, the library has no secrets) |

## How apps consume it

The package is not published and has no build step. An app checks this repo out beside its own, as it does `ops`, and:

- depends on it with `"@nearly-done/crossword": "link:../../../crossword"` in the package that imports it, so pnpm links the checkout rather than copying it;
- maps `@nearly-done/crossword` and `@nearly-done/crossword/fixtures` to `../crossword/src` in its TypeScript `paths` and Vitest aliases, and references `../crossword/tsconfig.lib.json` as a TypeScript project;
- fails `make doctor` when the checkout is missing or its version is outside the series the app names (`CROSSWORD_SERIES` in the app's Makefile).

The app's bundler (wrangler's esbuild) compiles the source. A change here reaches an app at its next build, so a breaking change bumps the minor version (while 0.x) and each app moves its series in its own commit.

GitHub workflows in the apps are switched off; turning one on needs a step that checks this repo out beside the app, as the shared setup does for `ops`.

## Versions

One unit, `lib`, in `versions.json`, released from Conventional Commits with `make release` like any other unit; tags are `lib-vX.Y.Z`.

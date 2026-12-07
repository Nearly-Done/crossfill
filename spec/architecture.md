# Architecture

TypeScript 6, compiled with `tsc` to ES modules. Tests: Vitest. Lint: ESLint (typescript-eslint, simple-import-sort), Prettier and knip. Package manager: pnpm. One package at the repo root.

## Layout

| Path                                  | What                                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------------------ |
| `src/index.ts`                        | The public API: everything exported here is covered by semver                              |
| `src/template.ts`, `src/templates.ts` | Template validation, ids and slot extraction; template generation                          |
| `src/word-index.ts`, `src/bits.ts`    | The word index and its bitset helpers (`bits.ts` is internal)                              |
| `src/fill.ts`                         | The filler                                                                                 |
| `src/numbering.ts`, `src/metrics.ts`  | Clue numbers; grid measures                                                                |
| `src/rng.ts`                          | Seeded randomness and hashing                                                              |
| `src/types.ts`                        | Shared types                                                                               |
| `src/fixtures/words.ts`               | The fixture word list, exported as `crossfill/fixtures`                                    |
| `src/*.test.ts`                       | Unit tests beside the code they cover                                                      |
| `bench/`                              | `pnpm bench`: fills over fixed seeds, to compare a heuristic change run to run             |
| `examples/`                           | Node, browser and Cloudflare Worker usage; CI runs the Node one against the packed tarball |
| `.github/`                            | CI, releases, Dependabot, issue and pull request templates                                 |

## The module boundary

`src/` (tests aside) may import only other files in `src/`. ESLint's `no-restricted-imports` blocks Node built-ins and frameworks, and `tsconfig.build.json` compiles with `"types": []` so Node globals fail the build. This keeps the package usable in browsers and edge runtimes.

Relative imports carry their `.ts` extension; `tsc` rewrites them to `.js` (`rewriteRelativeImportExtensions`), so the source runs directly under Node, tsx, Vitest and Deno, and the output runs in plain Node ESM.

## Packaging

- `pnpm build` compiles `src/` (tests excluded) to `dist/` with `.d.ts` files and source maps.
- `package.json` `exports` has two entry points: `crossfill` (`dist/index.js`) and `crossfill/fixtures` (`dist/fixtures/words.js`). The package is ESM only and marked side-effect free.
- The tarball holds `dist/` and `src/` (for source maps), without tests.
- `pnpm package:check` runs publint and Are the Types Wrong on the packed package.

## Releases

Versions follow semver from Conventional Commits. release-please keeps a release pull request open on `main` with the next version and the `CHANGELOG.md` entry; merging it tags `vX.Y.Z`, creates the GitHub release, and the release workflow then:

1. builds and checks the package;
2. publishes `crossfill` to npm with provenance, using npm trusted publishing (no stored token);
3. publishes the same build as `@nearly-done/crossfill` to GitHub Packages;
4. attaches the `.tgz` to the GitHub release.

While the version is 0.x, a breaking change bumps the minor version. Release configuration: `release-please-config.json` and `.release-please-manifest.json`.

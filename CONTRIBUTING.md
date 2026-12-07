# Contributing to crossfill

Thanks for helping. Bug reports, fixes, docs, examples, benchmarks and new features are all welcome. For anything larger than a small fix, open an issue or a discussion first so we can agree on the approach before you spend time on it.

By contributing you agree that your contribution is released under the project's [0BSD license](LICENSE), and that you follow the [code of conduct](CODE_OF_CONDUCT.md).

## Setup

You need Node 24 and pnpm 11 (the versions in [`mise.toml`](mise.toml)). The package itself runs on Node 20 and later; the newer toolchain is only for development.

```sh
git clone https://github.com/Nearly-Done/crossfill.git
cd crossfill
mise install        # or: install the Node version in .node-version, then `corepack enable`
pnpm install
pnpm check          # everything CI runs; should pass on a fresh clone
```

No accounts, secrets or services are needed.

## Commands

| Command                             | What it does                                                        |
| ----------------------------------- | ------------------------------------------------------------------- |
| `pnpm test`                         | Unit tests (Vitest)                                                 |
| `pnpm test:watch`                   | Tests in watch mode                                                 |
| `pnpm typecheck`                    | TypeScript over `src/`, `bench/` and `examples/`                    |
| `pnpm lint`                         | ESLint                                                              |
| `pnpm format` / `pnpm format:check` | Prettier: rewrite, or check only                                    |
| `pnpm deadcode`                     | knip: unused files, exports and dependencies                        |
| `pnpm build`                        | Compile `src/` to `dist/`                                           |
| `pnpm package:check`                | publint and Are the Types Wrong on the packed package               |
| `pnpm examples`                     | Run the Node example against the built package (`pnpm build` first) |
| `pnpm bench`                        | The fill benchmark; see below                                       |
| `pnpm check`                        | All of the above that CI runs, in order                             |

## Repository layout

```text
src/              the library (the only code that ships)
  index.ts        the public API; everything exported here is under semver
  template.ts     template validation, ids, slots
  templates.ts    template generation
  word-index.ts   the word index; bits.ts holds its bitset helpers
  fill.ts         the filler
  numbering.ts    clue numbers
  metrics.ts      grid measures
  rng.ts          seeded randomness and hashing
  types.ts        shared types
  fixtures/       the small fixture word list (crossfill/fixtures)
  *.test.ts       tests, beside the code they cover
bench/            the benchmark
examples/         Node, browser and Cloudflare Worker usage
spec/             design notes: what the library is and how it is built
.github/          CI, release, Dependabot, issue and PR templates
```

[spec/architecture.md](spec/architecture.md) explains the module boundary, packaging and releases in more depth.

## Ground rules for code

- **No runtime dependencies and no Node built-ins in `src/`.** The library must run in browsers and edge runtimes. ESLint and the build both enforce this.
- **Determinism.** No `Math.random`, `Date` or timers in `src/`. Randomness comes from a seed through `src/rng.ts`.
- **Relative imports carry `.ts`** (`import { fill } from "./fill.ts"`); the build rewrites them to `.js`.
- **Public API is deliberate.** Anything exported from `src/index.ts` needs a doc comment and is covered by semver.
- **Tests.** Every fix or feature comes with tests. Fills are deterministic, so tests can assert exact grids.

### Changes to fill output

Apps regenerate grids from stored seeds, so any change that alters the grid a given template, word list, seed and options produce is a **breaking change**, even if every grid is still valid. Mark it as breaking (see below), and include benchmark numbers before and after in the pull request.

## Benchmark

The benchmark fills generated templates over fixed seeds so heuristic changes can be compared run to run. It needs a real scored word list (`WORD;SCORE` per line) to be meaningful; [Spread the Wordlist](https://www.spreadthewordlist.com) is a common choice. Keep word lists out of the repo: `.temp/` is ignored, so `.temp/words/` is a good place.

```sh
pnpm bench --words .temp/words/wordlist.txt --style american --size 13 --seeds 40
```

Without `--words` it falls back to the fixture list, which only fills small British grids.

## Commits and pull requests

- Work on a branch and open a pull request against `main`. Pull requests are squash-merged, so **the pull request title becomes the commit message** and must follow [Conventional Commits](https://www.conventionalcommits.org): `feat: …`, `fix(fill): …`, `docs: …`, `chore(deps): …`. CI checks it.
- Common scopes: `template`, `fill`, `index`, `rng`, `bench`, `examples`, `docs`, `ci`, `deps`.
- Breaking changes use `!` (`feat(fill)!: …`) or a `BREAKING CHANGE:` footer.
- `feat` produces a minor release, `fix` and `perf` a patch release; `docs`, `test`, `chore`, `ci` and `refactor` produce none.
- Keep pull requests focused. Update the README, `spec/` or doc comments in the same pull request as the behavior they describe.
- CI must pass: it runs `pnpm check` on Node 24, then installs the packed package and runs the Node example on Node 20, 22 and 24.

## Releases

Releases are automated with [release-please](https://github.com/googleapis/release-please). It keeps a release pull request open on `main` that bumps the version and updates `CHANGELOG.md` from the commits since the last release. When a maintainer merges it, the release workflow tags the version, creates the GitHub release and publishes to npm (with provenance) and GitHub Packages. Contributors never need to bump versions or edit the changelog.

## AI-assisted contributions

crossfill itself is written with AI (see [How crossfill is made](README.md#how-crossfill-is-made)), and AI-assisted contributions are welcome on the same terms as any other:

- **Say so.** In the pull request description, say which tools you used and for what. Add a `Co-Authored-By` trailer for the model if your tool supports one.
- **You are responsible for it.** Understand every line you submit, run `pnpm check`, and be ready to explain and revise the change yourself.
- **No unreviewed bulk output.** Pull requests, issues and security reports that look generated and unchecked will be closed.

## Reporting bugs and security issues

Use the [issue forms](https://github.com/Nearly-Done/crossfill/issues/new/choose) for bugs and feature requests. Because fills are deterministic, a bug report with the template, seed and options is usually enough to reproduce a problem exactly.

Report security vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

# crossfill: agent guide

Guidance for AI coding agents (and a quick orientation for people). Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup and commands and [spec/](spec/README.md) for the design before changing anything.

## Working here

1. Branch from an up-to-date `main`. Use Conventional Commits; pull requests are squash-merged, so the title is the commit.
2. Run `pnpm check` before you finish: lint, format, typecheck, dead code, tests, build and package checks.
3. Update the matching `spec/` file, the README or the doc comment in the same change as any behavior or API change.
4. Never edit the version in `package.json`, `CHANGELOG.md` or `.release-please-manifest.json` by hand: release-please changes them at release.

## Rules

- `src/` stays dependency-free and runtime-neutral: no Node built-ins, no packages, no globals beyond ES2022.
- Determinism is the contract: never use `Math.random`, `Date` or timers in `src/`; take randomness from a seed (`src/rng.ts`).
- Anything exported from `src/index.ts` is public API under semver. Add exports deliberately, with a doc comment.
- Changing the grid a given seed produces is a breaking change. Say so in the commit (`feat!:` or a `BREAKING CHANGE:` footer).
- Agents never publish packages, create releases or merge release pull requests.

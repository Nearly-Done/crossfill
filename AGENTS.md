# Crossword: agent guide

**Project context lives in [`spec/`](spec/README.md).** Read the relevant files before changing anything. When a lane brief gives you a read list, read that and nothing else in `spec/`; the brief takes precedence.

## How agents work here

1. Branch from an up-to-date `main`. Commit only when the user asks; use Conventional Commits.
2. Shared operations (secrets loader, versions, Make targets, deploy scripts) live in the sibling `../ops` repo, pinned in `ops.json`; change them there.
3. Update the matching `spec/` file in the same commit as any behavior or decision change.
4. Never edit `versions.json` versions: they change only at release.
5. Run `make check` before finishing substantial work.

## Non-negotiables

- Secrets live only in 1Password and load through `scripts/load-env.sh`. Never read, write or commit `.env` / `.dev.vars` files.
- Production deploys, Terraform applies and production data writes run only from the owner's laptop. Agents never run them.

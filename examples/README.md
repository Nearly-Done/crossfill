# Examples

Each example imports `crossfill` by name, exactly as an app that installed it from npm would.

| Example                                                      | Run it                                                                                                                                     |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [`node/fill.mjs`](node/fill.mjs)                             | From a clone: `pnpm build && pnpm examples`. Pass your own list: `node examples/node/fill.mjs words.txt 13 american`                       |
| [`browser/index.html`](browser/index.html)                   | Serve the folder with any static server (for example `npx serve examples/browser`). Loads the published package from esm.sh, no build step |
| [`cloudflare-worker/worker.ts`](cloudflare-worker/worker.ts) | Drop into a Worker created with `npm create cloudflare@latest`; instructions at the top of the file                                        |

The fixture word list (`crossfill/fixtures`) is about 1,000 common words: enough for small British grids, not for American ones. Real grids need a scored list of tens of thousands of words; see [Word lists](../README.md#word-lists).

CI packs the package and runs the Node example against the tarball, so it always matches the published API.

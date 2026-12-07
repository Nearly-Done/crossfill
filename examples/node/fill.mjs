// Generates a template and fills it, printing the grid and its answers.
//
//   node examples/node/fill.mjs                          the small fixture list, a 9×9 British grid
//   node examples/node/fill.mjs words.txt 13 american    your own WORD;SCORE list
//
// From a clone, run `pnpm build` first: the example imports the package by name, as an app would.
import { readFileSync } from "node:fs";

import { buildWordIndex, fill, generateTemplate, hashSeed, parseWordList } from "crossfill";
import { fixtureEntries } from "crossfill/fixtures";

const [wordsPath, sizeArg, styleArg] = process.argv.slice(2);
const size = Number(sizeArg ?? 9);
const style = styleArg ?? "british";
const words = wordsPath ? parseWordList(readFileSync(wordsPath, "utf8")) : fixtureEntries();
const index = buildWordIndex(words, { maxLength: size });
// The fixture list is small, so keep its slots short; a real list can use the default.
const templateOptions = wordsPath ? { size } : { size, maxSlot: 5 };

// Templates that do not fill within the budget rarely ever will: try the next seed instead.
for (let attempt = 0; attempt < 50; attempt++) {
  const seed = hashSeed("example", attempt);
  const template = generateTemplate(style, templateOptions, seed);
  if (!template) continue;

  const result = fill(template, { index, seed });
  if (result.status !== "filled") continue;

  console.log(`${template.id} (seed ${seed}, ${result.workUnits} work units)\n`);
  for (let row = 0; row < size; row++) {
    console.log("  " + [...result.letters.slice(row * size, (row + 1) * size)].join(" "));
  }
  console.log();
  for (const entry of result.entries) {
    console.log(`  ${String(entry.number).padStart(2)} ${entry.direction.padEnd(6)} ${entry.word}`);
  }
  process.exit(0);
}

console.error("no fill found: try a larger word list");
process.exit(1);

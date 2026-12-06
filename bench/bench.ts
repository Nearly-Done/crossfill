// Benchmarks template generation and filling over fixed seeds, so a heuristic change can be
// compared run to run. Usage (from the repo root):
//   make bench WORDS=<WORD;SCORE file> ARGS="…"
//   pnpm bench --words <WORD;SCORE file> [options]
// Options: --style american|british|both (both)  --size 13  --seeds 20  --seed-base 1
//          --min-score 40  --units 10000  --restarts 30  --max-slot <n>  --black-share <0-1>
//          --per-slot <n>  --window <n>  --show (print each filled grid)
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

import { fixtureEntries } from "../src/fixtures/words";
import {
  buildWordIndex,
  fill,
  generateTemplate,
  hashSeed,
  parseWordList,
  type Style,
  type TemplateOptions,
} from "../src/index";

const DEFAULT_WORDS = ".temp/words/spreadthewordlist_caps.txt";

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: {
    words: { type: "string" },
    style: { type: "string", default: "both" },
    size: { type: "string", default: "13" },
    seeds: { type: "string", default: "20" },
    "seed-base": { type: "string", default: "1" },
    "min-score": { type: "string", default: "40" },
    units: { type: "string", default: "10000" },
    restarts: { type: "string", default: "30" },
    "max-slot": { type: "string" },
    "black-share": { type: "string" },
    "per-slot": { type: "string" },
    window: { type: "string" },
    show: { type: "boolean", default: false },
  },
});

const size = Number(values.size);
const seeds = Number(values.seeds);
const seedBase = Number(values["seed-base"]);
const minScore = Number(values["min-score"]);
const styles: Style[] = values.style === "both" ? ["american", "british"] : [values.style as Style];

const wordsPath = resolve(values.words ?? DEFAULT_WORDS);
const words = existsSync(wordsPath)
  ? parseWordList(readFileSync(wordsPath, "utf8"))
  : (console.warn(`warning: ${wordsPath} not found; using the small fixture list`),
    fixtureEntries());

let started = performance.now();
const index = buildWordIndex(words, { minScore, maxLength: size });
console.log(
  `index: ${index.size} words (min score ${minScore}, max length ${size}) in ${(performance.now() - started).toFixed(0)} ms`,
);

const pct = (value: number) => `${(value * 100).toFixed(0)}%`;
const quantile = (sorted: number[], q: number) =>
  sorted.length
    ? (sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] as number)
    : 0;

for (const style of styles) {
  const templateOptions: TemplateOptions = { size };
  if (values["max-slot"]) templateOptions.maxSlot = Number(values["max-slot"]);
  if (values["black-share"]) templateOptions.blackShare = Number(values["black-share"]);

  const fillMs: number[] = [];
  const templateMs: number[] = [];
  let filled = 0;
  let noTemplate = 0;
  const totals = { density: 0, checked: 0, answers: 0, meanLength: 0, meanScore: 0, units: 0 };

  console.log(`\n${style} ${size}x${size}`);
  console.log(
    "seed      template              status     units  att  fill ms  dens  chk  ans  len  score",
  );
  for (let i = 0; i < seeds; i++) {
    const seed = hashSeed("bench", seedBase + i);
    started = performance.now();
    const template = generateTemplate(style, templateOptions, seed);
    templateMs.push(performance.now() - started);
    if (!template) {
      noTemplate++;
      console.log(`${String(seedBase + i).padEnd(9)} (no template)`);
      continue;
    }
    started = performance.now();
    const result = fill(template, {
      index,
      seed,
      budget: { maxWorkUnits: Number(values.units), restarts: Number(values.restarts) },
      ...(values["per-slot"] ? { maxCandidatesPerSlot: Number(values["per-slot"]) } : {}),
      ...(values.window ? { candidateWindow: Number(values.window) } : {}),
    });
    const ms = performance.now() - started;
    fillMs.push(ms);
    totals.units += result.workUnits;
    const m = result.metrics;
    if (result.status === "filled" && m) {
      filled++;
      totals.density += m.density;
      totals.checked += m.checkedShare;
      totals.answers += m.answerCount;
      totals.meanLength += m.meanLength;
      totals.meanScore += m.meanScore;
    }
    console.log(
      [
        String(seedBase + i).padEnd(9),
        template.id.padEnd(21),
        result.status.padEnd(9),
        String(result.workUnits).padStart(6),
        String(result.attempts).padStart(4),
        ms.toFixed(0).padStart(8),
        m ? pct(m.density).padStart(5) : "    -",
        m ? pct(m.checkedShare).padStart(4) : "   -",
        m ? String(m.answerCount).padStart(4) : "   -",
        m ? m.meanLength.toFixed(1).padStart(4) : "   -",
        m ? m.meanScore.toFixed(1).padStart(6) : "     -",
      ].join(" "),
    );
    if (values.show && result.status === "filled") {
      for (let row = 0; row < size; row++) {
        console.log(
          "  " +
            result.letters
              .slice(row * size, row * size + size)
              .split("")
              .join(" "),
        );
      }
    }
  }
  const sortedFill = [...fillMs].sort((a, b) => a - b);
  const sortedTemplate = [...templateMs].sort((a, b) => a - b);
  const avg = (value: number) => (filled ? value / filled : 0);
  console.log(
    `summary: filled ${filled}/${seeds} (no template ${noTemplate}); fill ms p50 ${quantile(sortedFill, 0.5).toFixed(0)} p95 ${quantile(sortedFill, 0.95).toFixed(0)}; ` +
      `template ms p50 ${quantile(sortedTemplate, 0.5).toFixed(0)}; units/grid ${(totals.units / Math.max(1, fillMs.length)).toFixed(0)}; ` +
      `density ${pct(avg(totals.density))} checked ${pct(avg(totals.checked))} answers ${avg(totals.answers).toFixed(1)} ` +
      `length ${avg(totals.meanLength).toFixed(2)} score ${avg(totals.meanScore).toFixed(1)}`,
  );
}

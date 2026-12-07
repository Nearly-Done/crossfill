// A Cloudflare Worker that returns a filled grid as JSON. The same seed always gives the same grid,
// so responses can be cached: GET /?seed=2026-12-06
//
// To run it: create a Worker (`npm create cloudflare@latest`), `npm install crossfill`, replace the
// generated entry file with this one and `npx wrangler dev`. Bring your own word list for real
// grids, for example from KV or R2; the fixture list here only fills small British grids.
import { buildWordIndex, fill, generateTemplate, hashSeed } from "crossfill";
import { fixtureEntries } from "crossfill/fixtures";

// Built once per isolate and reused across requests.
const index = buildWordIndex(fixtureEntries(), { maxLength: 9 });

export default {
  fetch(request: Request): Response {
    const key = new URL(request.url).searchParams.get("seed") ?? "default";

    for (let attempt = 0; attempt < 50; attempt++) {
      const seed = hashSeed(key, attempt);
      const template = generateTemplate("british", { size: 9, maxSlot: 5 }, seed);
      if (!template) continue;
      const result = fill(template, { index, seed });
      if (result.status === "filled") {
        return Response.json({
          template: template.id,
          seed,
          letters: result.letters,
          entries: result.entries,
          metrics: result.metrics,
        });
      }
    }
    return Response.json({ error: "no fill found" }, { status: 503 });
  },
};

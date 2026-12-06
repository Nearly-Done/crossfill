import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import tseslint from "typescript-eslint";

import nearlyDone from "../ops/templates/eslint.base.js";

// The shared Nearly Done rules (ops/templates/eslint.base.js) plus the library's one boundary.
export default nearlyDone(
  { js, tseslint, prettier, simpleImportSort },
  {
    files: ["src/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react", "react-dom", "react/*", "postgres", "hono", "node:*"],
              message:
                "crossword is a standalone library: pure TypeScript, no app, React, database, Worker or Node imports.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["bench/**/*.ts"],
    languageOptions: {
      globals: { process: "readonly", console: "readonly", performance: "readonly" },
    },
  },
);

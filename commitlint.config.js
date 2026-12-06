// The shared Nearly Done rules (ops/templates/commitlint.base.js) plus the library's scopes.
import base from "../ops/templates/commitlint.base.js";

export default {
  ...base,
  rules: {
    ...base.rules,
    "scope-enum": [2, "always", ["template", "fill", "bench", "ci", "deps", "deps-dev"]],
  },
};

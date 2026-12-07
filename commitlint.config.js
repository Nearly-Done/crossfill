// Conventional Commits (https://www.conventionalcommits.org). CI checks pull request titles with
// these rules; pull requests are squash-merged, so the title becomes the commit on main.
export default {
  extends: ["@commitlint/config-conventional"],
  ignores: [(message) => message.includes("Signed-off-by: dependabot[bot]")],
  rules: {
    "subject-case": [2, "always", "lower-case"],
    "header-max-length": [2, "always", 72],
    "body-max-line-length": [2, "always", 100],
    "scope-enum": [
      1,
      "always",
      [
        "template",
        "fill",
        "index",
        "rng",
        "bench",
        "examples",
        "docs",
        "ci",
        "deps",
        "deps-dev",
        "release",
      ],
    ],
  },
};

import { defineConfig } from "lint-staged/config";

export default defineConfig({
  "*.{js,ts,tsx}": [
    "oxlint --fix --no-error-on-unmatched-pattern",
    "oxfmt --no-error-on-unmatched-pattern",
  ],
  "!(*.{js,ts,tsx})": "oxfmt --no-error-on-unmatched-pattern",
});

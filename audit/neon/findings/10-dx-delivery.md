# Lane 10: Developer Experience, Delivery Infrastructure & Contributor Readiness

## Scope & Methodology

- **Areas inspected:** `.github/workflows/ci.yml`, `.github/workflows/publish-release.yml`, `.github/dependabot.yml`, `netlify.toml`, `package.json`, `.husky/pre-commit`, `lint-staged.config.ts`, `.mcp.json`, `.vscode/*`, `.gitignore`, `project.inlang/*`, `README.md`, `AGENTS.md`, `docs/architecture.md`, `oxlint.config.ts`, `oxfmt.config.ts`, `tsconfig*.json`, `playwright.config.ts`.
- **Proportionality context:** Single-maintainer open-source MIT project (`README.md:114` notes limited capacity for external PRs). Do **not** recommend enterprise process bloat (`CODEOWNERS`, PR templates, stale bots, multi-job CI matrices).

## Verdict & Strong DX Practices to Retain

DX, toolchain speed, and documentation accuracy are **exemplary**:

- **Zero-drift documentation (`Verified`):** 0 broken links, 0 broken internal anchors, and 21/21 cited code symbols match implementation across `README.md`, `AGENTS.md`, and `docs/architecture.md`. The 3-file reading guide (`README.md:102-110`) and domain glossary (`docs/architecture.md:333-411`) give outstanding onboarding clarity.
- **Fast, strict local & CI guardrails (`Verified`):** `oxfmt` (48ms), `oxlint` type-aware (1.4s), `tsc` (3s total across 3 project references), `.vscode/settings.json` aligned with Oxlint MUI subpath rules, privacy-respecting Chrome DevTools MCP flags in `.mcp.json`.
- **Sound release-branch architecture (`Verified`):** `publish-release.yml` skips prereleases, avoids raw shell interpolation (`env: TAG`), dereferences annotated tags via `commits/$TAG`, and enforces fast-forward-only promotion to `release` (saving Netlify deploy credits while supporting clean Netlify rollbacks).

---

## Detailed Findings

### L10-01 — Offline-breaking, unverified CDN plugin fetches in `project.inlang/settings.json`

- **Lane:** Lane 10 (DX, delivery infrastructure & contributor readiness)
- **Status:** **Confirmed (P1)** — Full details, evidence from `@inlang/sdk`, and remediation tracked in **`L4-01`** (and cross-referenced in `L9-01`).

---

### L10-02 — `publish-release.yml` promotes tags to production without verifying CI passed or `package.json` version parity

- **Lane:** Lane 10 (DX, delivery infrastructure & contributor readiness)
- **Affected scope:** `.github/workflows/publish-release.yml`, production Netlify deploys on `release`.
- **Source locations:** `.github/workflows/publish-release.yml:15-27`; `package.json:3`; `src/app/settings/settings-drawer.tsx:16, 76`; `README.md:89`.
- **Evidence & explanation:** `Verified`. Publishing any non-prerelease GitHub Release immediately fast-forwards `release` (triggering live production Netlify deploy) without verifying:
  1. That the `CI` workflow (`ci.yml`) completed with `conclusion == "success"` for `$sha` (tagging before CI finishes or tagging a failing commit ships directly to production).
  2. That `$TAG` matches `v$(package.json .version)` (even though `SettingsDrawer` renders `package.json`'s `version` in Settings → About and releases follow a manual 3-step bump → tag → publish workflow).
- **Root cause:** Minimal initial release automation without pre-promotion guards.
- **High-consequence:** Yes (production deployment gate for live AAC users).
- **Should this be fixed?** Yes — ~10 lines of `gh api` assertions in `publish-release.yml`.
- **Action:** Improve
- **Target state:** Before `PATCH git/refs/heads/release`, verify (1) `package.json` at `$sha` has `version` matching `${TAG#v}`, and (2) `repos/$GITHUB_REPOSITORY/actions/workflows/ci.yml/runs?head_sha=$sha&status=completed` has a successful run (and URL-encode `$TAG` when querying `commits/$TAG`).
- **Alternatives & trade-offs:** Adds ~2s to release publication and zero ongoing maintenance.
- **Impact:** Prevents accidental production deploy of untested commits or version-mismatched releases.
- **Blast radius:** Local (`.github/workflows/publish-release.yml` — requires maintainer approval).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Maintainer approval for CI/CD workflow change.
- **Required verification before implementation:** Dry-run the two `gh api` queries against current `v1.33.0` (`aeb0a01b`) to verify exact JSON paths before merging.
- **Success criteria:** Publishing a tag with mismatched `package.json` version or failing/missing CI fails before updating `release`.
- **Adversarial review status:** **Confirmed**.

---

### L10-03 — `netlify.toml` omits `[build] command` and `publish` — production build config lives only in Netlify UI

- **Lane:** Lane 10 (DX, delivery infrastructure & contributor readiness)
- **Affected scope:** `netlify.toml`.
- **Source locations:** `netlify.toml:1-27`.
- **Evidence & explanation:** `Verified`. `netlify.toml` declares `[build.environment] NODE_VERSION = "24"`, SPA `[[redirects]]`, and `[[headers]]`, but omits `[build] command = "npm run build"` and `publish = "dist"`. If UI settings drift (e.g., `vite build` without `paraglide:compile && tsc -b`) or a site is recreated, production builds silently diverge from git.
- **Root cause:** Initial setup configured build command/publish directory in the Netlify web dashboard.
- **High-consequence:** No (configuration drift risk).
- **Should this be fixed?** Yes — 3 lines in `netlify.toml`.
- **Action:** Introduce
- **Target state:** Add `[build]\ncommand = "npm run build"\npublish = "dist"` to `netlify.toml`.
- **Alternatives & trade-offs:** None (note production branch `release` remains UI-configured as Netlify doesn't expose it in `netlify.toml`).
- **Impact:** Makes deploy build configuration version-controlled and reproducible.
- **Blast radius:** Local (`netlify.toml` — requires maintainer approval).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Confirm Netlify UI currently runs `npm run build` and publishes `dist`.
- **Required verification before implementation:** Verify PR Netlify Deploy Preview succeeds cleanly with the added `[build]` block.
- **Success criteria:** Deploy preview builds via `npm run build` and serves `dist/` with headers/redirects intact.
- **Adversarial review status:** **Confirmed**.

---

### L10-04 — CI installs Playwright browsers before 1.5s static checks and uploads `test-results/.last-run.json` on every passing run

- **Lane:** Lane 10 (DX, delivery infrastructure & contributor readiness)
- **Affected scope:** `.github/workflows/ci.yml`.
- **Source locations:** `.github/workflows/ci.yml:34-62`; `test-results/.last-run.json`.
- **Evidence & explanation:** `Verified`.
  1. Line 35 runs `npx playwright install --with-deps chromium webkit` (apt deps + 2 browser binaries, ~1–2+ min) **before** `npm run format:check` (48ms) and `npm run lint` (1.4s). Any formatting or lint typo pays the full browser-install penalty before failing.
  2. Line 56 uses `if: ${{ !cancelled() }}` for `actions/upload-artifact@v7` on `test-results/`. Because Playwright always writes `test-results/.last-run.json` even on passing runs, `if-no-files-found: ignore` never skips upload — every green CI run uploads an unnecessary artifact.
- **Root cause:** Linear workflow ordering and overly broad upload condition.
- **High-consequence:** No.
- **Should this be fixed?** Yes — 5-line reorder/edit with immediate CI speedup on failing PRs.
- **Action:** Improve
- **Target state:** Run `npm run format:check` and `npm run lint` immediately after `npm ci` (before `npx playwright install --with-deps chromium webkit`), and change line 56 to `if: ${{ failure() }}`.
- **Alternatives & trade-offs:** Keep single-job simplicity (do not split into complex multi-job matrices unless runtime grows significantly).
- **Impact:** Fails fast in ~15s instead of ~2+ min on lint/format mistakes; eliminates noisy green-run artifact uploads.
- **Blast radius:** Local (`.github/workflows/ci.yml` — requires maintainer approval).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Maintainer approval for CI config change.
- **Required verification before implementation:** Verify on a PR that `format:check` and `lint` run cleanly right after `npm ci` (note `prepare` runs `paraglide:compile` during `npm ci`, so `src/paraglide/` already exists!).
- **Success criteria:** Fast static checks run before Playwright install; artifacts upload only on failure.
- **Adversarial review status:** **Confirmed**.

---

## Compact P3 & Skip Summary Table

| ID         | Item                                                                                                                                                                                  | Source                                                                             | Action     | Priority | Notes                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------- | -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **L10-05** | Pin `.mcp.json` MCP packages to exact semver (currently floating `@latest` with `npx -y`) & SHA-pin GitHub Actions in `ci.yml` (Dependabot already updates `github-actions` weekly!)  | `.mcp.json:6, 13`, `.github/workflows/ci.yml:23, 26, 57`, `.github/dependabot.yml` | Improve    | P3       | Low-effort supply-chain hygiene with zero extra maintenance (Dependabot updates SHA pins automatically).                     |
| **L10-06** | Add a lightweight (~20ms) automated Vitest check verifying 35-locale key/placeholder parity across `messages/*.json` vs `messages/en.json` & `project.inlang/settings.json`           | `messages/*.json`, `project.inlang/settings.json`                                  | Introduce  | P3       | Currently 100% parity by manual discipline; automates regression protection cleanly offline.                                 |
| **L10-07** | Update `README.md:83` & `AGENTS.md:25` `npx playwright install --with-deps` → append `chromium webkit` (matching `ci.yml:35`, avoiding ~300 MB unused Firefox download after `#1281`) | `README.md:83`, `AGENTS.md:25`, `ci.yml:35`                                        | Improve    | P3       | Accurate onboarding command.                                                                                                 |
| **L10-08** | Broaden `lint-staged.config.ts:4` from `*.{ts,tsx}` to `*.{js,ts,tsx}` (covers `public/theme-init.js`) & add `e2e/**/*.ts` Node-env override in `oxlint.config.ts`                    | `lint-staged.config.ts:4`, `oxlint.config.ts`                                      | Improve    | P3       | Keeps pre-commit and E2E lint environments aligned with CI.                                                                  |
| **L10-09** | Dependabot omitting `npm` ecosystem                                                                                                                                                   | `.github/dependabot.yml`                                                           | **Retain** | **Skip** | Reasonable for a single maintainer doing intentional batched upgrades (`#1413`, `#1402`) rather than noisy weekly PR storms. |

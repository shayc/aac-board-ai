# Engineering Baseline & Reconnaissance Report

Audit date: 2026-12-08  
Repository: `/Users/shayc/code/aac-board-ai` (`aac-board-ai` v1.33.0)

---

## 1. Initial Repository State (Verified)

- **HEAD commit:** `aeb0a01ba6446c08dcaff6f08b3f3f0e0e163029` (`chore: bump version to 1.33.0 (#1422)`, committed `2026-12-03 19:01:53 +0200`)
- **Active branch:** `main`
- **Tracked modifications:** None (`git status --porcelain=v1 -uall` returned empty output)
- **Untracked files:** None (`./audit/` did not pre-exist)
- **Pre-existing gitignored directories / local caches observed before audit:**
  - `dist/` (mtime `2026-12-03 22:39:42`), `coverage/` (`2026-12-02 11:46:24`), `test-results/` (`2026-12-03 22:40:11`, `.last-run.json` status `passed`), `.vitest/` (`2026-11-11 01:34:56`), `src/paraglide/` (`2026-11-04 13:57:32`), `project.inlang/cache/` (`2026-10-30 22:35:53`), `node_modules/.tmp/` (`2026-11-12 13:56:52`), and `.claude/worktrees/` (5 git worktrees, gitignored and excluded from audit scope).
- **Local audit runtime:** macOS, Node `v26.13.0`, npm `11.20.0` (note: `package.json` requires `node >=24`; CI and Netlify pin Node `24`).

---

## 2. Verified Project Context

### Purpose, domain, and operational criticality

- **Domain:** Free, device-local Augmentative and Alternative Communication (AAC) Progressive Web App (`https://aacboard.app`) for people who cannot rely on speech (e.g., autistic people, people with cerebral palsy, ALS, or aphasia).
- **Operational criticality:** **High for end-user reliability and accessibility**, despite having no backend or multi-tenant infrastructure. Users rely on the app to communicate in real time, offline, often via touch, keyboard, or 1-/2-switch scanning. A broken build, broken offline load, data loss in IndexedDB, broken switch scanning, or speech/playback failure directly impairs a user's ability to communicate.
- **Core invariants** (verified in `docs/architecture.md` and enforced via Oxlint/tests):
  1. Core communication never depends on built-in AI or the network.
  2. No backend, accounts, telemetry, analytics, or tracking; all boards, settings, and message drafts stay on-device.
  3. One-way feature dependencies: `app` → `board` → `library` (barrel only) → `shared` (leaf).
  4. Only `src/features/library/storage/` (and `src/features/library/testing/db.ts`) touches `idb` / `indexedDB`; only `src/features/board/suggestions/` and `src/features/library/translation/` import `@shayc/react-built-in-ai`.
  5. Stored boards retain OBF structure; runtime `Board` is derived on read (`obfToBoard`).
- **Maturity & contributor model:** 14 months old (first commit `2025-10-08`, 1,742 commits on `main`, v1.33.0), single primary maintainer (Shay Cojocaru; 1,856 commits across all refs, plus 3 Dependabot commits). Also maintains the two first-party-ecosystem libraries `@shayc/open-board-format` (v2.0.0) and `@shayc/react-built-in-ai` (v0.12.1).
- **Deployment & platform target:** Static SPA + PWA deployed via Netlify from the `release` branch (fast-forwarded by `.github/workflows/publish-release.yml` on GitHub Release publication; PRs get Netlify deploy previews). Target browsers: current Chrome, Edge, Firefox, Safari (Baseline Newly available); built-in AI features target supported desktop browsers (Chrome/Edge).

### Repository topology & first-party vs generated/vendored classification

- **First-party maintained source:**
  - `src/` (excluding `src/paraglide/`): 175 production TS/TSX files (12,453 LOC), 100 colocated Vitest browser test files (19,383 LOC), 24 test helper files (960 LOC)
  - `e2e/`: 2 Playwright PWA E2E spec files (145 LOC)
  - `public/theme-init.js`: 10-line pre-paint theme script (externalized for CSP `script-src 'self'`)
  - `messages/`: 35 Paraglide JSON locale catalogs (134 keys each; 0 missing, 0 extra, 0 empty keys)
  - Root configs & CI: `vite.config.ts`, `oxlint.config.ts`, `oxfmt.config.ts`, `lint-staged.config.ts`, `playwright.config.ts`, `tsconfig*.json`, `netlify.toml`, `project.inlang/paraglide.config.ts`, `project.inlang/settings.json`, `.github/workflows/*`, `.github/dependabot.yml`, `.husky/pre-commit`, `.mcp.json`, `.vscode/*`, `docs/architecture.md`, `AGENTS.md`, `README.md`
- **Bundled static assets:** `public/boards/` (`first-words.obz` ~50 KB precached in SW; `quick-core-24.obz` ~3.73 MB and `quick-core-60.obz` ~14.20 MB downloadable from catalog), PWA icons/screenshots (`public/*.png`, `public/board.svg`), `docs/demo.gif`, test fixtures (`src/features/library/testing/sample-boards/lots-of-stuff.{obf,obz}`).
- **Generated / gitignored (excluded from first-party LOC):** `src/paraglide/` (Paraglide compiled message modules), `dist/`, `coverage/`, `test-results/`, `.vitest/`, `node_modules/`, `project.inlang/cache/`, `.claude/worktrees/`.

---

## 3. Baseline Verification & Execution Metrics (Verified)

All commands were executed in strictly read-only mode (build, coverage, and Playwright outputs directed to `/tmp/aac-audit-*` and removed afterward; workspace directory mtimes and `git status` verified unchanged).

| Check                                               | Command executed                                                                                       | Result                                                 | Wall time                     | Notes                                                         |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ | ----------------------------- | ------------------------------------------------------------- |
| Format check                                        | `npm run format:check` (`oxfmt --check`)                                                               | **PASS** (0 issues)                                    | 0.25s (48ms tool)             | 360 files checked                                             |
| Lint (type-aware)                                   | `npm run lint` (`oxlint`)                                                                              | **PASS** (0 errors, 0 warnings)                        | 1.65s (1.4s tool)             | 308 files, 211 rules, `typeAware: true`, `denyWarnings: true` |
| Typecheck (app)                                     | `npx tsc -p tsconfig.app.json --noEmit --incremental false`                                            | **PASS** (0 errors)                                    | 1.95s                         | TypeScript `7.0.2`                                            |
| Typecheck (node)                                    | `npx tsc -p tsconfig.node.json --noEmit --incremental false`                                           | **PASS** (0 errors)                                    | 0.55s                         | Root config files                                             |
| Typecheck (e2e)                                     | `npx tsc -p tsconfig.e2e.json --noEmit --incremental false`                                            | **PASS** (0 errors)                                    | 0.46s                         | `e2e/` + `playwright.config.ts`                               |
| Unit/Component/Integration (Chromium + V8 coverage) | `npx vitest run --coverage --browser chromium --coverage.reportsDirectory /tmp/aac-audit-coverage ...` | **PASS** (100 files, 1,159 tests; 0 failed, 0 skipped) | 23.90s (22.61s Vitest)        | Stmts 98.28%, Branches 94.50%, Funcs 98.65%, Lines 98.20%     |
| Unit/Component/Integration (WebKit)                 | `npx vitest run --browser webkit`                                                                      | **PASS** (100 files, 1,159 tests; 0 failed, 0 skipped) | 34.22s (32.67s Vitest)        | Cross-browser parity verified                                 |
| Production build                                    | `npx vite build --outDir /tmp/aac-audit-dist`                                                          | **PASS**                                               | 2.01s (787ms Vite + 75ms PWA) | 2,141 modules, 16 SW precache entries (1,241.32 KiB)          |
| Offline PWA E2E                                     | `npx playwright test --output /tmp/aac-audit-pw-results`                                               | **PASS** (5/5 tests)                                   | 6.97s (6.4s Playwright)       | Chromium against `vite preview` of `dist/`                    |
| Security audit                                      | `npm audit --json`                                                                                     | **PASS** (0 vulnerabilities)                           | ~2s                           | Verified `2026-12-08` against npm registry                    |

### Static code signals (first-party `src/` & `e2e/`, excluding `src/paraglide/`)

- Skipped / `.only` / `.todo` tests: **0**
- Lint disable directives (`oxlint-disable`, `eslint-disable`): **0**
- TypeScript suppression comments (`@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`): **0**
- `TODO` / `FIXME` / `HACK` / `XXX` markers: **0**
- Non-null assertions (`!.`) in production code: **0**
- Runtime type assertions (`as ...`, excluding `as const` and import aliases) in production code + E2E: **6** (`board-selector.tsx:210`, `use-board-shortcut-labels.ts:45`, `merge-sx.ts:15-16`, `use-translate.ts:28`, `theme.ts:72`, `e2e/pwa-manifest.spec.ts:19`).

---

## 4. Artifact & Bundle Sizes (Verified from `dist/` & fresh build)

| Artifact                       |            Raw |         Gzip |       Brotli | Precache / Eager load?                        |
| ------------------------------ | -------------: | -----------: | -----------: | --------------------------------------------- |
| `assets/mui-*.js`              |       395.9 KB |     120.6 KB |      99.7 KB | Precached + `modulepreload`                   |
| `assets/messages-*.js`         |       227.3 KB |      70.3 KB |      53.1 KB | Precached + `modulepreload` (all 35 locales!) |
| `assets/react-*.js`            |       218.4 KB |      67.4 KB |      58.0 KB | Precached + `modulepreload`                   |
| `assets/index-*.js`            |       170.5 KB |      59.5 KB |      48.8 KB | Precached + entry script                      |
| `assets/vendor-*.js`           |       131.9 KB |      42.6 KB |      37.7 KB | Precached + `modulepreload`                   |
| `assets/shayc-*.js`            |       124.3 KB |      38.7 KB |      34.1 KB | Precached + `modulepreload`                   |
| `assets/rolldown-runtime-*.js` |         0.6 KB |       0.4 KB |       0.3 KB | Precached + `modulepreload`                   |
| **Total eager JS (7 chunks)**  | **1,268.9 KB** | **399.4 KB** | **331.8 KB** | All loaded eagerly on `/`                     |
| `workbox-*.js` + `sw.js`       |        29.5 KB |       9.8 KB |       8.9 KB | Service worker                                |
| `boards/first-words.obz`       |        49.7 KB |            — |            — | Precached in SW                               |
| `boards/quick-core-24.obz`     |        3.73 MB |            — |            — | On-demand catalog download                    |
| `boards/quick-core-60.obz`     |       14.20 MB |            — |            — | On-demand catalog download                    |

---

## 5. Runtime, Framework & Dependency Baseline (Verified from `package.json` & `package-lock.json`)

### Production dependencies (14)

`react@19.3.1`, `react-dom@19.3.1`, `react-router@8.5.3`, `@mui/material@9.6.0`, `@mui/utils@9.6.0`, `@mui/stylis-plugin-rtl@9.6.0`, `@emotion/react@11.14.0`, `@emotion/styled@11.14.1`, `react-aria@3.53.1` (latest `3.54.0`), `idb@8.0.4`, `mrmime@2.0.1`, `@shayc/open-board-format@2.0.0`, `@shayc/react-built-in-ai@0.12.1`, `zod@4.6.7` (peer dependency of `@shayc/open-board-format`, not directly imported in `src/`).

### Key devDependencies (24)

`typescript@7.0.2`, `vite@8.4.1` (`8.4.2`), `@vitejs/plugin-react@6.3.1`, `oxc-transform-react@0.156.0` (peer dep `>=0.152.0 <0.157.0` of `@vitejs/plugin-react`; latest `0.158.0`), `@unplugin-pwa/vite@0.0.12` (pinned exact; latest `0.0.13`), `magicast@0.5.5` (peer dep of `@unplugin-pwa/vite`), `@inlang/paraglide-js@3.2.2` (`3.5.0`), `vitest@5.1.2`, `@vitest/browser-playwright@5.1.2`, `@vitest/coverage-v8@5.1.2`, `vitest-browser-react@2.3.0`, `@playwright/test@1.65.2`, `axe-core@4.14.1`, `oxlint@1.96.0` (`1.97.0`), `oxlint-tsgolint@7.0.2009`, `oxfmt@0.81.0` (`0.82.0`), `husky@9.1.7`, `lint-staged@17.6.3` (`17.7.0`), `@types/node@24.19.4` (matching Node 24 CI), `@types/dom-chromium-ai@0.0.18`.

---

## 6. Codebase Distribution & Version Control Hotspots (Verified)

### Production size by subsystem

- **Largest subsystems:** `features/board/message` (1,016 LOC, 7 files), `features/library/panel` (813 LOC, 7 files), `features/board/suggestions` (792 LOC, 12 files), `features/library/import` (739 LOC, 9 files), `shared/theme` (660 LOC, 8 files), `features/board/grid` (647 LOC, 5 files), `features/board/tile` (638 LOC, 5 files), `shared/ui` (632 LOC, 12 files), `features/board/scanning` (584 LOC, 7 files), `features/library/storage` (516 LOC, 6 files), `app/routing` (484 LOC, 13 files), `features/library/translation` (454 LOC, 5 files).
- **Largest production files:** `src/shared/theme/theme.ts` (491 LOC), `src/features/library/translation/translate-board-sets.ts` (240 LOC), `src/features/board/message/message-bar.tsx` (229 LOC), `src/features/library/storage/board-set-storage.ts` (220 LOC), `src/features/library/panel/downloadable-board-set-list-item.tsx` (216 LOC), `src/features/board/navigation/board-selector.tsx` (212 LOC), `src/app/onboarding/onboarding-dialog.tsx` (211 LOC), `src/features/board/communication-board.tsx` (205 LOC). File sizes are unusually disciplined across the board.

### Version control hotspots (all-time, 90-day churn, and `fix:` commits)

- **Highest 90-day churn:** `communication-board.tsx` (73), `message-bar.tsx` (45), `theme.ts` (29), `speech-store.ts` (26), `tile.tsx` (26), `board-selector.tsx` (25), `board/index.ts` (25), `backspace-button.tsx` (23), `speech-settings.tsx` (22), `settings-drawer.tsx` (22).
- **Highest `fix:` frequency (all-time):** `communication-board.tsx` (18), `message-bar.tsx` (15), `theme-provider.tsx` (12), `translate-board-sets.ts` (9), `grid.tsx` (9), `speech-settings.tsx` (9), `settings-drawer.tsx` (8), `tile.tsx` (7), `use-message.ts` (7), `backspace-button.tsx` (7).
- **Churn interpretation:** Recent commits show continuous intentional refactoring and UI/accessibility refinement (not firefighting or abandoned legacy areas). Still, `communication-board.tsx`, `message-bar.tsx`, `grid.tsx`, `tile.tsx`, `speech-settings.tsx`, and `translate-board-sets.ts` merit focused inspection as high-interaction surfaces.

---

## 7. HIGH-CONSEQUENCE Code Map

The following modules are tagged **HIGH-CONSEQUENCE** because silent regressions, race conditions, or invalid assumptions directly impact communication availability, user data integrity, security at untrusted input boundaries, or assistive technology usability:

| Area                                            | Key files                                                                                                                                                                                                                                                                          | Consequence / failure mode                                                                                                                                                                                           |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **IndexedDB persistence & schema**              | `src/features/library/storage/{boards-db,board-set-storage,board-content-storage,asset-urls,normalize-asset-path}.ts`                                                                                                                                                              | Permanent loss or unopenable corruption of user-imported AAC boards/assets; schema upgrades currently have no migration path; object URL leaks or premature revocation breaking active messages.                     |
| **Untrusted board import & URL trust boundary** | `src/features/library/import/{import-from-url,board-file-import,board-file-formats,use-launch-handler,use-board-file-drop}.ts`, `src/app/routing/root/root-index-route.ts`, `src/features/library/obf/{obf-to-board,obf-strings,obf-to-board-set-metadata,collect-media-paths}.ts` | Attacker-controlled `?board=` URLs (host confirmation, scheme restriction, redirect blocking, size caps) and untrusted `.obf`/`.obz` archives (zip bombs, malformed paths, CSS/color injection, XSS/CSP boundaries). |
| **OBZ export & data round-trip**                | `src/features/library/export/board-set-export.ts`                                                                                                                                                                                                                                  | Users' only backup/device-transfer mechanism; silent asset drops, corrupt archives, or broken browser downloads destroy backup integrity.                                                                            |
| **Message composition & draft persistence**     | `src/features/board/message/{message,use-message,message-draft}.ts`, `src/features/board/tile/tile-activation.ts`                                                                                                                                                                  | Core AAC composition state machine (grapheme deletion, `:speak`/`:clear`/`:home`/spelling actions, played-state clearing, privacy-sensitive draft clearing after playback, reload survival).                         |
| **Device speech & audio playback**              | `src/shared/playback/{playback-coordinator,outputs/speak,outputs/play-audio}.ts`, `src/features/board/playback/{plan-playback,use-board-playback}.ts`, `src/shared/speech/{resolve-voice,speech-store}.ts`                                                                         | Primary voice output for non-speaking users; stuck playback state, lost audio fallback, wrong speech language, or hung utterance promises silence communication.                                                     |
| **Switch scanning & keyboard accessibility**    | `src/features/board/scanning/{switch-scanner,scan-sequence,scan-targets,use-switch-keys}.ts`, `src/features/board/grid/{grid,grid-key-navigation,use-grid-focus}.ts`, `src/features/board/shortcuts/resolve-board-shortcut.ts`                                                     | Motor-impaired switch users and keyboard-only users cannot reach tiles or get trapped if scanning order, focus management, or modal-cover guards regress.                                                            |
| **PWA offline shell & security headers**        | `vite.config.ts` (`VitePWA`), `netlify.toml`, `index.html`, `public/theme-init.js`                                                                                                                                                                                                 | Offline unavailability strands AAC users without network; CSP or service worker misconfiguration breaks boot, asset loading, or offline deep links.                                                                  |
| **Cross-tab state & preferences persistence**   | `src/shared/stores/{persisted-store,external-store}.ts`, `src/features/library/board-sets/board-sets-store.ts`, `src/features/library/translation/board-translation-coordinator.ts`                                                                                                | Cross-tab races, storage quota exceptions in private mode, or stale refresh overwrites corrupt visible library or drop preferences.                                                                                  |

---

## 8. Specialist Audit Plan (12 Lanes)

All 10 baseline lanes are applicable, plus **2 project-specific lanes** justified by the repository's primary invariants and architectural weight:

1. **Lane 1 (`architecture-boundaries`)**: Architecture, boundaries & abstraction leakage
2. **Lane 2 (`components-state-flows`)**: Components, modules, state & competing execution flows
3. **Lane 3 (`dead-code-quality`)**: Dead code, stale patterns & implementation quality
4. **Lane 4 (`dependencies-tooling`)**: Dependencies, tooling & technology choices
5. **Lane 5 (`testing-strategy`)**: Testing quality, pruning & strategy
6. **Lane 6 (`types-invariants-contracts`)**: Type safety, invariants & software contracts
7. **Lane 7 (`persistence-integrations`)**: Persistence, data integrity & external integrations (IndexedDB, OBF/OBZ, URL import, PWA/SW, Web Speech/Audio, Built-in AI)
8. **Lane 8 (`performance-resources`)**: Performance & resource management (bundle/splitting, React Compiler memoization, IDB access patterns, memory/object URLs, translation concurrency)
9. **Lane 9 (`reliability-security`)**: Reliability, security & engineering footguns (trust boundaries, CSP, CSS/media sanitization, race conditions, error handling, private-mode storage)
10. **Lane 10 (`dx-delivery`)**: Developer experience, delivery infrastructure & contributor readiness (CI/CD, release automation, Dependabot, docs, reproducible builds)
11. **Lane 11 (`accessibility-input`) [Project-Specific Addition]**: Technical accessibility, switch scanning, ARIA grid/focus, color contrast/CSS fallbacks, keyboard/touch input — elevated to a dedicated lane because accessibility is the #1 stated invariant and spans multiple bespoke subsystems.
12. **Lane 12 (`i18n-rtl-ai`) [Project-Specific Addition]**: Internationalization (35 Paraglide locales), RTL/bidi isolation, multi-language speech/board resolution, and on-device Built-in AI architecture (Proofreader/Rewriter/Translator).

---

## 9. Known Baseline Limitations

- Local Node is `v26.13.0` while CI runs Node `24`; no discrepancies observed, but Node 24–specific runtime behavior was not directly re-executed locally.
- Firefox and real Safari/iOS WebKit hardware were not executed (Vitest uses Playwright Chromium + WebKit; Playwright E2E runs Chromium only).
- Built-in AI APIs (`Proofreader`, `Rewriter`, `Translator`) and real OS speech voices cannot be exercised live in headless Playwright without stubs; their behavior was evaluated via source inspection, `@shayc/react-built-in-ai` inspection, and stubbed browser tests.
- Live Netlify production headers/deployments were not queried (strictly local repository inspection).

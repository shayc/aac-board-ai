# Audit Coverage, Limitations & Read-Only Integrity Report

**Repository:** `/Users/shayc/code/aac-board-ai` (`v1.33.0`, commit `aeb0a01b`, branch `main`)  
**Audit Date:** 2026-12-08

---

## 1. Repository Areas Examined

Because first-party production source totals 175 files (12,453 LOC), **near-100% of first-party production source, configuration, CI/CD, and documentation** was directly inspected:

- `src/main.tsx` and all of `src/app/` (`onboarding/`, `routing/`, `settings/`, `shell/`)
- All of `src/features/board/` (`communication-board.tsx`, `aac-symbol.tsx`, `board-control-button.tsx`, `grid/`, `message/`, `navigation/`, `playback/`, `scanning/`, `shortcuts/`, `suggestions/`, `tile/`)
- All of `src/features/library/` (`board-types.ts`, `board-paths.ts`, `index.ts`, `board-sets/`, `catalog/`, `export/`, `import/`, `obf/`, `panel/`, `storage/`, `translation/`)
- All of `src/shared/` (`hooks/`, `language/`, `playback/`, `providers/`, `snackbar/`, `speech/`, `stores/`, `theme/`, `ui/`, `utils/`, `testing/`)
- `e2e/` (`pwa-manifest.spec.ts`, `pwa-offline.spec.ts`), `public/theme-init.js`, `public/boards/*.obz` (unzipped and measured in memory), `index.html`
- All 35 `messages/*.json` catalogs (programmatic parity/plural/interpolation checks + manual inspection of multi-plural and RTL catalogs)
- Root & infrastructure configs: `package.json`, `package-lock.json`, `vite.config.ts`, `oxlint.config.ts`, `oxfmt.config.ts`, `lint-staged.config.ts`, `playwright.config.ts`, `tsconfig*.json`, `netlify.toml`, `project.inlang/*`, `.github/workflows/*`, `.github/dependabot.yml`, `.husky/pre-commit`, `.mcp.json`, `.vscode/*`, `.gitignore`, `README.md`, `AGENTS.md`, `docs/architecture.md`
- Installed third-party internals directly inspected to verify boundary claims: `@shayc/open-board-format@2.0.0`, `@shayc/react-built-in-ai@0.12.1`, `@inlang/sdk` / `@inlang/paraglide-js@3.2.2`, `react-aria@3.53.1`, `@mui/stylis-plugin-rtl@9.6.0`, `@mui/material@9.6.0` (`enhanceHighContrast`, `FocusTrap`), `react-dom@19.3.1`, `react-router@8.5.3`, `fflate@0.8.3`, `rolldown@1.3.4`, `@vite-pwa/workbox-build`, `@vitejs/plugin-react@6.3.1`.
- Tests: Full execution of all 100 Vitest browser test files (Chromium + WebKit) and both Playwright E2E specs; direct source inspection of all 24 test helper files, all 15 largest test files, and targeted failure-mode unit tests across all subsystems.

---

## 2. Specialist Lanes Completed

All **10 baseline lanes** were applicable and completed independently, plus **2 project-specific lanes**:

| #   | Lane File                                         | Status                | Notes                                                                                  |
| --- | ------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------- |
| 1   | `audit/findings/01-architecture-boundaries.md`    | Completed             | Includes full 299-file import graph & Tarjan SCC cycle check                           |
| 2   | `audit/findings/02-components-state-flows.md`     | Completed             | Includes mandatory behavioral diff for `L2-01` consolidation                           |
| 3   | `audit/findings/03-dead-code-quality.md`          | Completed             | Programmatic export/key/icon/asset reachability + workaround audit                     |
| 4   | `audit/findings/04-dependencies-tooling.md`       | Completed             | Bundle attribution, lockfile/license audit, `react-aria`/`mrmime` validation           |
| 5   | `audit/findings/05-testing-strategy.md`           | Completed             | Full Chromium+WebKit+E2E execution, stub audit, V8 branch disambiguation               |
| 6   | `audit/findings/06-types-invariants-contracts.md` | Completed             | All 29 prod catch/error-stopping sites audited against `reportError` invariant         |
| 7   | `audit/findings/07-persistence-integrations.md`   | Completed             | IDB, OBF/OBZ round-trip proofs, SW Workbox, Web Speech/Audio, URL import               |
| 8   | `audit/findings/08-performance-resources.md`      | Completed             | Real `quick-core-60.obz` counts, bundle metrics, compiled React Compiler check         |
| 9   | `audit/findings/09-reliability-security.md`       | Completed             | CSP/headers, `fflate` spoofed-header proof, concurrency races, startup guards          |
| 10  | `audit/findings/10-dx-delivery.md`                | Completed             | CI/release workflows, Netlify, Inlang SDK, zero-drift docs verification                |
| 11  | `audit/findings/11-accessibility-input.md`        | **Added & Completed** | Justified by #1 accessibility invariant & bespoke switch scanner/ARIA grid/input stack |
| 12  | `audit/findings/12-i18n-rtl-ai.md`                | **Added & Completed** | Justified by 35 locales, RTL/bidi architecture, triple-language speech, & Built-in AI  |

**Lanes / areas marked N/A:** Server-side backend persistence, authentication/authorization/RBAC, multi-tenancy, SSRF/SQLi, and cloud IaC/microservices do not apply (zero-backend static client SPA).

---

## 3. Excluded Code & Artifacts

- **Generated / gitignored (excluded from first-party LOC; inspected only where relevant to build/runtime verification):** `src/paraglide/` (Paraglide compiler output), `dist/`, `coverage/`, `test-results/`, `.vitest/`, `node_modules/`, `project.inlang/cache/`.
- **Local git worktrees (excluded):** `.claude/worktrees/` (5 gitignored developer worktrees outside `main` audit scope; untouched).
- **Binary media assets:** `public/*.png`, `public/board.svg`, `docs/demo.gif`, and image/sound blobs inside `public/boards/*.obz` and `src/features/library/testing/sample-boards/` were inspected for metadata/sizes/manifest integrity, not visually reviewed.

---

## 4. Commands & Tools Successfully Executed (Read-Only)

- `npm run format:check` (`oxfmt --check`) — PASS (0.25s)
- `npm run lint` (`oxlint`, type-aware, 211 rules, 308 files) — PASS (1.65s, 0 errors, 0 warnings)
- `npx tsc -p tsconfig.{app,node,e2e}.json --noEmit --incremental false` — PASS (1.95s + 0.55s + 0.46s)
- `npx vitest run --coverage --browser chromium --coverage.reportsDirectory /tmp/aac-audit-coverage ...` — PASS (100 files, 1,159 tests, 23.90s; 98.28% stmts / 94.50% branches / 98.65% funcs / 98.20% lines)
- `npx vitest run --browser webkit` — PASS (100 files, 1,159 tests, 34.22s)
- `npx vite build --outDir /tmp/aac-audit-dist` — PASS (2.01s; 2,141 modules; 16 precache entries)
- `npx playwright test --output /tmp/aac-audit-pw-results` — PASS (5/5 tests, 6.97s)
- `npm audit --json` & `npm outdated --json` — PASS (0 vulnerabilities; verified `2026-12-08`)
- Read-only Node runtime verification scripts against installed `@mui/stylis-plugin-rtl`, `react-router`, `@shayc/open-board-format`, `fflate`, V8 `Intl.DisplayNames` / `localeCompare`, and `dist/assets/` bundle & React Compiler slots. All temporary `/tmp/aac-audit-*` directories were deleted immediately after extraction.

---

## 5. Evidence Limitations, Blind Spots & Human-Context Needs

1. **Physical-device TTS, Audio & Assistive Technology testing:** Headless Playwright has no real OS/cloud speech synthesizer, iOS Safari hardware autoplay gate, physical switch hardware, VoiceOver/NVDA/JAWS screen-reader engine, or Windows Contrast Themes desktop compositor. Accordingly, Chrome's 15s cloud-TTS cutoff (`UNR-01`), same-tick `cancel()`→`speak()` drop (`UNR-01`), and iOS Safari multi-step `HTMLAudioElement` autoplay (`UNR-02`) remain **Unresolved — additional hardware evidence required** in `./audit/refuted.md`.
2. **Firefox runtime not executed locally:** Playwright runs Chromium and WebKit (matching CI); Firefox-specific behavior was assessed statically.
3. **Node 24 vs local Node 26:** Local audit runtime is Node `v26.13.0` while CI and Netlify run Node `24`. No discrepancies were observed, though Node 24–specific runtime edge cases were not directly re-executed.
4. **Live external services & IDE extensions not queried:** Live Netlify dashboard build settings/deploy headers, GitHub repo Dependabot security-alert settings, live Chrome Built-in AI model downloads, and the VS Code Sherlock extension (`UNR-04`) were not inspected live (strictly local read-only audit).
5. **Playwright Linux WebKit SW support (`UNR-03`):** Needs one CI trial run on `ubuntu-latest` before adding WebKit to `e2e/pwa-offline.spec.ts`.
6. **Areas requiring maintainer / domain-owner decisions (`./audit/safety-net.md` §2):** `DEC-01` (`L11-01` switch scanning vs keyboard `AppHeader` access), `DEC-02` (`L12-07` locale-less OBF board translation), `DEC-03` (`L7-03` `localService` default voice ranking), `DEC-04` (`L12-03` board-translation activation button UX & 35-locale strings), `DEC-05` (`L2-05`/`L8-05` deleted set's live `MessageBar` media), and `DEC-06` (Track B infra/dependency changes).

---

## 6. Final Read-Only Integrity Check (Verified)

Compared against Phase 1 initial repository state (`./audit/baseline.md` §1):

- **HEAD commit:** `aeb0a01ba6446c08dcaff6f08b3f3f0e0e163029` — **Unchanged**
- **Active branch:** `main` — **Unchanged**
- **Pre-existing tracked files modified:** **0** (`git status --porcelain=v1 -uall` shows only `?? audit/...`)
- **Pre-existing untracked files modified or removed:** **0** (none existed initially)
- **Unintended artifacts created outside `./audit/`:** **0** (all temporary `/tmp/aac-audit-*` outputs cleaned up)
- **Pre-existing gitignored directory mtimes (`stat` verified unchanged to the second):**
  - `dist`: `Dec  3 22:39:42 2026`
  - `coverage`: `Dec  2 11:46:24 2026`
  - `test-results`: `Dec  3 22:40:11 2026`
  - `.vitest`: `Nov 11 01:34:56 2026`
  - `src/paraglide`: `Nov  4 13:57:32 2026`
  - `project.inlang/cache`: `Oct 30 22:35:53 2026`
  - `node_modules/.tmp`: `Nov 12 13:56:52 2026`
- **Commits / branch switches / package installs performed:** **0**

---

## 7. Explicit Assessment of Audit Completeness

**Completeness: High (Comprehensive across all static, build, bundle, test, and runtime-verifiable dimensions; bounded only by physical-device AT/TTS hardware and live Netlify/VS Code extension environments documented in §5).** All 12 specialist lanes, Phase 3 adversarial verification (including direct runtime proofs of critical findings), and all 7 deliverable sets under `./audit/` are complete and cross-referenced.

# Lane 5: Testing Quality, Pruning & Strategy

## Scope & Methodology

- **Areas inspected:** All 100 colocated Vitest browser test files (1,159 tests, 19,383 LOC), all 24 test helper files (960 LOC), 2 Playwright E2E spec files (5 tests, 145 LOC), `vite.config.ts`, `playwright.config.ts`, `oxlint.config.ts`, and per-file V8 coverage (`98.28%` stmts, `94.50%` branches, `98.65%` funcs, `98.20%` lines).
- **Methods:** Executed full Chromium+coverage, WebKit, and Playwright E2E suites; audited every test helper/stub for leaks and defect masking; audited largest test files for redundancy/brittleness; disambiguated low-branch V8 files; cross-checked high-consequence failure modes.

## Verdict & Testing Strengths to Retain

This is an **exceptionally strong test architecture**: real Chromium + WebKit execution via Vitest browser mode, Oxlint-banned module mocking (`vitest/no-restricted-vi-methods`), strict `axe-core` auditing (`target-size` enabled, failing on unreviewed `incomplete` and stale `reviewedIncomplete`), real-pixel `OffscreenCanvas` WCAG contrast tests, real IndexedDB + OBF/OBZ fixtures, `collectReportedErrors()`, and high-signal contract tests (`resolve-board-shortcut.test.ts:150-165`, `suggestion-settings.test.tsx:90`, `playback-provider.test.tsx:320-362`, `message.test.ts:140-179`).

**False-positive coverage disambiguation (`Verified`):** Do **not** write tests to chase V8 branch percentages in `src/features/board/suggestions/use-message-suggestions.ts` (40.0% branch) or `suggestion-status-notice.tsx` (75.0% branch) — the uncovered branches are React Compiler memoization cache checks and unreachable `assertNever`, not missing behavioral tests.

---

## Detailed Findings

### L5-01 — `stubVoices()` leaks fake voice objects into `voicesByLanguageStore` across tests, and Vitest browser lacks pinned `locale: "en-US"`

- **Lane:** Lane 5 (Testing quality, pruning & strategy) — _Cross-references: L1-06_
- **Affected scope:** `src/shared/testing/stub-speech.ts`, `src/shared/testing/setup.ts`, `src/shared/testing/render-in-color-mode.tsx`, `vite.config.ts:148-153`.
- **Source locations:** `src/shared/testing/stub-speech.ts:75-84`; `src/app/settings/speech-settings.test.tsx:140, 191-192`; `src/shared/testing/setup.ts:12-22`; `src/shared/testing/render-in-color-mode.tsx:30`; `vite.config.ts:148-153`.
- **Evidence & explanation:** `Verified`.
  1. `stubVoices()` spies on `speechSynthesis.getVoices` and dispatches `"voiceschanged"`, writing plain fake objects into module-scoped `voicesByLanguageStore`. When Vitest restores mocks (`restoreMocks: true`), `"voiceschanged"` is **not** re-dispatched and `setup.ts` only resets _persisted_ stores. **Smoking gun (`Verified` in `speech-settings.test.tsx:191-192`):** The final test manually calls `stubVoices([])` before clicking "Preview voice" solely so the fake voice leaked from line 140 does not crash native `utterance.voice = voice` (`TypeError`), while lines 153 and 179 run with the leaked `fa-IR` voice.
  2. `vite.config.ts:148-153` does not pin Playwright browser `locale: "en-US"` (unlike `playwright.config.ts:13`). Only 3 of 100 test files explicitly call `setCommunicationLanguage(DEFAULT_LANGUAGE)`; running `npm test` on a developer machine whose OS/browser locale is any of the other 34 Paraglide locales fails English UI label assertions.
  3. `renderInColorMode()` (`render-in-color-mode.tsx:30`) sets `<html class="dark">` without resetting `document.documentElement.className`, `lang`, or `dir` in `setup.ts`.
- **Root cause:** Non-persisted module singletons and global DOM/browser state were omitted from test teardown hygiene.
- **High-consequence:** No (test determinism & reliability).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Register `onTestFinished(() => { spy.mockRestore(); speechSynthesis.dispatchEvent(new Event("voiceschanged")); })` in `stubVoices()` (removing the manual `stubVoices([])` hack at `speech-settings.test.tsx:192`); pin `locale: "en-US"` in Vitest browser config (or stub `navigator.languages` in `setup.ts`); reset `document.documentElement.className = ""` in `setup.ts`.
- **Alternatives & trade-offs:** None — small, clean test-hygiene fixes.
- **Impact:** Eliminates order-dependent test pollution and non-English host locale failures.
- **Blast radius:** Module (test setup helpers + `vite.config.ts`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Maintainer approval if pinning `locale` in `vite.config.ts` (alternatively stub `navigator.languages` in `setup.ts` without touching `vite.config.ts`).
- **Required verification before implementation:** Run `npm test` in Chromium and WebKit; verify reordering tests in `speech-settings.test.tsx` passes without manual `stubVoices([])`.
- **Success criteria:** Zero leaked voices across tests; `npm test` passes cleanly regardless of host OS locale.
- **Adversarial review status:** **Confirmed** (`speech-settings.test.tsx:140, 191-192` directly inspected).

---

### L5-02 — Defect-masking stubs (`stubSpeech`, `stubAudio`, `captureSavedFile`, `stubBuiltInAI`) and a tautological playback language test

- **Lane:** Lane 5 (Testing quality, pruning & strategy) — _Cross-references: L7-03, L7-04, L9-05_
- **Affected scope:** `src/shared/testing/stub-speech.ts`, `src/shared/testing/stub-audio.ts`, `src/shared/testing/stub-built-in-ai.ts`, `src/features/library/panel/board-set-library.test.tsx`, `src/features/board/playback/plan-playback.test.ts`.
- **Source locations:** `src/shared/testing/stub-speech.ts:12-14` vs `src/shared/playback/outputs/speak.ts:55-62`; `src/features/board/playback/plan-playback.test.ts:146-163`; `src/shared/testing/stub-audio.ts:7-22`; `src/shared/testing/stub-built-in-ai.ts:26-74`; `src/features/library/panel/board-set-library.test.tsx:477-494`.
- **Evidence & explanation:** `Verified`.
  1. **`stubSpeech().cancel` masks a real abort-ordering bug in `speak.ts:55-62`:** `speak.ts` calls `synthesis.cancel()` _before_ `finish()` detaches `fail`. When a real engine dispatches `SpeechSynthesisErrorEvent("error", { error: "canceled" })` synchronously inside `cancel()`, `fail()` runs first and rejects `speak()`. `stubSpeech().cancel` is a bare no-op (`mockReturnValue(undefined)`), completely hiding this bug.
  2. **Tautological test (`plan-playback.test.ts:146-163`):** `"gives a sound part's fallback text the part's language"` passes `part.language: "en"` **and** `defaultLanguage: "en"`, asserting `language: "en"` — passes even if `part.language` is deleted!
  3. **`captureSavedFile` masks synchronous `URL.revokeObjectURL` (`board-set-library.test.tsx:477-494`):** Spies on `HTMLAnchorElement.prototype.click` and starts `fetch(this.href)` synchronously _inside_ `click()` before line 42's `URL.revokeObjectURL(url)` runs.
  4. **`stubBuiltInAI` ignores `options?.signal` and `options?.monitor`**, so omitting `{ signal }` in `translate()`/`proofread()`/`rewrite()` or download progress handling goes undetected. `stubAudio().pause` is a no-op that never rejects pending `play()` like real browsers.
- **Root cause:** Overly optimistic platform stubs + copy-paste test input (`"en"`/`"en"`).
- **High-consequence:** Yes (speech playback and export backup tests).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Fix `plan-playback.test.ts:146-163` to pass `part.language: "es"` vs `defaultLanguage: "en"` (plus an `undefined` fallback case); teach `stubSpeech().cancel` to dispatch `"canceled"` error on active utterances (paired with fixing `speak.ts:58-59`); teach `stubBuiltInAI` to honor `signal` and `monitor`; verify real OBZ export via Playwright E2E `waitForEvent("download")` (`L5-04`).
- **Alternatives & trade-offs:** Keep stubs lightweight — do not turn stubs into complex browser emulators; model only the specific contract edge cases (`cancel` error dispatch, `signal` abort, `monitor` progress).
- **Impact:** Closes real blind spots in speech and AI integration tests.
- **Blast radius:** Module (test helpers + 2 test files).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Fix `speak.ts:58-59` (`L7-03`) alongside updating `stubSpeech().cancel`.
- **Required verification before implementation:** Confirm updated `stubSpeech` fails against unpatched `speak.ts` and passes against patched `speak.ts`.
- **Success criteria:** Tautological test catches mutation of `part.language`; `stubSpeech` catches cancel-before-detach ordering bugs.
- **Adversarial review status:** **Confirmed** (`plan-playback.test.ts:146-163` and `speak.ts:55-62` directly verified).

---

### L5-03 — High-consequence unit/integration coverage gaps in persistence, storage, error handling, and platform shortcuts

- **Lane:** Lane 5 (Testing quality, pruning & strategy) — _Cross-references: L1-01, L6-01, L6-02, L7-01, L7-04, L7-06, L9-02, L9-04_
- **Affected scope:** `boards-db.test.ts`, `board-sets-store.test.ts`, `asset-urls.test.ts`, `board-set-export.test.ts`, `persisted-store.test.ts`, `import-from-url.test.ts`, `board-file-import.test.ts`, `locale.test.ts`, `use-board-shortcut-labels.test.ts`.
- **Source locations:** `src/features/library/storage/boards-db.ts:52-55, 71-81, 100-118`; `src/features/library/board-sets/board-sets-store.ts:32-54`; `src/features/library/storage/asset-urls.ts:17-55`; `src/features/library/export/board-set-export.ts`; `src/shared/stores/persisted-store.ts:15-38`; `src/features/board/shortcuts/use-board-shortcut-labels.ts:13-48`.
- **Evidence & explanation:** `Verified` (via per-file coverage & test inspection). Despite 98.3% aggregate statement coverage, concrete high-consequence failure modes have zero test protection:
  1. `boards-db.test.ts` (34 LOC, 2 tests): No test for `blocking()`, `terminated()` reconnection (common on iOS WebKit under memory pressure), or recovery after transient `openDB` failure.
  2. `board-sets-store.test.ts`: Never tests _receiving_ a cross-tab `BroadcastChannel("board-sets-sync")` message (`L52-54` uncovered) or out-of-order concurrent `refreshBoardSets()`.
  3. `asset-urls.test.ts`: No test for `deleteBoardSet` racing an in-flight `getAssetURL`.
  4. `board-set-export.test.ts`: Re-import test (`L42-56`) asserts only board IDs, not asset bytes (images + sounds), sound path fallback, translations, or cross-board colliding media IDs.
  5. `persisted-store.test.ts`: Never tests `localStorage.getItem`/`setItem` throwing `SecurityError`/`QuotaExceededError` while keeping in-memory state functional.
  6. `use-board-shortcut-labels.test.ts` (18 LOC): Never invokes `useBoardShortcutLabels()`, leaving Apple vs non-Apple branches untested on opposite OSes (51.6% stmts).
  7. `import-from-url.test.ts` / `board-file-import.test.ts` / `locale.test.ts`: Missing tests for lying `Content-Length`, mid-stream abort leaving IDB clean, `255`-char collision suffix / emoji surrogate / `".."` IDs, and malformed BCP-47 locales (`"en_US"`, `""`, `"???"`).
- **Root cause:** High aggregate coverage created a false sense of completeness around rare/platform-error branches.
- **High-consequence:** Yes (protects core persistence, backup, and import trust boundaries).
- **Should this be fixed?** Yes — add targeted characterization/regression tests alongside the fixes in the roadmap.
- **Action:** Introduce
- **Target state:** Every high-consequence failure mode listed above has a focused, deterministic regression test (see `./audit/safety-net.md`).
- **Alternatives & trade-offs:** Keep new tests tightly focused on failure contracts — do not pad suites with boilerplate assertions.
- **Impact:** Directly guards against silent data loss, cross-tab corruption, and OS-specific regressions.
- **Blast radius:** Module (colocated test files).
- **Effort:** M
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Pair each test with its corresponding production fix in `./audit/roadmap.md`.
- **Required verification before implementation:** Run `npm test` in Chromium and WebKit.
- **Success criteria:** All targeted failure paths fail before fixes and pass deterministically across Chromium and WebKit after fixes.
- **Adversarial review status:** **Confirmed**.

---

### L5-04 — Playwright PWA E2E covers Chromium only and omits OBZ export download, `theme-init.js`, and `pageerror` assertions

- **Lane:** Lane 5 (Testing quality, pruning & strategy) — _Cross-references: L7-04, L9-04, L10-04_
- **Affected scope:** `playwright.config.ts`, `e2e/pwa-offline.spec.ts`, `public/theme-init.js`.
- **Source locations:** `playwright.config.ts:18-23`; `e2e/pwa-offline.spec.ts:1-102`; `public/theme-init.js:1-10`; `.github/workflows/ci.yml:35`.
- **Evidence & explanation:** `Verified`. CI already installs both `chromium` and `webkit` (`ci.yml:35`), yet `playwright.config.ts` runs only `Desktop Chrome`. Consequently, WebKit/Safari offline SW routing, WebKit IDB persistence, and real WebKit `.obz` downloads (`board-set-export.ts:41-42` synchronous `URL.revokeObjectURL`) are never tested end-to-end. Additionally, `public/theme-init.js` has 0 tests anywhere, and `e2e/pwa-offline.spec.ts` never asserts zero uncaught `pageerror` events.
- **Root cause:** E2E suite started minimal and was not expanded after WebKit Playwright binaries were added for Vitest.
- **High-consequence:** Yes (offline PWA and export backup integrity).
- **Should this be fixed?** Yes (note: verify Playwright WebKit Service Worker support in Linux CI first — Playwright WebKit on Linux supports basic tests, though SW support can differ from macOS Safari; verify before enabling full SW specs on Linux WebKit).
- **Action:** Improve
- **Target state:** Add `pageerror` fail-fast listener to E2E tests; add E2E tests for (1) real `waitForEvent("download")` OBZ export → re-import round-trip (proving real download succeeds without `URL.revokeObjectURL` race) and (2) `theme-init.js` dark/light reload persistence; evaluate adding a WebKit project to `playwright.config.ts` (at minimum for manifest, theme-init, and export download, plus offline SW if supported on Linux WebKit).
- **Alternatives & trade-offs:** If Playwright Linux WebKit has SW limitations, run non-SW E2E specs (export download, theme-init, manifest) in WebKit and SW offline specs in Chromium.
- **Impact:** Catches real browser download, pre-paint script, and runtime page errors that unit stubs hide.
- **Blast radius:** Local (`playwright.config.ts`, `e2e/` — config edit requires maintainer approval).
- **Effort:** S–M
- **Regression risk:** Low
- **Confidence:** High (except Linux WebKit SW support, tagged `Uncertain` until tested in CI).
- **Priority:** P2
- **Dependencies & prerequisites:** Fix `L7-04` (`saveFile` deferred `revokeObjectURL`) before enabling WebKit export download test.
- **Required verification before implementation:** Run `npm run test:pwa` locally and verify in GitHub Actions Ubuntu runner.
- **Success criteria:** Zero `pageerror`s, verified real OBZ export → re-import round-trip, and verified `theme-init.js` persistence.
- **Adversarial review status:** **Confirmed** (with explicit Linux WebKit SW caveat documented).

---

### L5-05 — Targeted test pruning, speedup (`makeOversizedOBZ` 1 GiB churn & 400-tile layout loops), and stderr noise cleanup

- **Lane:** Lane 5 (Testing quality, pruning & strategy)
- **Affected scope:** `src/features/library/testing/fixtures.ts`, `src/features/board/communication-board.test.tsx`, `src/features/board/suggestions/{suggestion-bar,suggestion-settings}.test.tsx`, `src/shared/snackbar/snackbar-provider.test.tsx`, `src/features/library/panel/board-set-library.test.tsx`, and the 5 expected-ErrorBoundary throw tests.
- **Source locations:**
  - Verified strict-subset duplicates (zero unique regression protection lost): `suggestion-bar.test.tsx:195-203` (subset of `78-87`), `suggestion-settings.test.tsx:122-132` (subset of `40-51`), `snackbar-provider.test.tsx:95-103` (subset of `39-53`), `board-set-library.test.tsx:263-286` (duplicates `198-222` except 1 `aria-disabled` check).
  - Redundant multi-case renders already covered in unit tests: `communication-board.test.tsx:251-263, 451-472, 565-583, 1096-1136`.
  - Speed waste: `fixtures.ts:96-101` (`makeOversizedOBZ` allocates + zips 100 MiB 5× per browser = ~1 GiB total across Chromium + WebKit); `communication-board.test.tsx:451-472` renders 400 tiles × 4 viewports without inspecting the grid; `snackbar-provider.test.tsx:83-88` waits a real 500ms timeout.
  - Stderr noise: ~30 stderr lines during passing runs from unsilenced React 19 `console.error` in 5 intentional ErrorBoundary throw tests (`error-boundary.test.tsx:27`, `app-drawer.test.tsx:156, 166, 178`, `route-error.test.tsx:44`).
- **Evidence & explanation:** `Verified` (every candidate was directly read and cross-checked against unit tests before recommending pruning). Note: Do **not** prune `use-board-playback.test.ts` vs `playback-provider.test.tsx`, `use-message-suggestions.test.ts` vs `use-latest-async.test.ts`, or `icons.test.tsx` — all provide unique regression protection.
- **Root cause:** Organic test growth as accessibility tests were added alongside existing behavior tests.
- **High-consequence:** No.
- **Should this be fixed?** Yes — fast, low-risk cleanup that speeds up Chromium+WebKit feedback loops and makes real console errors stand out.
- **Action:** Remove / Simplify / Consolidate
- **Target state:** Memoize `makeOversizedOBZ()` bytes in `fixtures.ts`; delete the 3 strict-subset duplicates and merge `board-set-library.test.tsx:280` into `L198-222`; collapse redundant blank-string `test.each` variants in `communication-board.test.tsx` and use `TWO_BUTTON_BOARD` (or fold into `L410`) for control-icon layout checks; convert `snackbar-provider.test.tsx:86` to fake timers; scope `vi.spyOn(console, "error")` strictly inside the 5 intentional ErrorBoundary throw tests (asserting expected error).
- **Alternatives & trade-offs:** Leave `communication-board.test.tsx` layout invariants intact (only reduce unnecessary 400-tile mounts and brittle hand-multiplied magic pixel sums).
- **Impact:** Faster Vitest runs (measurable reduction in memory allocation & MUI tile mounts), cleaner CI logs, less duplicate test maintenance.
- **Blast radius:** Local (test files only).
- **Effort:** S
- **Regression risk:** Low (every pruned test was verified to have a strict superset or dedicated unit suite).
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Run `npm run test:coverage` and `npm run test:webkit` to confirm coverage floors stay well above thresholds and total duration decreases.
- **Success criteria:** All coverage metrics unchanged or improved; passing test logs free of intentional ErrorBoundary stderr dumps; zero lost regression coverage.
- **Adversarial review status:** **Confirmed** (all 4 strict-subset pairs directly read and verified line-by-line).

---

## Compact P3 Summary Table

| ID        | Item                                                                                                         | Source                                                        | Action   | Priority | Notes                                                                                           |
| --------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- | -------- | -------- | ----------------------------------------------------------------------------------------------- |
| **L5-06** | Parameterize 7 copy-pasted RTL navigation tests in `use-grid-focus.test.tsx:635-796` via `test.each`         | `src/features/board/grid/use-grid-focus.test.tsx:635-796`     | Simplify | P3       | Keep all 7 unique cases; trims ~110 LOC of repetitive setup.                                    |
| **L5-07** | Avoid relying on `expect.poll` inside `vi.useFakeTimers()` in `switch-scanner.test.tsx`                      | `src/features/board/scanning/switch-scanner.test.tsx:153-468` | Improve  | P3       | Works today, but brittle if a failing assertion waits under fake timers across Vitest upgrades. |
| **L5-08** | Decouple `communication-board.test.tsx:1177-1188` (`highlightedMessageParts`) from internal CSS `anchorName` | `src/features/board/communication-board.test.tsx:1177-1188`   | Improve  | P3       | Low urgency; note coupling if `MessageBar` highlighting strategy changes (`L11-05`).            |

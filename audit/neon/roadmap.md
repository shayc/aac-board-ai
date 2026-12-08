# Sequenced Engineering Improvement Roadmap

This roadmap sequences only **adversarially confirmed** actionable findings from `./audit/findings/*.md`. Refuted and excluded items live in `./audit/refuted.md` and Section 8 (**Do Not Pursue**) below.

**Sequencing rules applied:**

- Dependency, runtime, tooling, and CI/CD infrastructure changes (Track B) are strictly separated from application code changes (Tracks A, C, D) to preserve clean regression attribution and rollback boundaries.
- Changes touching `package.json`, `package-lock.json`, `vite.config.ts`, `oxlint.config.ts`, `netlify.toml`, `playwright.config.ts`, or `.github/workflows/*` require maintainer sign-off per `AGENTS.md`.
- Every **HIGH-CONSEQUENCE** item references its required verification gate in `./audit/safety-net.md`.

---

## Track A — High-Value, Low-Risk Quick Wins (Isolated Code Fixes)

Small, localized PRs that fix real user-facing crashes, accessibility collisions, and correctness bugs with minimal blast radius.

### A1. Speech, Locale & Language Boundary Hardening

- **Findings:** `L2-01`, `L6-01`, `L12-05`, `L3-01`, `L3-02`
- **Objective:** Eliminate `SettingsDrawer` & `BoardSelector` `RangeError`/`TypeError` crashes on non-BCP-47/prototype language tags; fix Android Hebrew (`iw-IL`) & Indonesian (`in-ID`) voice grouping; fix empty-string `userAgentData.platform` fallback; escape literal bidi control chars.
- **Scope:** `src/shared/language/{locale.ts,language-store.ts,bidi-isolate.ts}`, `src/shared/speech/speech-store.ts`, `src/app/settings/{speech-settings.tsx,use-language-options.ts}`, `src/features/board/navigation/board-selector.tsx`, `src/features/library/board-sets/board-in-language.ts`, `src/features/board/shortcuts/use-board-shortcut-labels.ts`.
- **Prerequisites:** None.
- **Sequence:** Consolidate safe `Intl.DisplayNames` + canonical `getLanguageCode` in `locale.ts` → update `parseStoredLanguage` + `Object.hasOwn` guards → update `VoiceSelect` & `useLanguageOptions` → add unit tests.
- **Effort / Risk:** S / Low.
- **Verification & success criteria:** Unit tests pass for `"en_US"`, `"zh_CN"`, `""`, `"iw-IL"`, `"not_valid!"`, `"toString"`, and empty `userAgentData.platform` across Chromium & WebKit.
- **Rollback:** Straightforward single-PR revert; zero persisted schema changes.

### A2. Startup & Async Storage Guards + Store/Asset Concurrency Races

- **Findings:** `L1-01`, `L9-02`, `L9-04`, `L7-13`
- **Objective:** Guard `public/theme-init.js`, `BroadcastChannel`, `navigator.storage?.persist?.()`, and `persisted-store.ts:45`; make `board-sets-store.ts` initialization lazy with monotonic latest-wins `refreshGeneration`; add deletion epoch guard in `asset-urls.ts`.
- **Scope:** `public/theme-init.js`, `src/features/library/board-sets/board-sets-store.ts`, `src/features/library/storage/{asset-urls.ts,request-persistent-storage.ts}`, `src/shared/stores/persisted-store.ts`.
- **Prerequisites:** None.
- **Sequence:** Guard startup APIs → add `refreshGeneration` & lazy init in `board-sets-store.ts` → add deletion epoch in `asset-urls.ts` → add concurrency & error tests (`L5-03`).
- **Effort / Risk:** S / Low–Medium (HIGH-CONSEQUENCE storage/URL cache).
- **Verification & success criteria:** Out-of-order `refreshBoardSets()` ignores stale reads; deleted set never re-enters `urlsByBoardSetId`; throwing `localStorage` / missing `BroadcastChannel` / rejecting `storage.persist()` cause zero crashes or unhandled rejections.
- **Rollback:** Clean revert; zero persisted data changes.

### A3. Board Shortcut VoiceOver Fix, RTL Safe-Area Fix & AI Suggestion Phrase Sanitization

- **Findings:** `L11-02`, `L12-01`, `L12-04`, `L2-02`, `L2-03`, `L2-06`
- **Objective:** Guard `altKey`/`shiftKey` in `resolveBoardShortcut` (stops macOS VoiceOver `VO+Delete` clearing messages); fix `stylis-plugin-rtl` inverting physical `safe-area-inset-left/right` across 6 sites; reject blank/punctuation-only AI candidates (stops message erasure) & keep Hebrew gershayim; simplify `SnackbarProvider` to latest-wins `pending` slot; fix `useLatestAsync` re-enable staleness & `useRewriterSource` `tone` dep; key `BoardFileURLImportPage` `answeredSearch` to `location.search`.
- **Scope:** `resolve-board-shortcut.ts`, `safe-area.ts` + 5 RTL safe-area sites, `select-suggestion-phrases.ts`, `snackbar-provider.tsx`, `use-latest-async.ts`, `use-rewriter-source.ts`, `board-file-url-import-page.tsx`.
- **Prerequisites:** None.
- **Sequence:** Can land as 2–3 tiny independent PRs (a11y/RTL, suggestions/hooks, snackbar/URL-import).
- **Effort / Risk:** S / Low.
- **Verification & success criteria:** Unit tests for `VO+Delete`, RTL `safe-area-inset-*` computed styles, blank/Hebrew suggestions, rapid exit-transition snackbars, `useLatestAsync` enable toggle, and consecutive `?board=` navigations.
- **Rollback:** Clean isolated reverts.

### A4. Offline Voice Preference, `speak.ts` Abort Order & Test Stub Hygiene

- **Findings:** `L7-03`, `L5-01`, `L5-02`, `L5-05`
- **Objective:** Prefer `localService: true` voices offline in `resolve-voice.ts`; fix `speak.ts:58-59` detach-before-cancel order + active utterance retention + lazy voice refresh; auto-clean `stubVoices()`, fix tautological `plan-playback.test.ts:146-163`, harden `stubSpeech().cancel`, cache `makeOversizedOBZ()`, prune 4 verified duplicate tests, and silence intentional ErrorBoundary stderr noise.
- **Scope:** `src/shared/speech/{resolve-voice.ts,speech-store.ts}`, `src/shared/playback/outputs/speak.ts`, `src/shared/testing/{stub-speech.ts,setup.ts,render-in-color-mode.tsx}`, `src/features/library/testing/fixtures.ts`, and targeted test files.
- **Prerequisites:** None (test `locale: "en-US"` can be pinned via `setup.ts` or in Track B `vite.config.ts`).
- **Sequence:** Fix `speak.ts` + `stubSpeech().cancel` together → update `resolve-voice.ts` + tests → clean up `stubVoices` & test pruning/caching.
- **Effort / Risk:** S–M / Medium (HIGH-CONSEQUENCE speech output; keep `savedVoiceURI` precedence intact).
- **Verification & success criteria:** Updated `stubSpeech` catches cancel-before-detach; `localService: true` chosen automatically offline; Chromium & WebKit test suites run faster with zero leaked voices and zero ErrorBoundary stderr dumps.
- **Rollback:** Clean revert.

---

## Track B — Tooling, Dependency & Delivery Infrastructure Upgrades (Strictly Separated from App Logic)

Keep each infra/config change in its own focused PR so build, lint, or deploy regressions are immediately attributable.

### B1. Replace Unverified jsDelivr Inlang Plugins with Locked Local `devDependencies`

- **Findings:** `L4-01`, `L10-01`, `L9-01`
- **Objective:** Eliminate network-first unverified remote JS execution during `npm ci` / `build` and make builds 100% offline-reproducible.
- **Scope:** `package.json`, `package-lock.json`, `project.inlang/settings.json`.
- **Prerequisites:** Maintainer approval for `package.json` + local verification of VS Code Sherlock (`UNR-04`).
- **Effort / Risk:** S / Low.
- **Verification & success criteria:** Delete `project.inlang/cache/`, run `npm run paraglide:compile && npm run build` offline, verify byte-identical `src/paraglide/` output vs `main`.
- **Rollback:** Revert `project.inlang/settings.json` and `package*.json`.

### B2. CI/CD, Netlify, Dependency Declarations & Oxlint Governance Hardening

- **Findings:** `L10-02`, `L10-03`, `L10-04`, `L4-02`, `L4-03`, `L4-04`, `L4-05`, `L1-03`, `L6-05`, `L7-08`, `L7-12`, `L10-05`, `L10-07`, `L10-08`
- **Objective:** Add `[build]` to `netlify.toml`; add CI-status & `package.json`-version checks to `publish-release.yml`; reorder `ci.yml` (`format:check` + `lint` before Playwright install, `if: failure()` on artifact upload) + SHA-pin actions; declare `@emotion/cache` & `stylis` in `package.json`; set `includeDependenciesRecursively: false` on `vite.config.ts` `shayc` group + narrow `"@mui/utils/*"` → `"@mui/utils/visuallyHidden"` + switch `aac-remote-images` to `StaleWhileRevalidate` / bounded `maxEntries` + add `navigateFallbackDenylist: [/^\/boards\//]`; tighten `oxlint.config.ts` (relative boundary escapes, `import/no-cycle`, `dom-chromium-ai` globals, `main.tsx`, `e2e/`).
- **Scope:** `.github/workflows/{ci.yml,publish-release.yml}`, `netlify.toml`, `package.json`, `vite.config.ts`, `oxlint.config.ts`, `lint-staged.config.ts`, `.mcp.json`, `README.md`, `AGENTS.md`.
- **Prerequisites:** Maintainer approval for infra/config changes; split into 2–3 crisp PRs (CI/Netlify, `vite.config.ts` PWA/chunking, `oxlint.config.ts` + deps).
- **Effort / Risk:** S–M / Low.
- **Verification & success criteria:** Full CI green, Netlify deploy preview succeeds, `dist/assets/shayc-*.js` drops from ~38.7 KB gz to ~6.3 KB gz, `npm run test:pwa` passes, temporary relative cross-boundary import fails `npm run lint`.
- **Rollback:** Individual config PR reverts.

---

## Track C — High-Consequence Persistence, Export/Import & Trust-Boundary Integrity

### C1. OBZ Export Reliability & Performance + ID/Path/Media Trust Boundaries

- **Findings:** `L7-04`, `L7-05`, `L7-06`, `L7-10`, `L8-01`, `L9-05`, `L9-06`, `L9-08`, `L6-06`
- **Objective:** Make export reliable and fast on 60-board/2,085-asset sets (deferred `URL.revokeObjectURL`, filename clamp/sanitization, disambiguate colliding cross-board media IDs, 1-tx bulk `ArrayBuffer` read); prevent `"."`/`".."` and lone-surrogate IDs from bricking routing; fix `normalizeAssetPath` (`./`, `..`, trailing `/`); honor safe OBF `media.content_type` + allowlist image/audio MIME types; reject `var()`/keywords in `sanitizeColor`; validate `media.data`/`media.url` schemes & credentialed `?board=` URLs; cap local `.obf`/`.obz` raw file size (and coordinate upstream deflate byte-counter in `@shayc/open-board-format`); guard blank OBF translations in `applyTranslations` / `listBoardSummaries`.
- **Scope:** `src/features/library/{export/,import/,storage/,obf/,board-sets/,board-paths.ts}`.
- **Prerequisites:** None (for app changes); separate upstream patch in `@shayc/open-board-format` for streaming deflate byte cap (`L9-05`).
- **Sequence:**
  1. PR 1 (Export reliability + speed): `L7-04`, `L7-05`, `L8-01` + full byte-fidelity round-trip test.
  2. PR 2 (Import/ID/Path/OBF hardening): `L7-06`, `L7-10`, `L9-05` (app cap), `L9-06`, `L9-08`, `L6-06`.
- **Effort / Risk:** M / Medium (HIGH-CONSEQUENCE OBF/OBZ round-trip & routing).
- **Verification & success criteria:** Differential round-trip tests on `first-words`, `quick-core-24`, `quick-core-60`, colliding-ID OBZ, `./` paths, `..` traversal, `"..obz"`, 255-char emoji filename, `var()` colors, and blank translations; real Playwright `waitForEvent("download")` E2E test (`L5-04`).
- **Rollback:** Clean revert; zero IDB schema changes.

### C2. Missing Engineering Foundation: Freeze IndexedDB `v1` Contract & Add `VersionError`/Lifecycle Resilience

- **Findings:** `L7-01`, `L6-07`, `L5-03` (DB tests), `L7-07`, `L7-09`, `L8-04`
- **Objective:** Formally freeze `boards-db` `v1` in code/docs and add `VersionError` reload guidance + `blocking()`/`terminated()` tests; add text-only quota fallback + `data:` URI cap in `message-draft.ts`; add load/stall timeouts to `play-audio.ts` and `import-from-url.ts` (+ `!reader` cap & Cancel button on URL import loading); batch `readAssetURLs` (1 tx/set) & bounded-batch `insertBoardSetRecords` (preserving abort safety) + O(L) `findTranslatedNames`.
- **Scope:** `src/features/library/storage/`, `src/app/routing/errors/`, `src/features/board/message/message-draft.ts`, `src/shared/playback/outputs/play-audio.ts`, `src/features/library/import/import-from-url.ts`, `docs/architecture.md`.
- **Prerequisites:** Must land **before** any future `DB_VERSION = 2` schema change.
- **Effort / Risk:** M / Medium (HIGH-CONSEQUENCE persistence & playback fallback).
- **Verification & success criteria:** Unit tests verify `VersionError`, `terminated()` reopen, mid-batch write abort rollback with 0 unhandled rejections, `QuotaExceededError` preserving draft text, stalled remote audio falling back to TTS, and actively playing long audio NOT timing out.
- **Rollback:** Safe revert (`DB_VERSION` remains `1`).

### C3. Error-Reporting Invariant & `useMessage` State Hardening

- **Findings:** `L2-04`, `L2-05` (items 1–2), `L6-04`
- **Objective:** Restore 100% adherence to `docs/architecture.md:56-62` (`ErrorBoundary` `componentDidCatch` → `reportError` with AI opt-out; align multi-file `archive-too-large` skip with `summarizeImport`); guard empty `useMessage.play()` and read live `shouldClearAfterPlayback` in `commit()`.
- **Scope:** `error-boundary.tsx`, `use-import-board-files.ts`, `summarize-import.ts`, `use-message.ts`, `message-preferences-store.ts`, `docs/architecture.md`.
- **Prerequisites:** None.
- **Effort / Risk:** S / Low–Medium (`useMessage` is HIGH-CONSEQUENCE).
- **Verification & success criteria:** All error boundaries report non-exempt causes; mixed-batch oversized imports report causes; empty `play()` is a no-op; mid-playback preference toggle updates persisted draft accurately.

---

## Track D — Accessibility, AI Resilience & Structural Refinements

### D1. Accessibility & Input Fixes (Forced Colors, Switch Scanner, Stylus, MessageBar, Focus)

- **Findings:** `L11-01` _(gated on maintainer decision)_, `L11-03`, `L11-04`, `L11-05`, `L11-06`, `L11-07`, `L12-06`
- **Objective:** Enable MUI `enhanceHighContrast` + Forced Colors rules (`aria-disabled`, `LabelPlacementPreview`, `clip-path` folder corner, symbol contrast); resolve `useSwitchKeys` keyboard lockout (`L11-01`); expand `SwitchScanner` `MutationObserver` to `aria-disabled`/`isCovered` + fix exit-step scroll; support `pointerType === "pen"` long-press on `BackspaceButton`; expose `vocalization` & highlight image-only parts in `MessageBar`; fix Menu→Dialog focus return, hybrid-device More Options visibility, cross-board `Grid` focus/scroll reset, and ≥44px coarse slider/error-close targets; fix RTL bidi `4×6` / `1.0×` / isolated names.
- **Scope:** `src/shared/theme/theme.ts`, `src/features/board/{scanning,message,tile,grid}/`, `src/features/library/panel/`, `src/shared/snackbar/snackbar-provider.tsx`.
- **Prerequisites:** Maintainer decision on `L11-01` (Option A vs Option B) before modifying `use-switch-keys.ts` / `switch-scanner.test.tsx:397-408`.
- **Effort / Risk:** M–L (split into 3–4 small PRs by subsystem) / Medium (HIGH-CONSEQUENCE switch scanning & contrast).
- **Verification & success criteria:** Full Chromium + WebKit `axe-core` + contrast tests green; `forcedColors: "active"` Playwright check verified; pen long-press, focus return, step-scan modal cover, image-only `MessageBar`, and RTL bidi tests passing.

### D2. On-Device AI Translation & Suggestions Resilience + Concurrency

- **Findings:** `L8-02`, `L9-07`, `L12-03`, `L12-07` _(gated on maintainer decision)_, `L12-08`
- **Objective:** Bound `translateStrings` concurrency (4–8 workers) & reuse `Translator` across sets in a pass; fix coordinator aborted-pass & `isTranslating` flicker; surface `"Enable board translation"` recovery for `MissingUserActivationError` + fix `0%` unknown progress; debounce `messageText` (250–350ms, instant on `""`) in `useMessageSuggestions`; guard blank translations; stop auto-translating locale-less boards as `"en"` without `LanguageDetector` (after maintainer decision); include `vocalization` in suggestion input.
- **Scope:** `src/features/library/translation/`, `src/features/board/suggestions/`, `src/features/board/message/use-message.ts`, `messages/*.json` (if adding button label).
- **Prerequisites:** Maintainer decision on `board.locale === undefined` (`L12-07`); if adding a new UI button string for `L12-03`, update all 35 `messages/*.json` catalogs together.
- **Effort / Risk:** M / Low–Medium.
- **Verification & success criteria:** Bounded translation concurrency test; `MissingUserActivationError` recovery flow test; debounced suggestion test; zero corrupted self-translation on locale-less non-English boards.

### D3. Architectural Seam Cleanups & Cold-Start Lazy Split (Optional / Phase 2 Polish)

- **Findings:** `L1-02`, `L1-04` (Part A), `L8-03`, `L8-05`, `L5-04`
- **Objective:** Encapsulate `asset-urls` persistence behind `library` (`L1-02`); decouple `features/board/` from `react-router` by moving `use-board-route.ts` to `app` (`L1-04`); lazy-load ~130 KB import/export stack with `vite:preloadError` guard (`L8-03` + `L7-16`); add bounded object URL eviction sparing active board & `MessageBar` (`L8-05`); expand Playwright E2E (`pageerror`, OBZ download round-trip, `theme-init.js`, and WebKit subject to `UNR-03`).
- **Prerequisites:** Complete `L4-02` before `L8-03`; complete `L1-01` & `L1-02` before `L8-05`; verify `UNR-03` before enabling Linux WebKit SW E2E.
- **Effort / Risk:** M / Medium (verify offline import/export & active message-bar assets in E2E).

---

## Track E — Prerequisite-Gated / Hardware-Verification Items

Do **not** implement speculative fixes for these until physical-device or IDE evidence is gathered:

- **`UNR-01`:** Verify Chrome >15s TTS cutoff & same-tick `cancel()`→`speak()` on real macOS/Windows/ChromeOS/iOS devices (after `L7-03` local-voice preference lands).
- **`UNR-02`:** Verify multi-step mixed TTS + recorded-audio playback on a physical iPhone/iPad running iOS Safari.
- **`UNR-03`:** Verify Playwright Linux WebKit Service Worker behavior in GitHub Actions CI before adding WebKit to `e2e/pwa-offline.spec.ts`.
- **`UNR-04`:** Verify VS Code Sherlock extension with relative `./node_modules/...` path for `plugin-m-function-matcher` (`L4-01`).

---

## Deferred Improvements (P3 / Opportunistic Polish)

Address opportunistically when touching adjacent files:

- `L3-03`, `L3-04`, `L3-05`: Remove 3 confirmed-dead CSS/export leftovers (`sx={{ border: "none" }}`, dead `MuiAutocomplete` popper `modifiers`, `export` on `getCommunicationLanguage`), add 2 "why" comments, add reduced-motion guards on `PendingDots` & tile `img`.
- `L1-05`, `L2-07`–`L2-13`, `L5-06`–`L5-08`, `L6-08`–`L6-10`, `L7-11`, `L7-14`, `L8-06`–`L8-08`, `L9-09`–`L9-11`, `L10-06`, `L11-08`, `L11-09`, `L12-09`, `L12-10`: Small cleanup items summarized in each lane's P3 table.
- Precomputed `BoardSummary[]` persistence (`L8-04` part 3): Defer until a real `DB_VERSION = 2` migration (`L7-01`) is justified by a user-facing feature.

---

## Explicit Do Not Pursue (`Skip`)

- **Do NOT lazy-load Paraglide's 35 locales (`L8-09` / `REF-02`)** — fights Paraglide v3 static output while offline switching still requires precaching all 53 KB brotli.
- **Do NOT replace `react-aria` or `mrmime` or inline `@mui/utils/visuallyHidden` (`REF-01`, `REF-04`)** — 0–7 KB gz savings at unacceptable iOS/VoiceOver/MIME regression risk.
- **Do NOT add a JS fallback for CSS `contrast-color()` (`L11-10` / `REF-03`)** — violates Baseline Newly available simplicity and duplicates relative-color math.
- **Do NOT replace module-singleton stores with React Context / DI containers (`L1`)** — singletons are required outside React (loaders, Paraglide, imperative playback) and remain simpler once `board-sets-store` init is lazy.
- **Do NOT move `library/board-paths.ts` out of `library` (`L1-04` Part B)** — creates heavy prop-drilling across 7 files for a 2-route app.
- **Do NOT cross-tab sync `message-draft.ts` (`L7-15` / `DWG-04`)** — intentionally protects in-progress speech from being clobbered by another tab.
- **Do NOT chase compiler-generated V8 branch coverage (`REF-05`) or add enterprise repo ceremony (`L10-09`: npm Dependabot churn, `CODEOWNERS`, multi-job CI matrices).**
- **Do NOT key `<CommunicationBoard>` on `board.id` (`L2-05`)** — active messages and undo stacks must survive intra-set navigation.

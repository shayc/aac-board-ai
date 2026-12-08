# Executive Engineering Health Audit — `aac-board-ai`

**Repository:** `/Users/shayc/code/aac-board-ai` (`v1.33.0`, commit `aeb0a01b`, branch `main`)  
**Audit Date:** 2026-12-08  
**Audit Scope:** Full read-only engineering x-ray across 12 specialist lanes (10 baseline + 2 project-specific lanes for Technical Accessibility/Switch Scanning and i18n/RTL/Built-in AI), verified by an independent Phase 3 adversarial pass.

---

## 1. Project Context & Engineering Constraints (Verified)

- **Mission & criticality:** Free, device-local, zero-backend, zero-telemetry Augmentative and Alternative Communication (AAC) Progressive Web App (`https://aacboard.app`) for non-speaking users. Operational criticality is **high for reliability, accessibility, and local data preservation**: users depend on real-time offline speech, touch/keyboard/switch access, and IndexedDB-stored custom boards with Export as their sole backup path.
- **Scale & maturity:** 14 months old (1,742 commits on `main`, `v1.33.0`), single primary maintainer (Shay Cojocaru), **175 production TS/TSX files (12,453 LOC)**, **100 colocated Vitest browser test files (19,383 LOC)**, **2 Playwright E2E specs (145 LOC)**, 35 UI locale catalogs (134 keys each).
- **Stack:** React 19.3.1 (native React Compiler via `oxc-transform-react`, `panicThreshold: "all_errors"`), TypeScript 7.0.2 (`strict`, `noUncheckedIndexedAccess`), Vite 8.4.1 / Rolldown, MUI 9.6.0, React Router 8.5.3, Paraglide 3.2.2, Oxlint 1.96.0 (`typeAware: true`) + Oxfmt 0.81.0, Vitest 5.1.2 (real Chromium + WebKit via Playwright) + `axe-core`, Netlify static hosting (`release` branch).

---

## 2. Overall Engineering Health Verdict

**Overall Rating: Strong / Exceptionally Clean Foundation — with Specific, High-Impact Edge-Case & Lifecycle Risks to Close.**

This codebase is dramatically healthier than the median production web application. Every baseline check passes cleanly with zero errors, zero warnings, zero skipped tests, zero lint/type suppressions, zero `any`s, zero `TODO`s, zero `npm audit` vulnerabilities, zero file-level circular dependencies, 98.3% statement coverage across real Chromium and WebKit browsers, and zero drift between `docs/architecture.md` and code.

**There are zero P0 emergencies requiring an immediate emergency hotfix, and zero architectural rewrites are warranted.** What keeps the repository from an unqualified 10/10 engineering bar for a shipped v1.33.0 assistive-technology PWA is **not accumulated technical debt or architectural decay**, but **concrete boundary-edge bugs, async lifecycle races, and large-board-set scaling bottlenecks** that only surface on real-world inputs (Android/Linux TTS voice tags, RTL notched screens, third-party OBZ archives, Windows High Contrast Mode, macOS VoiceOver, keyboard+switch-scanning transitions, 60-board/2,085-asset exports/translations, and future IndexedDB upgrades).

---

## 3. Strengths & Engineering Decisions Worth Preserving

Do **not** undo or churn these high-craftsmanship foundations:

1. **Unidirectional 4-tier architecture & mechanical boundary enforcement (`oxlint.config.ts`):** `app → board → library → shared` has 0 file cycles, 0 cross-layer relative imports, and Oxlint mechanically isolates `idb`/`indexedDB` to `library/storage/` and `@shayc/react-built-in-ai` to `board/suggestions/` + `library/translation/`.
2. **Real-browser testing discipline:** Running 1,159 tests in real Chromium (~23s) and WebKit (~33s) with Oxlint-banned `vi.mock`, `axe-core` WCAG 2.5.8 `target-size`, strict `incomplete` review enforcement, and `OffscreenCanvas` pixel-contrast tests provides extraordinary refactoring safety.
3. **Compiler-native React 19 hot-path performance (`Verified` in compiled bundle):** `CommunicationBoard` → `Grid` → `Tile` and slice-subscribed `PlaybackProvider` re-render **0 tiles** on message edits and only **2 tiles** on focus movement, with zero manual `useMemo`/`useCallback`/`React.memo` clutter.
4. **Security & privacy posture (`netlify.toml`, `?board=` flow):** Tight CSP (`script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`), HSTS, COOP/CORP, `Referrer-Policy: no-referrer`, zero `dangerouslySetInnerHTML`, zero telemetry, and explicit GET-confirm + POST-action + `redirect: "manual"` on `?board=` links.
5. **High-craftsmanship accessibility & i18n primitives:** Eye-gaze-safe `ShortcutTooltip`, focus-preserving `focusableDisabledProps`, iOS touch-flash fix (`button-feedback.ts`), `Intl.Segmenter` grapheme-safe backspace, zero-leak singleton Emotion RTL caches, 100% `useTranslate()` adoption with 100% parity across 35 locales, and justified retention of `react-aria` (7.08 KB gz) and `mrmime` (3.11 KB gz).
6. **Zero-drift documentation (`README.md`, `AGENTS.md`, `docs/architecture.md`):** Accurate invariants, domain glossary, and concise "why"-only inline comments.

---

## 4. Most Significant Systemic Root Causes

Cross-lane deduplication collapses ~35 confirmed actionable findings into **6 underlying systemic root causes**:

1. **Unvalidated / unnormalized external platform & user boundaries (`L2-01`, `L6-01`, `L7-06`, `L7-10`, `L9-04`, `L9-05`, `L9-06`, `L12-05`):** Internal TypeScript contracts are airtight, but external runtime inputs — OS `SpeechSynthesisVoice.lang` (`"en_US"`, `"iw-IL"`, `""`), `localStorage["language"]` (`"toString"`, invalid BCP-47), `.obz` filenames/IDs (`".."`, UTF-16 emoji split at index 255), `.obz` asset paths (`./`, `..`), OBF colors (`var(...)`, `inherit`), blank OBF translations, spoofed ZIP headers, and restricted storage/channel APIs (`theme-init.js`, `BroadcastChannel`, `storage.persist()`) — bypass normalization or defensive guards.
2. **Missing concurrency/epoch discipline on async browser resources (`L1-01`, `L2-02`, `L2-03`, `L2-05`, `L7-03`, `L7-04`, `L9-02`, `L9-07`):** Async lifecycles around IndexedDB refreshes, `blob:` URL revocation, `SnackbarProvider` exit queues, `useLatestAsync` re-enable cycles, `board-translation-coordinator` queued passes, `speak.ts` abort-vs-cancel order, and synchronous `URL.revokeObjectURL` after `link.click()` assume simpler sequential timing than real browsers exhibit.
3. **Assistive-technology interaction edge cases across modes & platforms (`L11-01`–`L11-07`, `L12-01`, `L12-06`):** Core mouse/touch/keyboard paths are thoroughly tested, but cross-mode intersections — switch scanning vs keyboard `AppHeader` access, board shortcuts vs macOS VoiceOver `VO` (`Ctrl+Opt`), Windows High Contrast (`forced-colors: active`), stylus `pointerType === "pen"` long-press, `@mui/stylis-plugin-rtl` flipping physical `safe-area-inset-left/right`, and RTL bidi neutrals (`4×6` → `6×4`) — slipped past Chromium/WebKit tests.
4. **Scaling from small 2-board fixtures to real 60-board / 2,085-asset sets (`L8-01`, `L8-02`, `L8-04`, `L8-05`, `L7-05`, `L7-07`):** Algorithms that are instant on `first-words.obz` (2 boards, 0 assets, 19 strings) multiply sharply on bundled `quick-core-60.obz` (61 boards, 2,085 assets, 2,064 strings): 2,085 sequential IDB export transactions + Blob copies, 2,147 sequential import writes, 2,064 simultaneous `translator.translate()` calls, 3 undebounced LLM calls per tap/letter, and 17+ MB pinned object URLs.
5. **Lack of production lifecycle & delivery guardrails for a shipped v1.33.0 app (`L4-01`, `L7-01`, `L7-08`, `L10-02`, `L10-03`, `L10-04`):** Unverified CDN JS plugin execution in `project.inlang/settings.json`, no frozen-v1 IndexedDB migration contract, unguarded tag-to-production release promotion, missing `[build]` declaration in `netlify.toml`, and permanent opaque error caching in Workbox `aac-remote-images`.
6. **Optimistic test stubs & minor test-isolation leaks (`L5-01`, `L5-02`, `L5-03`, `L5-04`):** `stubVoices()` leaking fake objects into `voicesByLanguageStore`, `stubSpeech().cancel` being a no-op (masking `speak.ts:58-59`), `captureSavedFile` synchronously fetching inside `click()` (masking `revokeObjectURL`), a tautological `plan-playback.test.ts` test, and Chromium-only E2E.

---

## 5. Highest-Leverage Engineering Changes (Top 9)

Ordered by real-world impact, risk reduction, and engineering return (see `./audit/roadmap.md` for full sequencing and separation of code vs infra/tooling PRs):

1. **Fix `VoiceSelect` crash, `parseStoredLanguage`, and Android `iw-IL` voice tags (`L2-01`, `L6-01`, `L12-05`) [P1, Effort S]:** Consolidate safe `Intl.DisplayNames` formatting into `locale.ts`, canonicalize `getLanguageCode` via `Intl.Locale`, validate `parseStoredLanguage`, and guard plain-object dynamic lookups with `Object.hasOwn`. Eliminates Settings/header `RangeError` crashes and restores Android Hebrew voices.
2. **Eliminate build-time remote JS execution in `project.inlang/settings.json` (`L4-01`, `L10-01`, `L9-01`) [P1, Effort S]:** Move Inlang plugins from network-first unverified `cdn.jsdelivr.net` URLs to SHA-512-locked `devDependencies` with local `./node_modules/...` paths (verified natively supported by `@inlang/sdk`). Closes the audit's top supply-chain risk and fixes offline/air-gapped builds.
3. **Fix critical assistive-technology collisions & RTL safe-area inversion (`L11-01`, `L11-02`, `L11-03`, `L12-01`) [P1, Effort S–M]:** Guard `altKey`/`shiftKey` in `resolveBoardShortcut` (stops macOS VoiceOver `VO+Delete` wiping messages), resolve `useSwitchKeys` keyboard lockout on `AppHeader`/`Snackbar`, add `/* @noflip */` + physical-edge drawer logic for RTL `safe-area-inset-*`, and enable MUI `enhanceHighContrast` + Forced Colors fixes.
4. **Fix OBZ export & import/routing integrity (`L7-04`, `L7-05`, `L7-06`, `L8-01`) [P1, Effort S–M]:** Defer `URL.revokeObjectURL` after `link.click()` + sanitize/clamp export filenames; disambiguate colliding cross-board media IDs on export (fixes `OBFError: conflicting-paths`); replace 2,085 sequential export IDB txs + Blob copies with 1 batched `ArrayBuffer` read; guard `"."`/`".."` and UTF-16 lone-surrogate IDs (prevents permanent `/` bricking & redirect loops).
5. **Harden offline speech & startup/concurrency guards (`L1-01`, `L7-03`, `L9-02`, `L9-04`) [P1, Effort S]:** Prefer `localService: true` voices offline, fix `speak.ts:58-59` cancel-before-detach order + utterance GC retention, add latest-wins refresh generation & lazy init in `board-sets-store.ts` + deletion epoch in `asset-urls.ts`, and guard `public/theme-init.js`, `BroadcastChannel`, `navigator.storage?.persist?.()`, and `persisted-store.ts`.
6. **Freeze IndexedDB `v1` migration contract & `VersionError` recovery (`L7-01`) [P1, Effort M]:** Formally freeze `v1` in `boards-db.ts` and `docs/architecture.md`, require additive migrations compatible with Netlify rollbacks, add explicit `VersionError` reload UX, and test `blocking()`/`terminated()` recovery.
7. **Fix AI suggestions & on-device board translation reliability/concurrency (`L8-02`, `L12-03`, `L12-04`, `L9-07`, `L6-06`) [P1, Effort S–M]:** Reject blank/punctuation-only AI candidates (stops message erasure) & preserve Hebrew gershayim (`"`); debounce `messageText` in `useMessageSuggestions`; bound `translateStrings` concurrency; surface `"Enable board translation"` recovery for `MissingUserActivationError`; guard blank OBF translations so tiles are never wiped.
8. **Fix test-stub leaks, masking stubs & high-consequence test gaps (`L5-01`, `L5-02`, `L5-03`, `L5-05`) [P1–P2, Effort S–M]:** Auto-reset `voicesByLanguageStore` in `stubVoices()`, pin test `locale: "en-US"`, fix tautological `plan-playback.test.ts` and `stubSpeech().cancel`, memoize `makeOversizedOBZ()` (eliminating 1 GiB/run allocation), prune verified duplicate tests, and silence intentional ErrorBoundary stderr noise.
9. **Fix Rolldown `shayc` cache isolation + lazy-load ~130 KB import/export stack + tighten delivery pipeline (`L4-02`, `L4-03`, `L8-03`, `L7-08`, `L10-02`, `L10-03`, `L10-04`) [P2, Effort S–M]:** Isolate `@shayc/*` from `zod`/`fflate`, dynamically `import()` import/export off cold start (keeping Workbox precache), switch `aac-remote-images` to `StaleWhileRevalidate` / bounded `maxEntries`, declare `@emotion/cache` + `stylis`, add `[build]` to `netlify.toml`, add CI/version checks to `publish-release.yml`, and run fast static checks before Playwright install in `ci.yml`.

---

## 6. Sub-Assessments

- **Architectural coherence & maintainability:** Excellent. Small, cohesive files (median <75 LOC, max prod file 491 LOC), 0 file cycles, crystal-clear domain vocabulary. Only small boundary cleanups needed (`L1-01`–`L1-04`: lazy `board-sets-store` init, encapsulating `asset-urls` behind `library`, blocking relative-import boundary escapes in Oxlint, and optionally moving `use-board-route.ts` to `app`).
- **Testing & regression safety:** Very strong foundation (1,159 real-browser Chromium+WebKit tests + Playwright offline PWA E2E). Targeted upgrades (`L5-01`–`L5-05`) fix 2 real blind spots (`stubSpeech`, tautological playback test), stop voice-store leakage, add missing IDB/export/platform tests, and improve speed/signal.
- **Dependencies, tooling & DX:** Lean (366 total packages, 0 vulnerabilities, 100% permissive prod licenses) and fast. Main operational risks are the unverified jsDelivr Inlang plugins (`L4-01`), pre-1.0 tooling coordination (`@unplugin-pwa/vite@0.0.12`, `oxc-transform-react`), and minor CI/Netlify hardening (`L10-02`–`L10-04`).
- **Contributor & future-maintenance readiness:** High for its solo-maintainer model (`README.md:114`). Fixing offline Inlang compilation (`L4-01`), pinning Vitest `locale: "en-US"` (`L5-01`), and updating Playwright install docs (`L10-07`) eliminate the last onboarding friction points.

---

## 7. Significant Areas Deliberately Left Unchanged

- **Module-singleton stores** (`createExternalStore` / `createPersistedStore`) — right pattern for a zero-SSR SPA; keep (only make `board-sets-store` init lazy).
- **MUI v9 + Emotion, `react-aria`, `mrmime`, `idb`, React Router 8, Paraglide 3** — all verified proportionate and high-leverage.
- **Single precached `messages` chunk (53 KB brotli)** — justified by offline language switching and Paraglide v3's static output model (`REF-02`).
- **CSS-native `contrast-color()` without JS fallback** — aligned with declared Baseline Newly available support (`REF-03`).
- **No cross-tab sync on `message-draft.ts`** — prevents Tab 2 from clobbering active composition in Tab 1 (`DWG-04`).
- **All 10 verified browser workarounds** (`ArrayBuffer` in IDB, `application/octet-stream` export, single-letter English lowercase, `randomId` fallback, touch `:active`, etc.) and **non-enterprise solo-maintainer process** (no Dependabot npm PR storms or `CODEOWNERS` bureaucracy).

---

## 8. Material Limitations & Unresolved Questions

- **Hardware-dependent TTS/Audio behaviors (`UNR-01`, `UNR-02`):** Chrome 15-second cloud-voice cutoff, same-tick `cancel()`→`speak()` drop, and iOS Safari multi-step `HTMLAudioElement` autoplay need testing on physical devices before adding engine workarounds.
- **Linux WebKit Playwright Service Worker fidelity (`UNR-03`)** and **VS Code Sherlock compatibility with local `./node_modules/...` Inlang paths (`UNR-04`)** need one quick local/CI check before merging `L5-04` and `L4-01`.
- **Two maintainer/product decisions needed before implementing specific fixes (detailed in `./audit/safety-net.md`):**
  1. `L11-01`: Preferred switch/keyboard escape model for `AppHeader` & `Snackbar` when switch scanning is enabled (expand `ScanningScope` vs focus-aware key claiming).
  2. `L12-07`: Preferred handling for imported OBF boards with `locale === undefined` (use on-device `LanguageDetector` vs skip auto-translation).

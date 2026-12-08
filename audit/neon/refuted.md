# Adversarial Verification Record (Refuted, Downgraded & Unresolved Findings)

This record preserves findings that were **refuted**, **downgraded**, or marked **unresolved — additional evidence required** during Phase 3 adversarial verification. Keeping this log prevents previously disproven recommendations or premature complexity from being reintroduced during implementation.

---

## 1. Refuted Findings (Do Not Carry Into Actionable Roadmap)

### REF-01 — Removing `@mui/utils` and hand-rolling `visuallyHidden` to reduce production bundle size

- **Original claim (Lane 4):** Remove direct `@mui/utils@9.6.0` dependency and inline a 10-line `@shared/ui/visually-hidden.ts` constant because only `visuallyHidden` (355 bytes) is imported in 2 files (`aac-symbol.tsx:3`, `external-link.tsx:2`).
- **Counterevidence (`Verified`):** `@mui/material@9.6.0` already depends on `@mui/utils@^9.6.0` transitively and bundles it into `dist/assets/mui-_NaijRBX.js`. Removing the direct dependency saves **0 bytes** in production and introduces a duplicated accessibility CSS snippet. The actual waste (`vite.config.ts:113` `"@mui/utils/*"` expanding to 62 pre-bundled modules in dev/Vitest) is eliminated completely with a 1-line config narrowing (`"@mui/utils/*"` → `"@mui/utils/visuallyHidden"`).
- **Revised conclusion:** **Refuted** (production removal/inlining). Narrowing `vite.config.ts:113` retained as a **P3** tweak (`L4-04`).
- **Engineering lesson:** Check transitive dependency graphs before hand-rolling replacements for tiny utilities already bundled by a primary framework.

### REF-02 — Lazy-loading Paraglide's 35 locales to shrink `messages-ChIXeYGJ.js` (227 KB raw / 53 KB brotli)

- **Original claim (Lane 8 M1b):** Split the 227 KB `messages` chunk into per-locale async chunks so initial cold boot loads only the active locale (~6.4 KB raw).
- **Counterevidence (`Verified`):**
  1. Verified in `node_modules/@inlang/paraglide-js/dist/compiler/output-structure/locale-modules.js:30-32`: Paraglide v3's `locale-modules` output still generates static `import * as __ar from "./ar.js"` for all 35 locales inside `messages/_index.js`. Paraglide's only single-locale bundle mode (`experimentalStaticLocale`) requires server/edge locale routing and full page reloads — incompatible with a static offline-first SPA supporting instant runtime language switching.
  2. Building a bespoke async loader around Paraglide internals introduces async loading states/flashes on language change, breaks synchronous `useTranslate()` and `getUILocale()`, and **still requires precaching all 53 KB brotli in the Service Worker** to guarantee offline language switching in multilingual classrooms/households.
  3. Commit `12d286bf` deliberately isolated `messages` into its own precached chunk so app releases never re-download the 53 KB brotli translations.
- **Revised conclusion:** **Refuted / Skip** (`L8-09`). Retain current single precached `messages` chunk unless the catalog grows substantially beyond 134 keys or Paraglide adds first-class SPA async locale loading.
- **Engineering lesson:** Total raw KB on first install must be weighed against offline-first invariants, brotli wire size (53 KB cached once), and framework-fighting complexity.

### REF-03 — Adding a JavaScript fallback for CSS `contrast-color()` in `tile-appearance.ts`

- **Original claim (Lane 11 M1 part 2):** Add JS relative-luminance contrast computation in `tile-appearance.ts` to protect older browsers/tablets that support CSS relative colors (`rgb(from ...)`) but not `contrast-color()`.
- **Counterevidence (`Verified`):** `README.md:48` explicitly defines browser support as **Baseline Newly available** (current Chrome, Edge, Firefox, Safari; as of late 2026 `contrast-color()` became Baseline Newly available in April 2026 across Safari 26, Firefox 146+, Chrome/Edge 147+), and `docs/architecture.md:324-327` explicitly documents no-fallback CSS `contrast-color()` as an intentional architectural boundary. Computing `contrast-color()` in JS would duplicate the entire relative-color + alpha-flattening + `oklch` chroma scaling + brightness dimming + light/dark paper theme pipeline in JS, adding significant complexity and drift risk for out-of-support browsers.
- **Revised conclusion:** **Refuted / Skip** (`L11-10`). Retain CSS-native `contrast-color()`.
- **Engineering lesson:** Respect documented platform-support boundaries instead of re-implementing native CSS color engines in JavaScript.

### REF-04 — Removing `react-aria@3.53.1` or `mrmime@2.0.1` due to narrow call-site counts (2 files / 1 file)

- **Original hypothesis (examined in Lane 4):** Both dependencies appear in only 1–2 files and might be removable bloat.
- **Counterevidence (`Verified`):**
  - `react-aria` tree-shakes to only **20.17 KB raw / 7.08 KB gz** (1.8% of JS) in `dist/assets/vendor-4Azk2IeH.js` while encapsulating hundreds of lines of iOS Safari VoiceOver virtual-pointer, touch-callout, text-selection, and motor-tremor drag-out cancellation fixes (`usePress.js`, `useLongPress.js`) on the app's single destructive hold-to-clear control (`BackspaceButton`).
  - `mrmime` is **10.62 KB raw / 3.11 KB gz** with zero dependencies and handles arbitrary media formats in third-party `.obz` archives (where missing MIME types break Safari SVG/audio Blob playback).
- **Revised conclusion:** **Refuted — Explicitly Retain** both dependencies.
- **Engineering lesson:** Small call-site count does not imply low value; evaluate tree-shaken cost against real cross-browser accessibility and format-compatibility risk.

### REF-05 — Writing tests to raise V8 branch coverage in `use-message-suggestions.ts` (40%) and `suggestion-status-notice.tsx` (75%)

- **Original signal (Phase 1 baseline coverage scan):** Both files appeared among the lowest branch-coverage production files.
- **Counterevidence (`Verified` via `coverage/coverage-final.json`):** `use-message-suggestions.ts` has zero uncovered user-authored branches — all 3 uncovered branches (`L80, L81, L83`) are React Compiler memoization-cache guards. `suggestion-status-notice.tsx`'s uncovered branches are React Compiler cache guards (`L32, L37, L42`) plus unreachable `assertNever` (`L48-49`). All behavioral states are already tested.
- **Revised conclusion:** **Refuted.** Never chase compiler-generated V8 branch instrumentation.

### REF-06 — `CommunicationBoard` re-rendering every tile on message edits & `package.json` leaking into client bundle

- **Original hypotheses (Phase 1 reconnaissance):** Checking whether React Compiler actually memoized `activateTile`/`renderTile`/`<Grid>` on message edits, and whether `import { version } from "../../../package.json"` leaked `package.json` keys.
- **Counterevidence (`Verified` in `dist/assets/index-DwFWezZA.js`):**
  - React Compiler memoizes `activateTile`, `renderTile`, `getItemKey`, and `<Grid>` completely: message edits re-render **0** tiles, and focus movement re-renders only the **2** tiles whose `tabIndex` flips (`0 ↔ -1`), with `<AACSymbol>` cache-hitting inside both.
  - Rolldown tree-shook `package.json` down to `var qm="1.33.0";` with zero other keys present.
- **Revised conclusion:** **Refuted — Verified Healthy.**

### REF-07 — Out-of-scope product feature proposals (auditory scanning engine, switch-key remapping UI, dedicated Clear toolbar button)

- **Original claim (Lane 11 H4 parts 3–5):** Add an auditory scanning TTS cue system, configurable switch-key remapping settings, refractory-period slider, and a dedicated Clear button on the communication board.
- **Counterevidence (`Verified` against audit charter):** These are product/UX feature requests rather than engineering defects in existing functionality. By contrast, `BackspaceButton` rejecting `pointerType === "pen"` (`L11-04`), capture-phase `useSwitchKeys` locking keyboard users out of `AppHeader`/`Snackbar` (`L11-01`), and `SwitchScanner` `MutationObserver` missing `aria-disabled`/`isCovered` (`L11-06`) **are** genuine technical engineering defects and remain confirmed.
- **Revised conclusion:** **Excluded from engineering roadmap (`Skip`)**; keep product roadmap items separate from engineering health remediation.

---

## 2. Downgraded Findings (Kept with Reduced Scope or Priority)

### DWG-01 — `SpeechSettings` `VoiceSelect` crash blast radius ("crashes the entire AAC app" → crashes `SettingsDrawer` content)

- **Original claim (Lane 7 C2):** `SettingsDrawer` in `app-shell.tsx:52-55` has no `ErrorBoundary`, so `Intl.DisplayNames.of("en_US")` crashing in `VoiceSelect` brings down the entire AAC app.
- **Counterevidence (`Verified`):** `src/app/shell/app-drawer.tsx:59-67` wraps `{children}` of both `SettingsDrawer` and `LibraryDrawer` in `<ErrorBoundary fallback={<ErrorState title={errorTitle} />}>`. The communication board stays functional; however, **all** Settings become inaccessible (`"Couldn't load settings"`), blocking access to speech, language, tile appearance, and switch scanning.
- **Revised conclusion:** **Downgraded blast radius (Module, not System-wide); Priority remains P1** (`L2-01`) due to real-world Android/Linux trigger locking users out of all settings.

### DWG-02 — `MessageBar` white-on-white playback highlight without CSS Anchor Positioning

- **Original claim (Lane 11 M1 part 1):** Medium/High accessibility failure on browsers without CSS Anchor Positioning (`Safari <18.2`, `Firefox <147`).
- **Counterevidence (`Verified`):** CSS Anchor Positioning reached Baseline Newly available in January 2026 (Chrome 125+, Safari 18.2/26+, Firefox 147+), matching `README.md:48`'s declared browser target as of December 2026.
- **Revised conclusion:** **Downgraded to P3** (`L11-08`) — still a tiny, high-leverage 3-line `@supports (anchor-name: --a)` defensive guard worth adding for older school iPads, but not a P1/P2 defect against supported browsers.

### DWG-03 — `input.showPicker()` Safari compatibility in `use-import-board-files.ts`

- **Original claim (Lane 2 L2-08 #10 / Lane 7 M8 / Lane 9 R8):** Medium/High cross-browser failure on Safari/iOS WebKit.
- **Counterevidence (`Verified`):** `showPicker()` for `<input type="file">` shipped in Safari 18.4 (March 2025), making it Baseline Newly available in 2026, and `use-import-board-files.test.tsx` passes in both Playwright Chromium and WebKit.
- **Revised conclusion:** **Downgraded to P3** (`L9-10`) — keep only a lightweight `try/catch` + `input.click()` fallback to guard restricted WebViews / expired activation.

### DWG-04 — Cross-tab `message-draft.ts` synchronization & multi-tab simultaneous first-run `/` starter import race

- **Original claim (Lane 7 M7 / Lane 9 R9 #5):** Lack of cross-tab `storage` sync on `message-draft.ts` and simultaneous two-tab first launch creating `first-words` + `first-words-2`.
- **Counterevidence (`Verified`):** Deliberately not syncing `message-draft.ts` across tabs prevents Tab 2 from silently clobbering an active utterance being composed/spoken in Tab 1 (unlike preferences). Simultaneous sub-second dual-tab boot on a completely empty DB is an extreme edge case whose worst effect is a deletable duplicate starter set.
- **Revised conclusion:** **Downgraded to Skip** (`L7-15`).

### DWG-05 — `sanitizeColor` CSS injection vs IACVT contrast loss (`obf-to-board.ts:74-81`)

- **Original hypothesis (Lane 9):** Untrusted OBF colors interpolated into CSS expressions might enable CSS injection / exfiltration.
- **Counterevidence (`Verified`):** `tileColorStyle` is passed exclusively to React's inline `style` prop (`element.style.setProperty`), so semicolons/braces cannot break out to inject arbitrary selectors or properties, and browsers do not fetch `url()` inside invalid `background-color` custom properties. However, `CSS.supports("color", ...)` _does_ accept `var(--tile-background-color)`, `inherit`, `initial`, and `currentColor`, causing IACVT tile contrast breakage in `rgb(from ...)` / `contrast-color(...)`.
- **Revised conclusion:** **Downgraded from security/CSS-injection to P2 CSS/contrast hardening** (`L9-06`).

### DWG-06 — `aac-remote-images` opaque quota padding severity (`vite.config.ts:40-50`)

- **Original framing (Lane 7 H5 / Lane 9 R12):** 1,000 opaque entries × ~7 MB Chromium padding = ~7 GB quota exhaustion.
- **Counterevidence (`Static analysis`):** Modern browsers grant origins up to 60–80% of free disk space, so desktops with ample free storage won't easily hit quota — whereas storage-constrained 16–32 GB tablets / school Chromebooks _can_ hit quota pressure against IndexedDB (and `purgeOnQuotaError` only triggers on Cache writes, not IDB writes). Meanwhile, **permanent caching of opaque HTTP 404/429/500 responses** under `CacheFirst` with no TTL is 100% confirmed regardless of disk size.
- **Revised conclusion:** **Confirmed at P2** (`L7-08`) with realistic framing anchored on permanent opaque error caching + constrained-device quota pressure.

---

## 3. Unresolved Findings — Additional Evidence Required

These items were **not** refuted, nor could they be conclusively verified in a headless, read-only local environment without real OS speech/audio hardware or CI runner tests. They must **not** be treated as established defects or patched blindly with invasive workarounds before verification.

### UNR-01 — Desktop Chrome ~15-second cloud TTS cutoff & same-tick `synthesis.cancel()` → `synthesis.speak()` drop

- **Original claim (Lane 7 C3 / Lane 9 R5):** `speak.ts` lacks a 15-second keepalive workaround for Chrome Google cloud voices and calls `synthesis.speak()` synchronously after `synthesis.cancel()` when interrupting playback (`playback-coordinator.ts:89-108`), risking hung utterances or silent drops on some Chrome/Safari builds.
- **Why unresolved (`Uncertain`):** Headless Playwright has no live OS/cloud TTS audio synthesis daemon, so neither failure mode could be reproduced directly. Historically, naive `pause()`/`resume()` keepalive timers have caused stuttering or broken speech in Safari/Firefox, and unnecessary `setTimeout` delays after `cancel()` can break Safari/iOS user-gesture activation!
- **Required evidence before action:** Manual verification on physical hardware (Chrome on macOS/Windows/ChromeOS with both local and cloud voices at `rate = 0.5`, plus iOS Safari) testing rapid tile tapping and >20-second utterances. _(Note: Implementing `L7-03`'s `localService: true` preference already eliminates cloud-voice exposure for default offline/online users!)_

### UNR-02 — iOS/iPadOS Safari autoplay `NotAllowedError` on multi-step mixed TTS + `HTMLAudioElement` playback

- **Original claim (Lane 7 H7 part 2):** In a message containing `[speech step, audio step]` or `[audio step 1, audio step 2]`, `new Audio(src); audio.play()` after `await`ing step 1 executes outside the original tap's transient user activation and may reject with `NotAllowedError` on iOS/iPadOS Safari.
- **Why unresolved (`Uncertain`):** Playwright WebKit on macOS does not enforce iOS Safari's hardware autoplay gesture policy identically to real iOS/iPadOS Safari.
- **Required evidence before action:** Test a 2-step `[text tile, recorded-sound tile]` message on a physical iPhone/iPad running current iOS Safari; if `NotAllowedError` reproduces, prime/reuse a single unlocked `HTMLAudioElement` synchronously inside `play()`.

### UNR-03 — Playwright Linux WebKit Service Worker support in GitHub Actions CI

- **Original claim (Lane 5 L5-04):** Add a `webkit` project to `playwright.config.ts` to run `e2e/pwa-offline.spec.ts` in WebKit.
- **Why unresolved (`Uncertain`):** While CI already installs Playwright WebKit (`ci.yml:35`), Playwright's Linux WebKit build has historically differed from macOS Safari in `context.setOffline(true)` + Service Worker interception behavior.
- **Required evidence before action:** Run `e2e/` on a PR branch with a WebKit project in GitHub Actions `ubuntu-latest`. If Linux WebKit SW interception is unsupported, run manifest, `theme-init.js`, and OBZ export download E2E specs in both Chromium and WebKit while keeping SW offline specs on Chromium.

### UNR-04 — Sherlock VS Code extension compatibility with relative `./node_modules/...` Inlang plugin paths

- **Original claim (Lane 4 L4-01 / Lane 10 L10-01):** Point both entries in `project.inlang/settings.json` (`plugin-message-format` and `plugin-m-function-matcher`) to `./node_modules/...`.
- **Why unresolved (`Uncertain`):** Verified in `node_modules/@inlang/sdk/dist/project/directoryPlugins.js:28-65` that `@inlang/paraglide-js` CLI & Vite plugin natively load relative `./node_modules/...` paths. However, the VS Code Sherlock extension (`inlang.vs-code-extension`) was not executed locally to confirm whether it resolves local relative paths for `plugin-m-function-matcher`.
- **Required evidence before action:** Test locally in VS Code with Sherlock enabled before committing `L4-01`; at minimum, `plugin-message-format` can move immediately to local `devDependencies` (and if Sherlock requires no matcher or supports local paths, remove the CDN URL for `plugin-m-function-matcher` too).

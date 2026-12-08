# Lane 9: Reliability, Security & Engineering Footguns

## Scope & Methodology

- **Areas inspected:** All untrusted client-side trust boundaries (`netlify.toml`, `index.html`, `public/theme-init.js`, `?board=` URL import, local/dropped/launched `.obf`/`.obz` import, `obf-to-board.ts`, `tile-appearance.ts`, `board-set-export.ts`, `board-set-info-dialog.tsx`, `external-link.tsx`, `html-to-text.ts`, `project.inlang/settings.json`), plus all concurrency, startup, storage, playback, translation, and error-handling paths.
- **Threat model proportionality:** Pure client-side static SPA with zero backend, zero accounts, zero user auth, and zero telemetry. Server-side vulnerability classes (SSRF, SQLi) do not apply; audit focused on client-side XSS/CSP/CSS/MIME/zip-bomb/host-spoofing/supply-chain and high-consequence reliability footguns.

## Verdict & Verified-Safe Security Controls to Retain

Security posture is **notably strong**:

- **`netlify.toml:17-27` (`Verified`):** Tight CSP (`default-src 'self'`, `script-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`), HSTS (`max-age=31536000; includeSubDomains`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `X-Frame-Options: DENY`, `COOP: same-origin`, `CORP: same-origin`. `'unsafe-inline'` in `style-src` and `blob:` in `worker-src` are accurately documented and necessary for Emotion and `fflate` workers.
- **`?board=` confirmation boundary (`Verified`):** `rootIndexLoader` never fetches `?board=`; `rootIndexAction` requires in-app POST confirmation; `redirect: "manual"` prevents unconfirmed cross-host redirects; `frame-ancestors 'none'` blocks clickjacking.
- **OBF metadata rendering (`Verified`):** Zero `dangerouslySetInnerHTML`, zero untrusted `href` sinks (`ExternalLink` only links to two hardcoded GitHub HTTPS URLs with `rel="noopener noreferrer"`).

Real security & reliability risks are concentrated in **build supply chain**, **unguarded startup/storage APIs**, **concurrency races**, **spoofed-header ZIP DoS**, and **CSS/MIME trust-boundary hardening**.

---

## Detailed Findings

### L9-01 — Unverified remote JS execution from `cdn.jsdelivr.net` during install & build

- **Lane:** Lane 9 (Reliability, security & engineering footguns)
- **Status:** **Confirmed (P1)** — Verified directly in `node_modules/@inlang/sdk/dist/project/createCatalogLoader.js:352, 389-391`. Full analysis and remediation tracked in **`L4-01`** / **`L10-01`**.

---

### L9-02 — Overlapping `refreshBoardSets()` race + `getAssetURL` vs `revokeAssetURLsExcept` concurrent delete leak/stale blob

- **Lane:** Lane 9 (Reliability, security & engineering footguns) — _Cross-references: L1-01, L7-08_
- **Affected scope:** `src/features/library/board-sets/board-sets-store.ts`, `src/features/library/storage/asset-urls.ts`.
- **Source locations:** `src/features/library/board-sets/board-sets-store.ts:32-45`; `src/features/library/storage/asset-urls.ts:17-55, 97-110`.
- **Evidence & explanation:** `Verified`.
  1. Overlapping `refreshBoardSets()` calls lack a latest-wins generation guard: an older read resolving after `addBoardSet()` overwrites `boardSetsStore` with stale data and revokes the new set's active `blob:` URLs (`L1-01`).
  2. In `asset-urls.ts:17-55`, if `getAssetURL(setId, path)` is awaiting `getAssetBlob()` while `deleteBoardSet(setId)` commits and runs `revokeAssetURLsExcept()`, `ensureAssetURL()` resumes afterward and caches a leaked `blob:` URL for the deleted set. If a new board set later reuses `setId`, `urlsByBoardSetId` serves the **stale blob from the deleted set**!
- **Root cause:** Missing monotonic generation/epoch guards across async IDB reads and synchronous URL cache revocations.
- **High-consequence:** Yes (breaks displayed images/sounds or leaks/serves stale blobs from deleted sets).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Add a monotonic `refreshGeneration` in `board-sets-store.ts` (`L1-01`), and add a monotonic `revocationEpoch` (or per-`boardSetId` revocation counter) in `asset-urls.ts`: capture epoch before `await getAssetBlob()`; if epoch advanced before `ensureAssetURL()`, skip caching (or immediately verify/skip) so deleted sets can never re-enter `urlsByBoardSetId`.
- **Alternatives & trade-offs:** None — ~8 lines of code cleanly close the race window.
- **Impact:** Eliminates both premature revocation of active sets and post-delete stale-blob leaks.
- **Blast radius:** Local (2 files).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Pair with `L1-01`.
- **Required verification before implementation:** Add race tests in `board-sets-store.test.ts` and `asset-urls.test.ts` (pause `getAssetBlob` while `deleteBoardSet` runs, then resume and verify the deleted set is NOT re-cached).
- **Success criteria:** Deleted board sets cannot re-populate `urlsByBoardSetId` or `assetKeysByURL`; stale refreshes never revoke live sets.
- **Adversarial review status:** **Confirmed**.

---

### L9-03 — `VoiceSelect` crash (`RangeError`) & synchronous `URL.revokeObjectURL` after `link.click()`

- **Lane:** Lane 9 (Reliability, security & engineering footguns)
- **Status:** **Confirmed (P1)** — Tracked and deduplicated under **`L2-01`** (`VoiceSelect` `Intl.DisplayNames.of` crash) and **`L7-04`** (`saveFile` deferred `revokeObjectURL` + filename sanitization).

---

### L9-04 — Unguarded browser platform APIs on startup and write paths (`theme-init.js`, `BroadcastChannel`, `storage.persist()`, `persisted-store.ts`)

- **Lane:** Lane 9 (Reliability, security & engineering footguns) — _Cross-references: L1-01, L6-04, L7-13_
- **Affected scope:** `public/theme-init.js`, `src/features/library/board-sets/board-sets-store.ts`, `src/features/library/storage/request-persistent-storage.ts`, `src/shared/stores/persisted-store.ts`.
- **Source locations:** `public/theme-init.js:4`; `src/features/library/board-sets/board-sets-store.ts:30`; `src/features/library/storage/request-persistent-storage.ts:7`; `src/shared/stores/persisted-store.ts:45`.
- **Evidence & explanation:** `Verified`.
  1. `public/theme-init.js:4`: `localStorage.getItem("mui-mode")` has no `try/catch` (the only unguarded `localStorage` read in the repo). When storage is restricted/sandboxed, `SecurityError` aborts the blocking `<head>` script before adding `.dark`/`.light` (causing FOUC/wrong `color-scheme` and a top-level runtime error). Also, unknown values fall through to `"light"` instead of `"system"`.
  2. `board-sets-store.ts:30`: `new BroadcastChannel("board-sets-sync")` runs unconditionally at module load — throws and crashes startup if `BroadcastChannel` is absent or restricted in an embedded WebView.
  3. `request-persistent-storage.ts:7`: `void navigator.storage.persist()` has neither optional chaining (`navigator.storage?.persist?.()`) nor `.catch(() => undefined)`. If `persist` is absent in a secure context, a synchronous `TypeError` aborts `addBoardSet()` (`board-sets-store.ts:64`) **after** IndexedDB commit and **before** `syncBoardSets()`, leaving the UI stale and reporting a false import error; if it rejects, it emits an unhandled promise rejection.
  4. `persisted-store.ts:45`: `event.storageArea !== localStorage` accesses the `localStorage` getter outside `try/catch`.
- **Root cause:** Missing defensive guards on optional/permission-gated Web Platform APIs.
- **High-consequence:** Yes (startup boot reliability and post-import UI consistency).
- **Should this be fixed?** Yes — trivial, zero-risk hardening (~15 lines across 4 files).
- **Action:** Improve
- **Target state:** Wrap `public/theme-init.js` `localStorage.getItem` in `try/catch` (defaulting unknown values to `"system"`); guard `BroadcastChannel` with feature check + `try/catch` (paired with `L1-01`); change `request-persistent-storage.ts:7` to `void navigator.storage?.persist?.().catch(() => undefined)`; guard `persisted-store.ts:45` in `try/catch`.
- **Alternatives & trade-offs:** None.
- **Impact:** Prevents crashes and unhandled rejections in restricted/private/sandboxed browser contexts.
- **Blast radius:** Local (4 small files).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add unit tests covering throwing `localStorage` in `persisted-store.test.ts`, missing/rejecting `navigator.storage.persist`, unavailable `BroadcastChannel`, and add `theme-init.js` coverage in Playwright E2E (`L5-04`).
- **Success criteria:** All four sites degrade gracefully with zero uncaught errors or unhandled rejections when storage/channel APIs are restricted.
- **Adversarial review status:** **Confirmed**.

---

### L9-05 — Spoofed-header OBZ zip bomb bypasses `BOARD_FILE_IMPORT_LIMITS` into synchronous main-thread `fflate.inflateSync` CPU DoS

- **Lane:** Lane 9 (Reliability, security & engineering footguns) — _Cross-references: L7-09_
- **Affected scope:** `src/features/library/import/board-file-import.ts`, upstream `@shayc/open-board-format@2.0.0`.
- **Source locations:** `src/features/library/import/board-file-import.ts:38-42, 61-64`; `node_modules/@shayc/open-board-format/dist/index.mjs:481-539, 962-972`; `node_modules/fflate/esm/browser.js:2620-2629`.
- **Evidence & explanation:** `Verified` (**empirically reproduced in Node against installed `fflate`!**). `BOARD_FILE_IMPORT_LIMITS` checks `maxEntrySize` and `maxTotalOriginalSize` solely against the untrusted **declared** ZIP header `file.originalSize`. When a malicious `.obz` declares `originalSize = 1` for a compressed deflate stream of zeroes (`su < 524288`), `fflate` allocates a fixed 1-byte buffer (preventing heap OOM) **but runs `inflateSync` synchronously on the main thread** iterating through the full inflated backreferences: empirically tested, a **51 KB** deflate stream expanding to **50 MB** blocked the main thread for **218 ms** and silently returned `out.length = 1` without throwing! A ~10 MB spoofed-header entry (~10 GB zeros) can freeze the browser tab for 40+ seconds. Additionally, local `.obf` files have no raw `file.size` cap before full buffering + `JSON.parse`.
- **Root cause:** Trusting ZIP central-directory `originalSize` headers instead of enforcing actual inflated byte counts and capping raw file size.
- **High-consequence:** Yes (untrusted `.obf`/`.obz` import boundary).
- **Should this be fixed?** Yes — cap local `file.size` in `board-file-import.ts` immediately, and enforce actual inflated byte count in `@shayc/open-board-format` (same author!).
- **Action:** Improve
- **Target state:** Enforce a raw `file.size` cap (e.g., `MAX_BOARD_FILE_DOWNLOAD_BYTES` = 150 MB for `.obz`, e.g., 50 MB for `.obf`) before calling `loadBoard(file)`, and update `@shayc/open-board-format`'s unzip path to stream-inflate with an actual output byte limit (failing immediately if inflated bytes exceed `originalSize` or `maxEntrySize`/`maxTotalOriginalSize`).
- **Alternatives & trade-offs:** Capping `file.size` alone prevents massive uncompressed `.obf` bombs; fixing `@shayc/open-board-format` (owned by the same maintainer) eliminates spoofed-header deflate CPU DoS completely.
- **Impact:** Closes a verified main-thread freeze & silent-truncation bypass on untrusted `.obz` archives.
- **Blast radius:** Local (`board-file-import.ts` + upstream `@shayc/open-board-format`).
- **Effort:** S (app size cap) / M (upstream streaming limit in `@shayc/open-board-format`).
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Upstream release of `@shayc/open-board-format` for the deflate-stream byte counter.
- **Required verification before implementation:** Add a test with a spoofed-header compressed entry (5 MB zeros declaring `originalSize = 1`) asserting fast rejection rather than silent 1-byte truncation.
- **Success criteria:** Oversized `.obf` files and spoofed-header `.obz` deflate bombs fail fast with `archive-too-large` / error instead of freezing the main thread.
- **Adversarial review status:** **Confirmed** (51 KB → 50 MB `inflateSync` directly executed and timed at 218 ms returning 1 byte!).

---

### L9-06 — `sanitizeColor` accepts `var(...)` and CSS-wide keywords into `rgb(from ...)` / `oklch(from ...)`, causing IACVT tile contrast breakage

- **Lane:** Lane 9 (Reliability, security & engineering footguns) — _Cross-references: L11_
- **Affected scope:** `src/features/library/obf/obf-to-board.ts`, `src/features/board/tile/tile-appearance.ts`.
- **Source locations:** `src/features/library/obf/obf-to-board.ts:74-81`; `src/features/board/tile/tile-appearance.ts:21-38, 111-127`.
- **Evidence & explanation:** `Static analysis` (per CSS Values & Custom Properties specs; note: there is **no** stylesheet breakout / XSS because `tileColorStyle` goes exclusively into React's inline `style` object, `Verified`). However, `CSS.supports("color", color)` returns `true` for `var(--tile-background-color)` (custom-property cycle!), `var(--anything)`, `inherit`, `initial`, `unset`, `revert`, `revert-layer`, and `currentColor`. When interpolated into `rgb(from ${color} ...)` and assigned to `--tile-background-color`, `--tile-background-color` is defined with an invalid/cyclic color expression — preventing the `var(--tile-background-color, paper)` fallback from triggering and turning both `backgroundColor` and `color: contrast-color(...)` **IACVT** (breaking tile background and accessible contrast).
- **Root cause:** `CSS.supports("color", color)` validates standalone property syntax, not concrete `<color>` validity inside CSS relative-color syntax.
- **High-consequence:** Yes (untrusted OBF styling boundary affecting accessible tile contrast).
- **Should this be fixed?** Yes — 3-line fix.
- **Action:** Improve
- **Target state:** Reject `var(`, `env(`, CSS-wide keywords (`inherit`, `initial`, `unset`, `revert`, `revert-layer`), and `currentcolor` (case-insensitive), and validate directly with `CSS.supports("color", \`rgb(from ${color} r g b)\`)` so only concrete colors valid in relative-color syntax pass.
- **Alternatives & trade-offs:** None — strictly tighter, zero runtime cost.
- **Impact:** Prevents malformed/malicious OBF colors from breaking tile rendering or contrast via IACVT.
- **Blast radius:** Local (`obf-to-board.ts`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add tests in `obf-to-board.test.ts` verifying `"var(--tile-background-color)"`, `"var(--x)"`, `"inherit"`, `"initial"`, and `"currentColor"` are rejected (`undefined`), while valid hex/rgb/hsl/oklch/named colors still pass in Chromium and WebKit.
- **Success criteria:** Only concrete colors valid in `rgb(from ...)` pass `sanitizeColor`.
- **Adversarial review status:** **Confirmed** (CSS injection overstated aspect verified safe via inline `style`; IACVT contrast breakage confirmed).

---

### L9-07 — Translation coordinator queue/abort footguns (`board-translation-coordinator.ts` + `translate-board-sets.ts`)

- **Lane:** Lane 9 (Reliability, security & engineering footguns) — _Cross-references: L8-02, L12-03, L12-08_
- **Affected scope:** `src/features/library/translation/board-translation-coordinator.ts`, `src/features/library/translation/translate-board-sets.ts`.
- **Source locations:** `src/features/library/translation/board-translation-coordinator.ts:22-42, 55-65`; `src/features/library/translation/translate-board-sets.ts:64, 79-86`.
- **Evidence & explanation:** `Verified`.
  1. `run.queue.then(async () => ...)` (`board-translation-coordinator.ts:29-41`) does not check `if (run.abortController.signal.aborted) return;` before invoking queued passes — causing a superseded pass to execute `useEffectEvent` `translate()` (reading the _new_ language with the _old_ aborted signal!).
  2. `finally` sets `isTranslating` to `false` between back-to-back queued passes on the same run (UI notice flicker).
  3. `catch` calls `reportError(error)` without suppressing `AbortError` if a pass throws on abort.
  4. `translateBoardSet` (`translate-board-sets.ts:64`) omits a `signal.aborted` check after `await listBoards(boardSet.id)`.
- **Root cause:** Missing pre-execution abort guard and active-pass counter in the coordinator queue.
- **High-consequence:** No (optional Built-in AI translation).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Short-circuit queued passes if `run.abortController.signal.aborted`, track pending pass count per run so `isTranslating` clears only when the last pass settles, suppress `AbortError` in `catch`, and check `signal.aborted` after `listBoards`.
- **Alternatives & trade-offs:** None.
- **Impact:** Eliminates stale-signal pass invocations, UI flicker, and spurious abort `reportError` calls.
- **Blast radius:** Local (2 files).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Coordinate with `L8-02` and `L12-03`.
- **Required verification before implementation:** Add tests in `board-translation-coordinator.test.ts` verifying aborted queued passes do not invoke `pass` and consecutive queued passes do not flicker `isTranslating`.
- **Success criteria:** Aborted passes never run; `isTranslating` stays steady across queued passes.
- **Adversarial review status:** **Confirmed**.

---

### L9-08 — Defense-in-depth at untrusted media & URL boundaries (active MIME types on same-origin `blob:` URLs, `resolveMediaSrc` schemes, credentialed `?board=` URLs)

- **Lane:** Lane 9 (Reliability, security & engineering footguns) — _Cross-references: L7-10_
- **Affected scope:** `src/features/library/import/board-file-import.ts`, `src/features/library/obf/obf-to-board.ts`, `src/features/library/import/import-from-url.ts`.
- **Source locations:** `src/features/library/import/board-file-import.ts:98-112`; `src/features/library/obf/obf-to-board.ts:42-50`; `src/features/library/import/import-from-url.ts:26-44`.
- **Evidence & explanation:** `Static analysis` (existing mitigations verified: asset URLs only render in `<img pointer-events: none>` and `new Audio()`, and `netlify.toml` CSP `script-src 'self'` protects same-origin `blob:` documents). Three clean defense-in-depth gaps:
  1. `buildAssetInputs` assigns arbitrary `mrmime` MIME types (`text/html`, `application/xhtml+xml`, `text/javascript`) to non-media files inside untrusted `.obz` archives, which `ensureAssetURL` mints as same-origin `blob:` URLs. Allowlisting `image/*` and `audio/*` (falling back to `application/octet-stream` for non-media) prevents active document/script MIME types on same-origin blobs.
  2. `resolveMediaSrc` (`obf-to-board.ts:49`) returns `media.data` and `media.url` without scheme checks (`OBFMediaSchema` allows arbitrary `z.string()` in `data` and `javascript:`/`http:`/`file:` in `url`). Constraining `media.data` to `data:image/` (or `data:audio/` for sounds) and `media.url` to `https:` (or same-origin `http:`) prevents relative same-origin path probes or `http:` mixed-content attempts.
  3. `parseBoardFileURL` (`import-from-url.ts:26-44`) accepts credentialed URLs (`https://user:pass@host/...`), which only fail later inside `fetch()` _after_ user confirmation; rejecting `resolved.username || resolved.password` fails cleanly upfront.
- **Root cause:** Relying solely on downstream CSP/`<img>` sandboxing rather than validating media MIME/URL schemes on ingestion.
- **High-consequence:** No (defense-in-depth on top of strong CSP).
- **Should this be fixed?** Yes (P2–P3; tiny, clean hardening).
- **Action:** Improve
- **Target state:** Allowlist `image/*` and `audio/*` MIME types in `buildAssetInputs` (paired with `L7-10`), validate `media.data`/`media.url` schemes in `resolveMediaSrc` (and `parseSavedPart`), and reject `username`/`password` in `isAllowedBoardFileURL`.
- **Alternatives & trade-offs:** Preserve `image/svg+xml` strictly for images (Mulberry/Quick Core symbols include 778 SVGs!).
- **Impact:** Tightens defense-in-depth across untrusted OBF/OBZ ingestion without breaking any legitimate boards.
- **Blast radius:** Local (3 functions).
- **Effort:** S
- **Regression risk:** Low (ensure `image/svg+xml` and all standard image/audio `data:` URIs remain permitted!).
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Pair with `L7-10`.
- **Required verification before implementation:** Run `obf-to-board.test.ts`, `board-file-import.test.ts`, `import-from-url.test.ts`, and verify `first-words.obz`, `quick-core-24.obz`, `quick-core-60.obz` still load all SVG/PNG/JPEG symbols cleanly.
- **Success criteria:** Non-media MIME types store as `application/octet-stream`; non-`data:(image|audio)/` and non-`https:` media URLs rejected; credentialed `?board=` URLs rejected pre-confirmation.
- **Adversarial review status:** **Confirmed**.

---

## Compact P3 Summary Table

| ID        | Item                                                                                                                                                                                                               | Source                                                                                | Action  | Priority | Adversarial Verdict & Notes                                                                                                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- | ------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L9-09** | `htmlToText` uses `innerText` on an inert `DOMParser` document (falls back to `textContent`, leaking `<style>`/`<script>` text as plain text and losing `<br>`/`<p>` line breaks despite `whiteSpace: "pre-line"`) | `src/shared/utils/html-to-text.ts:1-5`, `board-set-info-dialog.tsx:52`                | Improve | P3       | Strip `script`/`style`/`noscript` elements and convert `<br>` / block boundaries to newlines.                                                                                                                                           |
| **L9-10** | Defensive `try/catch` + `input.click()` fallback around `input.showPicker()` in `pickBoardFiles()` & `.catch(() => undefined)` on `void response.body?.cancel()`                                                   | `src/features/library/import/use-import-board-files.ts:113`, `import-from-url.ts:142` | Improve | P3       | **Downgraded** from Medium during adversarial review (`showPicker()` for `type="file"` IS Baseline Newly available since Safari 18.4, March 2025; keeping a fallback `try/catch` prevents unhandled rejections in restricted WebViews). |
| **L9-11** | `MessageSuggestions` `<ErrorBoundary fallback={null}>` stays permanently tripped after one render error until page unmount                                                                                         | `src/features/board/communication-board.tsx:162`                                      | Improve | P3       | Optional `resetKey` (e.g., `language`) if desired; low impact since AI failures rarely throw during render.                                                                                                                             |

# Regression-Prevention & Verification Strategy (Safety Net)

This safety net defines the invariants, characterization tests, behavioral decisions, differential checks, and rollback controls required to execute `./audit/roadmap.md` without introducing silent regressions in **HIGH-CONSEQUENCE** AAC functionality.

---

## 1. Non-Negotiable Behaviors, Interfaces & Invariants to Preserve

Every PR implementing roadmap items MUST preserve:

1. **Zero-network, zero-AI core communication (`docs/architecture.md:29-32`):** Reading, navigating, composing, and speaking with on-device voices work 100% offline with all Built-in AI APIs absent.
2. **Zero backend / zero telemetry / zero undisclosed network transmission (`docs/architecture.md:33-38`):** No analytics, no external URLs fetched without user confirmation (`?board=`), `redirect: "manual"` preserved, `Referrer-Policy: no-referrer` preserved.
3. **Persisted data backward compatibility:**
   - Existing IndexedDB `boards-db` `v1` records (`boardSets`, `boards`, `assets` with `ArrayBuffer` bytes) MUST continue opening and exporting cleanly without wiping user data (`L7-01`, `L8-01`, `L8-04`).
   - Existing `localStorage` keys and JSON shapes (`message-draft`, `language`, `speech-preferences`, `message-preferences`, `tile-preferences`, `scanning-preferences`, `suggestion-preferences`, `onboarding`, `mui-mode`) MUST remain backward-compatible (`L1-02`, `L6-01`, `L7-07`).
4. **Message & navigation continuity (`L2-05`, `L8-05`):** Composed `Message` parts (including recorded audio/images) and undo stack survive folder links and board switches; `CommunicationBoard` remains mounted across intra-set navigations.
5. **OBF/OBZ format compatibility:**
   - Single `.obf` and archived `.obz` imports preserve stored OBF fields (`obfToBoard` remains read-time projection).
   - Exported `.obz` files keep original media IDs when collision-free (`L7-05`), use `application/octet-stream` for Safari (`L7-04`), and remain valid archives importable by external OBF tools.
   - `obfToBoard` keeps its intentional `path > data > url` precedence (`obf-to-board.test.ts:362`) and SVG (`image/svg+xml`) rendering for bundled Mulberry/Quick Core symbols (`L9-08`).
6. **React Compiler hot-path memoization (`L8`):** Tapping tiles must NOT cause `<Grid>` / unrelated `<Tile>`s to re-render on message edits or speech cue updates (`communication-board.tsx:100`, `playback-provider.test.tsx:320-362`).
7. **Accessibility & platform workarounds:** All 10 verified browser workarounds (`03-dead-code-quality.md`), `axe-core` zero violations + zero unreviewed `incomplete`, WCAG 4.5:1/3:1 `contrast.ts` pixel checks, `focusableDisabledProps` keyboard focus retention, and `react-aria` iOS/VoiceOver/tremor long-press handling.
8. **35-locale i18n parity:** Any added/changed UI string updates `messages/en.json` and all 34 sibling catalogs together (`AGENTS.md:99-108`).

---

## 2. Explicit Behavioral Decisions Required Before Implementation

These findings involve intentional existing behavior or product-level trade-offs — **do NOT silently change behavior without maintainer sign-off**:

| Decision ID | Related Finding(s)                                                            | Existing Behavior                                                                                                                                                                                                                                                                                                                                     | Decision Needed                                                                                                                                                                                                                                                                                                                                                          |
| ----------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **DEC-01**  | `L11-01` (Switch scanning & `AppHeader`)                                      | `useSwitchKeys` claims `Space`/`Enter` globally on `document` even when focus is on an outside button (`switch-scanner.test.tsx:397-408`), preventing accidental re-activation of `Open settings` after closing Settings — at the cost of locking keyboard users out of `AppHeader`/`Snackbar` and trapping switch users inside `CommunicationBoard`. | Choose between **(A)** expanding `ScanningScope` to include `AppHeader` + visible `Snackbar` (making Settings/Library scannable for switch users too, placed last in scan order so communication stays first) vs **(B)** moving focus into the board on drawer close and letting `Enter`/`Space` activate non-board controls when explicitly focused via keyboard `Tab`. |
| **DEC-02**  | `L12-07` (Locale-less OBF boards)                                             | `getSourceLanguage()` (`board-in-language.ts:42-44`) defaults `board.locale === undefined` to `"en"`, causing non-English locale-less boards to be translated `"en" → target`.                                                                                                                                                                        | Confirm whether to **(A)** run on-device `LanguageDetector` when `board.locale === undefined` (falling back to skipping auto-translation when unavailable/uncertain) vs **(B)** never auto-translate boards with `locale === undefined`.                                                                                                                                 |
| **DEC-03**  | `L7-03` (Default voice ranking)                                               | `resolve-voice.ts:34` picks `candidates.find(v => v.default) ?? candidates[0]`, ignoring `voice.localService`.                                                                                                                                                                                                                                        | Confirm ranking order when no `savedVoiceURI` is set: `default && localService` → `localService` → `default` → `candidates[0]` (changes default desktop Chrome timbre when online from Google cloud voice to local OS voice, in exchange for guaranteed offline speech & zero cloud TTS transmission).                                                                   |
| **DEC-04**  | `L12-03` (Board translation activation UI)                                    | `translateBoardSets` swallows `MissingUserActivationError` silently.                                                                                                                                                                                                                                                                                  | Confirm UI placement and copy for `"Translate boards"` / `"Enable translation"` recovery button (in `BoardTranslationNotice` inside `LanguageSettings`, and optionally whether to surface anywhere else) across all 35 locales.                                                                                                                                          |
| **DEC-05**  | `L2-05` / `L8-05` (Deleted set's tile in live `MessageBar`)                   | Deleting Board Set A immediately revokes Set A's `blob:` URLs while `MessageBar` retains live parts from Set A.                                                                                                                                                                                                                                       | Confirm whether to **(A)** keep `MessageBar`-referenced `blob:` URLs alive until the message clears/unmounts, or **(B)** strip dead `imageSrc`/`soundSrc` from live `useMessage` parts when Set A is deleted (matching post-reload `restoreMessageDraft` behavior).                                                                                                      |
| **DEC-06**  | Track B infra changes (`L4-01`, `L4-02`, `L4-03`, `L1-03`, `L10-02`–`L10-04`) | Touch `package.json`, `vite.config.ts`, `oxlint.config.ts`, `netlify.toml`, `.github/workflows/*`.                                                                                                                                                                                                                                                    | Explicit maintainer sign-off required per `AGENTS.md` Boundaries.                                                                                                                                                                                                                                                                                                        |

---

## 3. Characterization & Regression Tests to Write BEFORE Refactoring

Write failing tests first (red → green) for every HIGH-CONSEQUENCE area before editing production code:

1. **Speech & Locale (`A1`, `A4`):**
   - `speech-settings.test.tsx`: `stubVoices([{ lang: "en_US", ... }, { lang: "en-US", ... }, { lang: "en_GB", ... }, { lang: "", ... }])` renders cleanly without tripping `ErrorBoundary` and merges `"en_US"` + `"en-US"`.
   - `locale.test.ts` & `speech-store.test.ts`: `"iw-IL"` → `"he"`, `"in-ID"` → `"id"`, `""` produces no empty bucket; malformed tags (`"???"`, `"en_US"`, `""`) never throw.
   - `language-store.test.ts` & `board-selector.test.tsx`: `localStorage["language"] = JSON.stringify("toString")` and `JSON.stringify("not_valid!")` safely fall back without `RangeError` or `TypeError`.
   - `speak.test.ts` + `stub-speech.ts`: `synthesis.cancel()` synchronously firing `SpeechSynthesisErrorEvent("error", { error: "canceled" })` resolves `speak()` cleanly (never rejects).
   - `plan-playback.test.ts:146-163`: Fix tautological test to pass `part.language: "es"` vs `defaultLanguage: "en"` (plus `undefined` fallback).
2. **Storage, Concurrency & Startup (`A2`, `C2`):**
   - `board-sets-store.test.ts`: (a) Slow `refreshBoardSets()` #1 resolving _after_ `addBoardSet()` #2 must not overwrite store or revoke Set #2's URLs; (b) incoming `BroadcastChannel("board-sets-sync")` refreshes store and revokes deleted set's URLs.
   - `asset-urls.test.ts`: In-flight `getAssetURL(setA, path)` paused across `deleteBoardSet(setA)` must not re-cache `setA`'s blob URL after resume.
   - `boards-db.test.ts`: `VersionError` on pre-existing v2 DB, `blocking()` close, `terminated()` automatic reopen on next read, and recovery after transient `openDB` rejection.
   - `persisted-store.test.ts`: Throwing `localStorage.getItem` / `setItem` (`SecurityError` / `QuotaExceededError`) keeps in-memory store reactive.
3. **Export, Import & Routing (`C1`, `C2`):**
   - `board-set-export.test.ts`: (a) Multi-board OBZ where Board 1 and Board 2 both use `image.id = "1"` pointing to distinct paths exports and re-imports with both distinct images intact; (b) byte-for-byte image + sound round-trip check; (c) 300-char / slash-containing `boardSet.name` clamps and ends with `.obz`.
   - `board-paths.test.ts` & `board-file-import.test.ts`: `"..obz"`, `"...obz"`, OBF `board.id = ".."`, and 255-char filename with emoji straddling index 255 all import and produce navigable paths without `URIError`, 404, or redirect loop.
   - `normalize-asset-path.test.ts`: `"./images/a.png"` → `"images/a.png"`; `"../escape.png"`, `"a/../b.png"`, `"images/"`, `"."` → `""`.
   - `obf-to-board.test.ts`: `sanitizeColor` rejects `"var(--tile-background-color)"`, `"inherit"`, `"initial"`, `"currentColor"`; `resolveMediaSrc` rejects `javascript:`/`http:` URLs and non-media `data:text/html` while keeping `data:image/svg+xml` and `https:`.
   - `message-draft.test.ts`: `QuotaExceededError` on oversized inline `data:` URI degrades to saving text/vocalization rather than wiping draft.
   - `play-audio.test.ts`: Stalled remote audio (no `playing` event) times out cleanly into TTS fallback; actively playing 30-second audio does NOT time out.
4. **Accessibility & i18n (`A3`, `D1`, `D2`):**
   - `resolve-board-shortcut.test.ts`: `Ctrl+Alt+Backspace` (`VO+Delete`), `Ctrl+Alt+Enter`, `Shift+Backspace`, `Alt+Backspace`, `Shift+Escape` all return `null`.
   - RTL safe-area test (`he`): verify `paddingLeft` pairs with `safe-area-inset-left` and `LibraryDrawer` (`anchor="left"`) pairs with `safe-area-inset-right`.
   - `select-suggestion-phrases.test.ts`: `"   "`, `"."`, `"。"` filtered out; Hebrew `"ד\"ר"` preserved.
   - `backspace-button.test.tsx`: `PointerEvent("pointerdown", { pointerType: "pen" })` held 600ms fires `onLongPress` once and does not fire `onPress`.
   - `message-bar.test.tsx`: Image-only tile with `label: "", vocalization: "Help"` has accessible text and visible playback highlight.
   - `switch-scanner.test.tsx`: Step-scan highlight clears immediately when Settings opens; async `aria-disabled="true"` updates highlight; wide-row exit step does not snap scroll to column 1.

---

## 4. Differential Testing & Selective Mutation Validation

### Where Differential Testing Applies

1. **Inlang local vs CDN compilation (`B1` / `L4-01`):** Compare the complete generated `src/paraglide/` directory tree before and after switching `project.inlang/settings.json` to local `devDependencies` (`diff -rq`) — output must be **100% byte-identical**.
2. **Bulk OBZ export optimization (`C1` / `L8-01`):** Run old `readStoredAssets` vs new single-transaction `ArrayBuffer` reader on `first-words.obz`, `quick-core-24.obz`, and `quick-core-60.obz` — output `Map<string, Uint8Array>` entries and extracted re-import boards/assets must be **100% byte-identical**.
3. **Batched IDB import writes (`C2` / `L8-04`):** Compare stored `boardSets`, `boards`, and `assets` records after importing `quick-core-60.obz` under sequential vs batched `put()`, plus verify both roll back to 0 records on injected mid-batch failure.
4. **Locale display consolidation (`A1` / `L2-01`):** Verify consolidated `getLocaleDisplayName(locale, uiLocale)` produces identical output to `Intl.DisplayNames` on all valid BCP-47 tags (`en-US`, `en-GB`, `fa-IR`, `zh-Hans-CN`, `he-IL`) while normalizing underscores and never throwing on invalid tags.

### Where Selective Mutation Testing Validates Test Strength

Full-repo mutation testing is disproportionate; apply **manual/targeted 1-line fault injection** during PR review on 5 critical guards:

1. `plan-playback.ts`: Replace `part.language` with `defaultLanguage` on audio fallback → verify fixed `plan-playback.test.ts:146` fails.
2. `speak.ts`: Swap `finish()` and `synthesis.cancel()` back → verify hardened `stubSpeech` fails `speak.test.ts`.
3. `board-set-storage.ts` (`L8-04` batched puts): Throw synchronously on write #50 of 100 → verify 0 committed records AND 0 unhandled promise rejections.
4. `resolve-board-shortcut.ts`: Remove `event.altKey` guard → verify `VO+Delete` test fails.
5. `select-suggestion-phrases.ts`: Remove `!key` check → verify `"   "` / `"."` tests fail.

---

## 5. Non-Functional Guarantees & Validation Gates

Every PR must pass the full CI verification matrix before merge:

- `npm run format:check` (0 issues)
- `npm run lint` (0 errors, 0 warnings; `typeAware: true`)
- `npm run test:coverage` (Chromium + V8 coverage thresholds 95/88/94/94)
- `npm run test:webkit` (WebKit parity across all 1,159+ tests)
- `npm run build` (`paraglide:compile` + `tsc -b` + `vite build` + React Compiler `panicThreshold: "all_errors"`)
- `npm run test:pwa` (Playwright offline PWA E2E — expanded in `D3` with `pageerror` listener, real `waitForEvent("download")` OBZ round-trip, and `theme-init.js` check)
- **Additional gate for `D1` (`L11-03`):** Verify under Playwright `page.emulateMedia({ forcedColors: "active", colorScheme: "dark" })` and `colorScheme: "light"` that disabled buttons, selected radio previews, folder corners, active library items, and dark-line symbols remain legible.
- **Additional gate for `D3` (`L8-03` lazy import/export chunks):** Inspect `dist/index.html` (import/export chunk NOT `modulepreload`ed), inspect `dist/sw.js` (async chunk IS precached), and verify offline starter-board restore + offline export in Playwright E2E + `vite:preloadError` handling.

---

## 6. Rollback Strategy

- **Production deploys:** Netlify deploys from `release` branch; rolling back publishes an earlier deploy from the Netlify deploy list (`README.md:89`).
- **Critical rollback invariant (`L7-01`):** Every item in Tracks A–D keeps `boards-db` at **`DB_VERSION = 1`** and preserves all `localStorage` keys/shapes, so **100% of this roadmap is cleanly reversible via Netlify instant rollback** with zero `VersionError` risk!
- **Future `DB_VERSION = 2` rule (post-`L7-01`):** If a future feature ever requires `DB_VERSION = 2`, ship `VersionError` UI recovery in a prior release first (`L7-01`), and avoid destructive schema rewrites so rollbacks never strand users.

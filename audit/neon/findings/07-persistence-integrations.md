# Lane 7: Persistence, Data Integrity & External Integrations

## Scope & Methodology

- **Areas inspected:** All files in `src/features/library/{storage,board-sets,import,export,obf,catalog}/`, `src/features/board/message/message-draft.ts`, `src/shared/stores/persisted-store.ts`, `src/shared/playback/`, `src/shared/speech/`, `vite.config.ts` (`VitePWA`), `dist/sw.js`, `e2e/`, `public/boards/*.obz`, and `node_modules/@shayc/open-board-format/dist/index.mjs`.
- **High-consequence classification:** Nearly every module in this lane is **HIGH-CONSEQUENCE** (device-local AAC boards have no backend sync; Export is the sole backup mechanism; Web Speech/Audio is the primary voice output).

## Verdict & Intentional Trade-offs to Retain

Core persistence foundations are solid: `library/storage/` exclusively owns IndexedDB (`ArrayBuffer` storage working around WebKit ephemeral-mode `Blob` limits, mathematically sound `boardSetRange` key bounds, `runTransaction` rollback discipline), `createPersistedStore` handles cross-tab reload without echo loops, and `first-words.obz` (50 KB) precaching enables offline first-run/recovery.

**Intentional documented trade-offs (do NOT treat as bugs):** Remote audio uncached by SW (`docs/architecture.md:329-331`), `quick-core-24`/`60` downloaded on demand instead of precached, `redirect: "manual"` on `?board=` (`import-from-url.ts:96`), `obfToBoard` preferring packaged `path` over inline `data` (`obf-to-board.test.ts:362`).

However, deep code and runtime verification uncovered **concrete, high-consequence data-integrity, backup, routing, and offline-reliability defects** below.

---

## Detailed Findings

### L7-01 — No IndexedDB migration contract or frozen-v1 policy for shipped v1.33.0 users

- **Lane:** Lane 7 (Persistence, data integrity & external integrations) — _Cross-references: L6-07, L10_
- **Affected scope:** `src/features/library/storage/boards-db.ts`, `src/app/routing/errors/route-error.ts`, `docs/architecture.md:142-146`, `README.md:89`.
- **Source locations:** `src/features/library/storage/boards-db.ts:5-83`; `docs/architecture.md:142-146`.
- **Evidence & explanation:** `Verified`. `boards-db.ts` defines `DB_VERSION = 1` with only `if (oldVersion < 1)` and `docs/architecture.md:142-146` states _"The storage schema in `boards-db.ts` has no migrations yet: a schema change edits it in place, and a browser holding a database from another schema or version needs its site data cleared."_ At v1.33.0 deployed at `https://aacboard.app` with no backend sync, real AAC users hold irreplaceable custom boards in `v1` databases:
  1. Editing `v1` in place without bumping `DB_VERSION` never runs `upgrade()` for existing users — either failing permanently with `NotFoundError` (if adding a store/index) or **silently returning stale-shaped records** typed as the new schema (contradicting `docs/architecture.md:145-146`).
  2. Bumping to `DB_VERSION = 2` breaks Netlify's documented rollback (`README.md:89`): browsers upgraded to `v2` hit `VersionError` on rollback to `v1`, looping on `RouteErrorBoundary`.
  3. Cross-tab version skew during a live upgrade: `blocking()` (`boards-db.ts:76-78`) closes `v1` and nulls `connection`; the next read in Tab A re-opens `openDB("boards-db", 1)` against `v2` → permanent `VersionError` without prompting a reload, while `blocked()` (`lines 71-75`) only logs `console.warn` and hangs indefinitely.
- **Root cause:** Early prototype schema stance was never promoted to a production persistence policy as the app matured to v1.33.0.
- **High-consequence:** Yes (permanent loss or lock-out of device-local AAC boards).
- **Should this be fixed?** Yes — foundational policy & small resilience layer needed before _any_ future schema change.
- **Action:** Introduce
- **Target state:** Formally freeze `v1` in `boards-db.ts` and `docs/architecture.md`; require additive versioned migrations (`if (oldVersion < 2)`) for future changes (plus expand-then-contract discipline compatible with Netlify rollbacks); surface `VersionError` in `RouteErrorPage` with an explicit reload/update prompt instead of a generic error loop, and handle `blocking()` cleanly when `blockedVersion !== null`.
- **Alternatives & trade-offs:** Doing nothing is safe _only_ as long as `boards-db.ts` v1 is never edited — the first time a feature (like `L8-04` board summaries) edits v1 in place, existing users lose access to their boards. Establishing the frozen-v1 contract and `VersionError` handling now costs little and protects every future release.
- **Impact:** Protects existing users' stored AAC boards across upgrades, rollbacks, and multi-tab sessions.
- **Blast radius:** Module (`boards-db.ts`, `route-error.ts`, `docs/architecture.md`).
- **Effort:** M
- **Regression risk:** Low (no change to `DB_VERSION = 1` schema itself).
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Must precede any IndexedDB schema evolution (e.g., `L8-04`).
- **Required verification before implementation:** Add tests in `boards-db.test.ts` covering `VersionError` (higher DB version already present), `blocking()`, `terminated()` reconnection, and recovery after failed `openDB`.
- **Success criteria:** `v1` schema contract documented as frozen; `VersionError` handled cleanly with reload guidance; `terminated()` and `blocking()` verified in Chromium & WebKit.
- **Adversarial review status:** **Confirmed**.

---

### L7-02 — `VoiceSelect` crash on non-BCP-47 `voice.lang`

- **Lane:** Lane 7 (Persistence, data integrity & external integrations)
- **Status:** **Confirmed (P1)** — Blast radius narrowed during adversarial review from "crashes entire app" to "crashes `SettingsDrawer` content inside `AppDrawer`'s `ErrorBoundary`". Tracked in **`L2-01`**.

---

### L7-03 — Core speech output reliability: cloud voices chosen offline, `speak.ts` abort-listener ordering bug, and unretained Chromium utterances

- **Lane:** Lane 7 (Persistence, data integrity & external integrations) — _Cross-references: L5-02, L9-05, L12-09_
- **Affected scope:** `src/shared/speech/resolve-voice.ts`, `src/shared/playback/outputs/speak.ts`, `src/shared/speech/speech-store.ts`.
- **Source locations:** `src/shared/speech/resolve-voice.ts:23-35`; `src/shared/playback/outputs/speak.ts:27, 55-65`; `src/shared/speech/speech-store.ts:72-80, 115-126`.
- **Evidence & explanation:** `Verified` (code inspection):
  1. **Offline failure via `localService: false` cloud voices (`resolve-voice.ts:23-35`):** `findFallbackVoice` never prefers `voice.localService === true` over network voices (`localService: false`). On Chrome/ChromeOS, Google cloud voices can be selected over installed local voices and fail when offline, undermining the #1 invariant (_"Speaking needs only a voice that is on the device"_, `docs/architecture.md:31`).
  2. **Abort-listener ordering bug (`speak.ts:55-62`):** Calls `synthesis.cancel()` _before_ `finish()` detaches `fail`. If an engine dispatches `"error"` (`canceled`) synchronously inside `cancel()`, `speak()` rejects instead of resolving (masked by `stubSpeech().cancel` being a no-op, `L5-02`).
  3. **Unretained `SpeechSynthesisUtterance` GC hazard (`speak.ts:27, 64`):** `utterance` is held only in a local variable; in Chromium (crbug.com/509488), GC can collect an active utterance mid-speech, dropping `boundary`/`end` events and wedging playback in `"playing"`.
  4. **Empty voice store refresh (`speech-store.ts:115-126`):** If `voiceschanged` did not fire before first speech on Safari/iOS, `getSpeechParameters()` never lazily re-reads `synthesis.getVoices()`.
     _(Note: Chrome 15-second cloud-voice cutoff & same-tick `cancel()`→`speak()` drops are **Unresolved — real device/hardware verification required**; see `./audit/refuted.md`. Do NOT add `pause()`/`resume()` timer hacks without device testing!)_
- **Root cause:** Missing `localService` ranking, inverted detach/cancel order, and platform GC/lazy-voice quirks.
- **High-consequence:** Yes (primary voice output for non-speaking users).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** In `resolve-voice.ts`, prefer `voice.localService === true` within the preferred region (before falling back to `localService: false`), while still honoring an explicitly saved `savedVoiceURI`. In `speak.ts`, call `finish()` (detaching listeners) _before_ `synthesis.cancel()`, and retain active utterances in a module-level `Set<SpeechSynthesisUtterance>` removed on settle. In `speech-store.ts`, refresh voices lazily if empty when resolving parameters.
- **Alternatives & trade-offs:** Preferring local voices over a browser's `default: true` cloud voice may change the default timbre on desktop Chrome when online, in exchange for reliable offline speech and stronger privacy (no cloud TTS transmission). Verify whether `default && localService` → `localService` → `default` → `candidates[0]` is the cleanest ranking.
- **Impact:** Directly strengthens offline communication reliability and fixes the abort-listener contract bug.
- **Blast radius:** Module (`resolve-voice.ts`, `speak.ts`, `speech-store.ts`).
- **Effort:** S
- **Regression risk:** Medium (HIGH-CONSEQUENCE speech output; check all `resolve-voice.test.ts` and `speak.test.ts` expectations).
- **Confidence:** High (for the 4 confirmed sub-items).
- **Priority:** P1
- **Dependencies & prerequisites:** Pair with `L5-02` (`stubSpeech().cancel` fix).
- **Required verification before implementation:** Update `resolve-voice.test.ts` (verify `localService: true` beats `localService: false` when unsaved, while saved `savedVoiceURI` still wins) and `speak.test.ts` (verify synchronous `"canceled"` error during `cancel()` resolves cleanly). Test manually on real Chrome + Safari/iOS hardware before considering any cancel-delay or 15s-cutoff workarounds.
- **Success criteria:** Offline-capable local voices preferred automatically; `speak()` resolves cleanly on synchronous cancel errors; active utterances retained until settled.
- **Adversarial review status:** **Confirmed** (4 code-verified sub-items; 15s cutoff & same-tick cancel-speak delay separated to `./audit/refuted.md` as **Unresolved — device verification required**).

---

### L7-04 — Synchronous `URL.revokeObjectURL(url)` right after `link.click()` + unsanitized/unclamped export filename (`${boardSet.name}.obz`)

- **Lane:** Lane 7 (Persistence, data integrity & external integrations) — _Cross-references: L5-02, L5-04, L9-03_
- **Affected scope:** `src/features/library/export/board-set-export.ts`.
- **Source locations:** `src/features/library/export/board-set-export.ts:18, 35-43`.
- **Evidence & explanation:** `Verified`.
  1. `saveFile()` calls `link.click()` and synchronously invokes `URL.revokeObjectURL(url)` on the next line. Browser download managers (notably Safari/WebKit, Firefox, and Chromium on large 14–70 MB OBZ blobs) start reading the blob asynchronously across IPC; immediate revocation risks silent download failures or 0-byte backup files. Existing test `board-set-library.test.tsx:480-491` mocks `click()` with a synchronous `fetch(this.href)`, masking the race.
  2. Line 18 constructs `${boardSet.name}.obz` with no sanitization (path separators `/`, `\`, `:`, control chars) and no byte-length clamp (unlike `MAX_ID_LENGTH = 255` on IDs): a >251-byte `boardSet.name` gets truncated by the OS, stripping `.obz` so the exported backup fails `hasBoardFileExtension()` on re-import!
- **Root cause:** Assumed `link.click()` synchronously consumes the object URL and assumed `boardSet.name` is always a short safe filename.
- **High-consequence:** Yes (Export is the user's **only** backup/device-transfer mechanism).
- **Should this be fixed?** Yes — small, zero-risk fix.
- **Action:** Improve
- **Target state:** Defer `URL.revokeObjectURL(url)` via `setTimeout(() => URL.revokeObjectURL(url), 60_000)`; sanitize illegal filename characters and clamp the stem length (e.g., ≤120 code points, fallback `"board-set"`) before appending `.obz`.
- **Alternatives & trade-offs:** Keeping a single export Blob alive for 60s has negligible memory cost and is standard cross-browser practice.
- **Impact:** Eliminates cross-browser export download race and guarantees exported filenames always end in `.obz`.
- **Blast radius:** Local (`board-set-export.ts`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add unit tests in `board-set-export.test.ts` for long/special-char names and deferred revocation; add real Playwright `waitForEvent("download")` E2E round-trip test (`L5-04`).
- **Success criteria:** Real browser download succeeds in Chromium and WebKit; long/special-character board set names export with valid `.obz` filenames that re-import cleanly.
- **Adversarial review status:** **Confirmed**.

---

### L7-05 — `exportBoardSet` permanently fails (`OBFError: conflicting-paths`) on valid third-party imported OBZ sets that reuse local media IDs across boards

- **Lane:** Lane 7 (Persistence, data integrity & external integrations)
- **Affected scope:** `src/features/library/export/board-set-export.ts` (and upstream `@shayc/open-board-format`).
- **Source locations:** `src/features/library/export/board-set-export.ts:21-33, 70-91`; verified in `node_modules/@shayc/open-board-format/dist/index.mjs:864-878, 899-935`.
- **Evidence & explanation:** `Verified` (reproduced directly in Node with installed `@shayc/open-board-format@2.0.0`!). On import, `extractOBZ` validates each board independently and accepts multi-board archives where Board 1 and Board 2 both use local media ID `"1"` pointing to `"images/a.png"` and `"images/b.png"` (common in third-party OBF/OBZ exporters). On export, `boardSetToOBZ` calls `createOBZ(boards, rootBoardId, assets)`, whose `collectMediaPaths` throws `OBFError: Invalid OBZ: image id "1" maps to conflicting paths "images/a.png" and "images/b.png"`. The user can import and use the set, but **can never back it up or export it** (and any board/media ID `"__proto__"` similarly imports fine but fails `PackagedBoardSchema` on export). _(Bundled `first-words`, `quick-core-24`, `quick-core-60` have 0 collisions; this strikes third-party user boards.)_
- **Root cause:** Asymmetric cross-board media-ID uniqueness requirement between `extractOBZ` (per-board) and `createOBZ` (archive-global manifest `paths.images` / `paths.sounds`).
- **High-consequence:** Yes (breaks backup/export of valid imported user board sets).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** In `boardSetToOBZ` (or upstream in `@shayc/open-board-format`), detect colliding cross-board image/sound IDs mapping to distinct paths and deterministically disambiguate only the colliding IDs (updating corresponding `button.image_id` / `button.sound_id` on that board) while preserving original IDs whenever collision-free.
- **Alternatives & trade-offs:** Fixing upstream in `@shayc/open-board-format` benefits all consumers (and is the same maintainer); fixing in `boardSetToOBZ` unblocks `aac-board-ai` immediately without waiting for a library release.
- **Impact:** Guarantees every imported OBZ board set can be round-trip exported.
- **Blast radius:** Local (`board-set-export.ts`).
- **Effort:** S
- **Regression risk:** Low (only rewrites IDs when a conflict would otherwise throw).
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add round-trip test in `board-set-export.test.ts` importing a 2-board OBZ where both boards have `image.id = "1"` pointing to distinct paths, exporting via `boardSetToOBZ`, re-importing, and verifying both boards keep their distinct images.
- **Success criteria:** Collision-free sets keep identical IDs; sets with colliding per-board media IDs export and re-import cleanly with intact images/sounds.
- **Adversarial review status:** **Confirmed** (executed directly against installed `@shayc/open-board-format@2.0.0`).

---

### L7-06 — Dot-segment (`"."`, `".."`) and UTF-16 lone-surrogate IDs break routing or permanently brick `/` and Library

- **Lane:** Lane 7 (Persistence, data integrity & external integrations) — _Cross-references: L6-03_
- **Affected scope:** `src/features/library/import/board-file-import.ts`, `src/features/library/storage/board-set-storage.ts`, `src/features/library/board-paths.ts`.
- **Source locations:** `src/features/library/import/board-file-import.ts:114-118, 139-147`; `src/features/library/storage/board-set-storage.ts:145-157, 170-176`; `src/features/library/board-paths.ts:19-31`.
- **Evidence & explanation:** `Verified` (reproduced directly in Node against installed `react-router@8.5.3`!):
  1. **Lone UTF-16 surrogate crash (`URIError`):** `stem.slice(0, MAX_ID_LENGTH)` and `baseId.slice(0, MAX_ID_LENGTH - suffix.length)` slice by UTF-16 code units. A 255+ char filename with a non-BMP emoji straddling index 255 produces an unpaired surrogate, which stores into IndexedDB and then throws `URIError: URI malformed` inside `generatePath` (`encodeURIComponent`) on **every load of `/` and every render of `BoardSetList`** — permanently bricking the app until site data is wiped!
  2. **Dot-segment routing breakage (`"."` / `".."`):** Filenames `..obz` / `...obz` derive `boardSetId = "."` / `".."`, and OBF boards may legally carry `id: "."` or `".."`. `generatePath("/sets/:boardSetId/boards/:boardId", ...)` leaves `.` and `..` unencoded: `boardSetId = ".."` resolves `/sets/../boards/home` → `/boards/home` (404), and `boardId = ".."` resolves `/sets/set-1/boards/..` → `/sets/set-1/` → `boardSetIndexLoader` redirects back → **infinite redirect loop**!
- **Root cause:** UTF-16 code-unit slicing + unguarded special URL path segments (`"."`, `".."`) + missing `isWellFormed()` / segment-encoding guard.
- **High-consequence:** Yes (importing a crafted or emoji-heavy file can permanently brick `/` routing).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Slice derived IDs safely using `toWellFormed()` (or code-point slicing) and replace/reject `"."`, `".."`, and whitespace-only derived `boardSetId`s with `"imported-board"`. In `validateId` (`board-set-storage.ts:170`), require `id.isWellFormed()` (ES2024, supported by ES2025 target), and in `boardPath` (`board-paths.ts:19`), percent-encode `"."` (`%2E`) and `".."` (`%2E%2E`) so even valid OBF boards whose `board.id` is `"."` or `".."` route safely without URL normalization collapse.
- **Alternatives & trade-offs:** Rejecting OBF `board.id === ".."` at import would reject spec-legal OBF files; percent-encoding dot segments in `boardPath` (while preventing derived `boardSetId` from being `.`/`..`) preserves OBF compatibility and fixes routing universally.
- **Impact:** Eliminates a permanent app-bricking `URIError` and infinite redirect loop.
- **Blast radius:** Local (3 functions).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add tests in `board-paths.test.ts`, `board-file-import.test.ts`, and `board-set-storage.test.ts` for `"..obz"`, `"...obz"`, `boardId: ".."`, and 255-char filenames with emoji straddling index 255.
- **Success criteria:** All three edge cases import, list, and navigate cleanly without `URIError`, 404, or redirect loops.
- **Adversarial review status:** **Confirmed** (executed directly against `react-router@8.5.3`).

---

### L7-07 — `message-draft.ts` saves raw inline `data:` URIs in `localStorage` and wipes the entire draft on `QuotaExceededError`

- **Lane:** Lane 7 (Persistence, data integrity & external integrations) — _Cross-references: L8-07_
- **Affected scope:** `src/features/board/message/message-draft.ts`.
- **Source locations:** `src/features/board/message/message-draft.ts:25-40, 77-101`.
- **Evidence & explanation:** `Verified` (inspected `message-draft.ts` and measured `first-words.obz` inline SVG `data:` URIs up to 26.4 KB each; 18 symbols total 120 KB). `toSavedSrc` preserves all non-`blob:` strings verbatim — including base64 `data:` images and recorded audio clips from single-file `.obf` boards, duplicated for every repeated tile in `message.parts`. When `localStorage.setItem` hits `QuotaExceededError`, `saveMessageDraft` catches it and calls **`removeMessageDraft()`** (`lines 36-39`), wiping the entire message draft instead of keeping the text/vocalization! Filling `localStorage` also silently breaks saving all `createPersistedStore` user settings (`persisted-store.ts:30-32`).
- **Root cause:** No size bound on inline `data:` URIs serialized into `localStorage` and binary all-or-nothing catch fallback.
- **High-consequence:** Yes (unexpected loss of pre-composed AAC messages and silent failure of settings persistence).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Cap inline `data:` URLs stored in `toSavedSrc` (e.g., omit `data:` URIs exceeding ~16–32 KB, or deduplicate/omit when total serialized draft exceeds a budget like 256 KB), and in the `catch` block of `saveMessageDraft` retry saving a text-only fallback (stripping inline `data:` `imageSrc`/`soundSrc`) before falling back to `removeMessageDraft()`.
- **Alternatives & trade-offs:** Moving drafts to IndexedDB would make synchronous persistence on every tap async (hurting mobile OS background-kill resilience documented at `use-message.ts:51`). Keeping `localStorage` with a `data:` URI cap + text-only quota fallback preserves instant persistence and guarantees words always survive.
- **Impact:** Protects composed message text and prevents `localStorage` quota exhaustion on `.obf` boards with embedded media.
- **Blast radius:** Local (`message-draft.ts`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Update `message-draft.test.ts` to verify (a) oversized `data:` URI tiles still persist text/vocalization on `QuotaExceededError`, and (b) `first-words.obz` small SVGs still restore visually in `e2e/pwa-offline.spec.ts:67-80`.
- **Success criteria:** Quota failure degrades gracefully to text-only draft rather than deleting the user's message; `e2e/pwa-offline.spec.ts` remains green.
- **Adversarial review status:** **Confirmed**.

---

### L7-08 — Workbox `aac-remote-images` permanently caches opaque HTTP 404/429/500 errors and risks origin quota pressure against IndexedDB

- **Lane:** Lane 7 (Persistence, data integrity & external integrations) — _Cross-references: L9-11_
- **Affected scope:** `vite.config.ts` (`VitePWA.generateSW.runtimeCaching`).
- **Source locations:** `vite.config.ts:40-50`; `dist/sw.js:2`.
- **Evidence & explanation:** `Verified`. `aac-remote-images` uses `handler: "CacheFirst"`, `cacheableResponse: { statuses: [0, 200] }`, `expiration: { maxEntries: 1000, purgeOnQuotaError: true }`, and **no `maxAgeSeconds`**.
  1. For cross-origin `no-cors` `<img>` fetches, HTTP 404, 429, 500, and 503 responses are opaque with `status === 0`. Under `CacheFirst` with no TTL, a single transient CDN/network error permanently caches the broken response until 1,000 other unique remote images evict it!
  2. Chromium pads each opaque Cache Storage entry by ~7 MB toward origin storage quota, and Workbox's `purgeOnQuotaError: true` triggers only on Workbox's own `cache.put()`, never when IndexedDB hits `QuotaExceededError` during board import or translation on storage-constrained tablets/Chromebooks.
- **Root cause:** `CacheFirst` + `statuses: [0, 200]` + large `maxEntries` + missing `maxAgeSeconds`.
- **High-consequence:** Yes (offline reliability and shared origin quota with IndexedDB).
- **Should this be fixed?** Yes.
- **Action:** Reconfigure
- **Target state:** Switch `aac-remote-images` to `StaleWhileRevalidate` (so offline reads remain instant from cache while online sessions self-heal transient opaque 404/500s!) — or keep `CacheFirst` with a bounded `maxAgeSeconds` (e.g., 30 days) — and lower `maxEntries` (e.g., 250–300) to bound opaque quota padding on storage-constrained devices.
- **Alternatives & trade-offs:** `StaleWhileRevalidate` adds background revalidation fetches when online (minor bandwidth, still instant from cache and 100% offline-capable), and ensures a transient 500 never permanently bricks a remote symbol.
- **Impact:** Prevents permanently broken cached symbols and reduces quota contention with IndexedDB.
- **Blast radius:** Local (`vite.config.ts` — requires maintainer approval).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Maintainer approval for `vite.config.ts`.
- **Required verification before implementation:** Run `npm run test:pwa` and inspect generated `dist/sw.js`.
- **Success criteria:** Generated SW uses bounded `maxEntries` and self-healing cache strategy (`StaleWhileRevalidate` or `maxAgeSeconds`).
- **Adversarial review status:** **Confirmed** (with nuanced framing: 7 MB padding hits storage-constrained devices, not necessarily 64+ GB desktops).

---

### L7-09 — Missing timeouts & stall handling on `?board=` downloads (`import-from-url.ts`) and remote audio playback (`play-audio.ts`), plus `response.body === null` cap bypass

- **Lane:** Lane 7 (Persistence, data integrity & external integrations) — _Cross-references: L9-06_
- **Affected scope:** `src/features/library/import/import-from-url.ts`, `src/app/routing/root/board-file-url-import-page.tsx`, `src/shared/playback/outputs/play-audio.ts`.
- **Source locations:** `src/features/library/import/import-from-url.ts:92-124, 148-171`; `src/app/routing/root/board-file-url-import-page.tsx:24-26`; `src/shared/playback/outputs/play-audio.ts:5-39`.
- **Evidence & explanation:** `Verified`.
  1. **Stalled remote audio freezes message instead of falling back to TTS (`play-audio.ts:14-39`):** Remote audio is intentionally uncached (`docs/architecture.md:329-331`). `playAudio` has no load/buffering timeout and ignores `stalled`. If a remote sound hangs mid-network, `playAudio()` never rejects, so `playAudioOrSpeakFallback` (`playback-coordinator.ts:72-86`) **never triggers TTS fallback** and playback hangs silently. Also `release()` calls `audio.pause()` without clearing `src`, letting aborted remote streams keep downloading.
  2. **Stalled `?board=` download hangs forever with no cancel UI (`import-from-url.ts:97, 157`, `board-file-url-import-page.tsx:24-26`):** Neither `fetch()` nor `reader.read()` has a connection/idle timeout, and `BoardFileURLImportPage` renders `<LoadingState />` with no Cancel button after confirmation.
  3. **Missing size cap on `!reader` fallback (`import-from-url.ts:113-115`):** `if (!reader) return response.blob();` does not verify `blob.size <= MAX_BOARD_FILE_DOWNLOAD_BYTES`.
     _(Note: iOS Safari multi-step `HTMLAudioElement` autoplay gesture loss after async TTS step 1 is also a real platform hazard (`Static analysis` / `Inferred`), worth verifying on real iOS hardware.)_
- **Root cause:** No network-timeout boundary on uncached external media/downloads.
- **High-consequence:** Yes (speech fallback reliability & stuck loading screen).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Add a load/initial-playback watchdog timeout in `playAudio` (e.g., 5–8s before `playing` begins, clearing on `playing`/`ended`/`abort`) so stalled remote audio fails fast into TTS fallback, and clear `audio.removeAttribute("src"); audio.load()` on `release()`. Add a connection/idle-chunk timeout in `downloadBoardFile` (composed via `AbortSignal.any`) + check `blob.size` on the `!reader` fallback + optional Cancel button on `BoardFileURLImportPage` loading state.
- **Alternatives & trade-offs:** Keep audio timeout long enough (e.g., 5–8s) not to prematurely abort slow cellular audio while still preventing indefinite hangs; only timeout _before_ playback starts (or on prolonged `stalled` / `waiting`), never cutting off a legitimately long recorded audio clip that is actively playing!
- **Impact:** Prevents indefinite silent playback hangs and stuck URL imports.
- **Blast radius:** Local (`play-audio.ts`, `import-from-url.ts`, `board-file-url-import-page.tsx`).
- **Effort:** S–M
- **Regression risk:** Low (ensure `play-audio.ts` timer only guards initial buffering/stall, not active playback duration!).
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Unit tests with fake timers in `play-audio.test.ts` (stalled audio rejects into fallback; actively playing long audio does NOT time out) and `import-from-url.test.ts` (idle timeout, `!reader` oversized blob rejected).
- **Success criteria:** Stalled remote audio cleanly falls back to TTS; hung `?board=` fetch times out cleanly; `!reader` path enforces 150 MB cap.
- **Adversarial review status:** **Confirmed**.

---

### L7-10 — `normalizeAssetPath` mishandles `./`, `..`, and trailing slashes; `buildAssetInputs` ignores OBF `media.content_type`

- **Lane:** Lane 7 (Persistence, data integrity & external integrations) — _Cross-references: L9-08_
- **Affected scope:** `src/features/library/storage/normalize-asset-path.ts`, `src/features/library/import/board-file-import.ts`.
- **Source locations:** `src/features/library/storage/normalize-asset-path.ts:1-7`; `src/features/library/import/board-file-import.ts:98-112`.
- **Evidence & explanation:** `Verified`.
  1. `normalizeAssetPath` only replaces `\` → `/`, strips leading `/+`, and collapses `/{2,}`. It leaves `./` (`"./images/a.png"` ≠ `"images/a.png"`, breaking media lookup and wiping `media.path` on export), passes `..` segments straight through (re-exported into `.obz` ZIP archives as Zip-Slip paths!), and returns non-empty values for `"images/"`, `"."`, and `"./"` (contradicting its JSDoc `"Empty when the path names no file"`).
  2. `buildAssetInputs` sets `type: lookup(path) ?? "application/octet-stream"` purely from filename extension, ignoring `media.content_type` declared in OBF JSON — so extensionless packaged SVGs/audio (`images/hash123` with `content_type: "image/svg+xml"`) are stored as `application/octet-stream` and fail to render/play in browsers.
- **Root cause:** Regex-only path normalization without segment resolution, and extension-only MIME lookup.
- **High-consequence:** Yes (asset round-trip integrity and downstream Zip-Slip hygiene).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Resolve POSIX path segments in `normalizeAssetPath` (strip `.`, reject/return `""` for any `..` traversal or trailing `/` directory path). In `buildAssetInputs`, prefer a validated safe `media.content_type` from the archive's boards when `mrmime.lookup(path)` is undefined (and constrain stored MIME types to safe media types or `application/octet-stream`, coordinating with `L9-08`).
- **Alternatives & trade-offs:** Preserve backward-compatible lookups for already-stored clean paths (`images/a.png`).
- **Impact:** Fixes `./` OBZ compatibility, prevents Zip-Slip re-export, and supports extensionless OBF assets.
- **Blast radius:** Local (2 modules + tests).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Coordinate MIME allowlist with `L9-08`.
- **Required verification before implementation:** Add unit tests in `normalize-asset-path.test.ts` (`./images/a.png`, `../escape.png`, `a/../b.png`, `images/`, `.`) and `board-file-import.test.ts` (extensionless SVG with `content_type`).
- **Success criteria:** `./` paths normalize identically; `..` and trailing `/` return `""`; extensionless assets with OBF `content_type` render cleanly.
- **Adversarial review status:** **Confirmed**.

---

## Compact P3 & Skip Summary Table

| ID        | Item                                                                                                                                          | Source                                                         | Action        | Priority                | Notes                                                                                                                                                                         |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L7-11** | Wrap `deleteBoardSetRecords` in `runTransaction` for uniform IDB rollback discipline                                                          | `src/features/library/storage/board-set-storage.ts:54-65`      | Improve       | P3                      | Currently uses raw `Promise.all`; safe for valid strings, wrapping makes all 3 write functions uniform.                                                                       |
| **L7-12** | Add `navigateFallbackDenylist: [/^\/boards\//]` in `vite.config.ts` so direct navigation to `/boards/*.obz` isn't intercepted by SPA fallback | `vite.config.ts:38`, `dist/sw.js:2`                            | Reconfigure   | P3                      | In-app `fetch()` still works; prevents direct `.obz` URL hits returning `NotFound` under SW.                                                                                  |
| **L7-13** | Guard `requestPersistentStorage` with `navigator.storage?.persist?.().catch(() => undefined)`                                                 | `src/features/library/storage/request-persistent-storage.ts:7` | Improve       | P1 (tracked in `L9-04`) | Prevents synchronous `TypeError` aborting `addBoardSet` after IDB commit and prevents unhandled rejections.                                                                   |
| **L7-14** | Surface `QuotaExceededError` distinctly on import/download/translation instead of generic "Couldn't import"                                   | `summarize-import.ts`, `use-board-set-download.ts`             | Improve       | P3                      | Helpful UX when tablet storage fills up.                                                                                                                                      |
| **L7-15** | Multi-tab simultaneous first-run `/` starter import race & cross-tab `message-draft` sync                                                     | `root-index-route.ts:26-35`, `message-draft.ts`                | **Skip**      | **Skip**                | **Downgraded during adversarial review** — see `./audit/refuted.md`. Not syncing drafts across tabs intentionally prevents clobbering active composition.                     |
| **L7-16** | `autoUpdate` (`skipWaiting` + `clientsClaim`) latent risk if lazy JS chunks are introduced later                                              | `vite.config.ts:33-37`                                         | Note / Prereq | Prereq for `L8-01`      | Zero risk today (0 lazy chunks); when implementing `L8-01` lazy import/export chunks, verify Workbox precaches async chunks before activation and handle `vite:preloadError`. |

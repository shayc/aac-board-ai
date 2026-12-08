# Lane 8: Performance & Resource Management

## Scope & Methodology

- **Areas inspected:** Built bundle (`dist/assets/*.js`, `dist/index.html`, `dist/sw.js`), `vite.config.ts`, compiled React Compiler output for `CommunicationBoard`/`Grid`/`Tile`/`MessageBar`/`useMessage`, all IndexedDB access patterns, object URL lifecycle (`asset-urls.ts`), on-device AI concurrency (`translate-board-sets.ts`, `use-message-suggestions.ts`), and DOM observers/listeners.
- **Concrete Realistic Workload (`Verified` via direct unzip of bundled `public/boards/*.obz`):**
  - `first-words.obz`: 50 KB zip / 151 KB raw, 2 boards, 0 separate assets, 18 buttons, 19 unique strings.
  - `quick-core-24.obz`: 3.73 MB zip / 4.90 MB raw, 49 boards, 644 images (4.11 MB), 681 buttons, 676 unique strings.
  - **`quick-core-60.obz`: 14.20 MB zip / 19.49 MB raw, 61 boards (2.18 MB JSON), 2,085 images (17.10 MB), 2,122 buttons (max 60/board), 2,064 unique strings.**
- **Methodology boundary:** Bundle/OBZ metrics and React Compiler memoization slots were **Measured / Verified** directly; IDB transaction counts and AI concurrency fan-outs are **Demonstrable inefficiencies** verified from source + real `quick-core-60.obz` counts; GPU filter overhead and memory pressure on low-RAM tablets are explicitly distinguished as **Inferred / Theoretical** where not profiled on physical hardware.

## Verdict & Verified-Healthy Hot Paths

Several critical hot paths are **already excellently engineered (`Verified`)**:

- **React Compiler memoization on tile taps & speech highlighting works as intended (`Verified` in `dist/assets/index-DwFWezZA.js`):** Tapping a tile re-renders **0** tiles due to message edits (and only the **2** tiles whose `tabIndex` toggles `0 ↔ -1` when focus moves, with `<AACSymbol>` cache-hitting inside both!). Word-boundary speech highlights re-render only the 2 affected `MessagePartItem`s, never `CommunicationBoard` or `Grid`.
- **Zero `ResizeObserver`s** (uses CSS Container Queries and CSS Anchor Positioning), **clean listener cleanup**, **off-thread `fflate` ZIP workers** for large entries, and **`package.json` cleanly tree-shaken** down to `"1.33.0"`.

The real performance bottlenecks are concentrated in **IndexedDB I/O multiplication**, **unbounded on-device AI concurrency/lack of text debounce**, **eager loading of import/export libraries**, and **unbounded session-lifetime object URL pinning**.

---

## Detailed Findings

### L8-01 — Demonstrable Inefficiency: OBZ export opens 2,085 sequential single-key IDB transactions + 2,085 wasted `ArrayBuffer → Blob → Uint8Array` copies

- **Lane:** Lane 8 (Performance & resource management)
- **Affected scope:** `src/features/library/export/board-set-export.ts`, `src/features/library/storage/board-content-storage.ts`.
- **Source locations:** `src/features/library/export/board-set-export.ts:45-64`; `src/features/library/storage/board-content-storage.ts:29-42`.
- **Evidence & explanation:** `Verified` (**Demonstrable inefficiency**). `readStoredAssets()` loops sequentially `for (const path of assetPaths) { const blob = await getAssetBlob(boardSetId, path); if (blob) assets.set(path, await blob.bytes()); }`. On the bundled `quick-core-60.obz` (**2,085 assets, 17.10 MB**), this executes **2,085 separate sequential IndexedDB readonly transactions** (4,170 sequential awaits) and wraps every stored `ArrayBuffer` (`boards-db.ts:27`) into a `new Blob([asset.bytes])` only to copy it straight back out via `await blob.bytes()` into a fresh `Uint8Array` (2,085 redundant allocations and 17.1 MB of wasted copying).
- **Root cause:** Reusing single-record `getAssetBlob()` (designed for on-demand URL creation) inside a bulk export loop.
- **High-consequence:** Yes (export responsiveness on large board sets).
- **Should this be fixed?** Yes — high-ROI, small, clean fix.
- **Action:** Improve
- **Target state:** Add a bulk readonly storage function in `board-content-storage.ts` (e.g., `readAssetBytes(boardSetId, paths)` or `db.getAll("assets", boardSetRange(boardSetId))` filtered to `assetPaths` inside a single readonly transaction) returning `new Uint8Array(record.bytes)` directly without constructing `Blob`s.
- **Alternatives & trade-offs:** Using `getAll` on `boardSetRange` reads all stored assets for the set in 1 IDB round-trip (best when nearly all assets are referenced, as in `quick-core-60`); issuing parallel `tx.store.get([boardSetId, path])` inside 1 readonly transaction avoids reading unreferenced assets while still using only 1 transaction. Either cuts 2,085 transactions → **1 transaction** and 2,085 Blob copies → **0 copies**.
- **Impact:** Expected multi-second reduction in export latency and halved peak export allocation on `quick-core-60.obz` and larger custom sets.
- **Blast radius:** Local (2 files).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Run `board-set-export.test.ts` and `board-set-library.test.tsx`; verify exported `quick-core-60.obz` bytes match pre-change output.
- **Success criteria:** Bulk export completes in 1 IDB readonly transaction with zero intermediate `Blob` allocations.
- **Adversarial review status:** **Confirmed**.

---

### L8-02 — Demonstrable Inefficiency: Unbounded `Promise.all` launches 2,064 concurrent `translator.translate()` calls; `messageText` fires 3 undebounced LLM calls on every tap/letter

- **Lane:** Lane 8 (Performance & resource management) — _Cross-references: L9-06, L12-07, L12-08_
- **Affected scope:** `src/features/library/translation/translate-board-sets.ts`, `src/features/board/suggestions/use-message-suggestions.ts`.
- **Source locations:** `src/features/library/translation/translate-board-sets.ts:213-227`; `src/features/board/suggestions/use-message-suggestions.ts:34-55`.
- **Evidence & explanation:** `Verified` (**Demonstrable inefficiency**).
  1. `translateStrings()` executes `Promise.all(Array.from(strings, (text) => translator.translate(text, { signal })))`. On `quick-core-60.obz`, this fires **2,064 concurrent IPC calls**, allocates 2,064 promises, attaches 2,064 `abort` listeners to one `AbortSignal`, and discards all progress if any single string fails (`translate-board-sets.ts:83`).
  2. In `use-message-suggestions.ts`, `customInstructions` is debounced by 400ms (lines 37-40), yet `messageText` is passed **undebounced** to `useProofreaderSource` and two `useRewriterSource` hooks (`as-is`, `more-casual`). Every single tile tap and **every individual spelled letter** immediately aborts and fires **3 concurrent on-device LLM inference calls**, thrashing CPU/NPU/battery on Chromebooks and competing with real-time TTS.
- **Root cause:** Missing concurrency limit on bulk translation and missing debounce on rapidly-edited `messageText`.
- **High-consequence:** No (optional Built-in AI features, though CPU/NPU thrashing can degrade concurrent TTS/UI responsiveness on low-end devices).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:**
  1. Replace unbounded `Promise.all` in `translateStrings()` with a bounded worker pool (e.g., concurrency 4–8) that checks `signal.aborted` before starting each string (and reuse `Translator` sessions across sets within a single pass).
  2. Debounce `text` in `useMessageSuggestions` (e.g., 250–350ms via existing `useDebouncedValue`, bypassing the delay when `text === ""` so clearing suggestions on empty message remains instant).
- **Alternatives & trade-offs:** A 250ms debounce adds imperceptible latency after the final tap while preventing 6–15 wasted LLM invocations while composing a 3–5 word sentence or spelling a word. Check whether `use-message-suggestions.test.ts` expects synchronous dispatch (adjust tests with fake timers if debounced).
- **Impact:** Eliminates IPC/memory bursts during large-set translation and eliminates LLM thrashing during rapid tile tapping and spelling.
- **Blast radius:** Local (2 files + tests).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Coordinate `translate-board-sets.ts` changes with `L12-03` / `L12-08`.
- **Required verification before implementation:** Update `translate-board-sets.test.ts` (assert bounded max concurrency) and `use-message-suggestions.test.ts` (assert rapid taps coalesce into one inference batch, while clearing to `""` clears immediately).
- **Success criteria:** Max concurrent `translator.translate()` calls bounded (≤8); rapid tile taps/spelling coalesce before invoking Proofreader/Rewriter.
- **Adversarial review status:** **Confirmed**.

---

### L8-03 — Measured Problem: ~130 KB raw of import/export-only stack (`zod`, `fflate`, OBF, `mrmime`) loaded eagerly via `modulepreload` on every boot

- **Lane:** Lane 8 (Performance & resource management) — _Cross-references: L4-02, L7-16_
- **Affected scope:** `src/app/routing/root/root-index-route.ts`, `src/features/library/import/`, `src/features/library/export/`, `vite.config.ts`.
- **Source locations:** `dist/assets/shayc-C8zWEj8v.js` (124.3 KB raw / 38.7 KB gz), `dist/assets/vendor-4Azk2IeH.js` (`mrmime` 11.1 KB raw), `dist/index.html:25-31`, `vite.config.ts:135`.
- **Evidence & explanation:** `Verified` (**Measured problem**). Only 3 runtime modules import values from `@shayc/open-board-format` or `mrmime` (`board-file-import.ts`, `summarize-import.ts`, `board-set-export.ts`), yet static imports from `root-index-route.ts` and `app-shell.tsx` (`LibraryDrawer`, `useBoardFileDrop`, `useLaunchHandler`) force `zod` (~91 KB raw), `fflate` (~22 KB raw), `@shayc/open-board-format` (~5.6 KB), and `mrmime` (~11.1 KB) — **~130 KB raw / ~41 KB gzip (~10% of total JS)** — to load, parse, and evaluate via `<link rel="modulepreload">` on every cold start, even for returning AAC users opening a stored board.
- **Root cause:** No async `import()` boundary around import/export actions + Rolldown `shayc` manual chunk group merging `@shayc/open-board-format` (and its transitive `zod`+`fflate`) with `@shayc/react-built-in-ai`.
- **High-consequence:** No (cold-start latency; must preserve offline precaching of async chunks!).
- **Should this be fixed?** Yes — clean, high-leverage split once `L7-16` (`autoUpdate` + `vite:preloadError`) is accounted for.
- **Action:** Split
- **Target state:** Dynamically `import()` `board-file-import` (inside `rootIndexLoader`'s empty-library fallback, `rootIndexAction`, `useImportBoardFiles`, `board-set-downloads`) and `board-set-export` (inside `handleExport`), decouple `summarize-import.ts` from importing `OBFError` eagerly (or lazy-load alongside import), and fix `vite.config.ts:135` (`L4-02`) so `@shayc/open-board-format` + `zod` + `fflate` + `mrmime` emit into an async chunk precached by Workbox (still 100% offline-capable, off the critical boot path!).
- **Alternatives & trade-offs:** Because `VitePWA` uses `registerType: "autoUpdate"` (`skipWaiting` + `clientsClaim`), introducing the app's _first_ async chunk requires verifying Workbox precaches the async chunk and adding a `vite:preloadError` fallback (or prompt/reload) so a mid-session SW update cannot cause `ChunkLoadError` when clicking Export/Import!
- **Impact:** Measured ~130 KB raw (~41 KB gz) removed from initial critical-path download, parse, and eval on every returning boot.
- **Blast radius:** Module (`import/`, `export/`, `vite.config.ts`).
- **Effort:** M
- **Regression risk:** Medium (first dynamic chunk under `autoUpdate` SW — verify offline import/export in Playwright E2E!).
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Pair with `L4-02` (`vite.config.ts` chunking) and verify SW precaching + `vite:preloadError` handling (`L7-16`).
- **Required verification before implementation:** Inspect `dist/index.html` (confirm import/export chunk is NOT `modulepreload`ed), inspect `dist/sw.js` (confirm async chunk IS precached), and run `npm run test:pwa` (confirm offline starter-board restore and offline export/import still work!).
- **Success criteria:** Returning boot on `/sets/:id/boards/:boardId` does not fetch/eval `zod`, `fflate`, or `mrmime`; offline restore & export pass in Playwright E2E.
- **Adversarial review status:** **Confirmed**.

---

### L8-04 — Demonstrable Inefficiency: Batch IDB writes on import (2,147 sequential `put`s), batch first-visit reads (`readAssetURLs`), and `listBoardSummaries` full-board over-fetching

- **Lane:** Lane 8 (Performance & resource management) — _Cross-references: L7-01_
- **Affected scope:** `src/features/library/storage/board-set-storage.ts`, `src/features/library/storage/asset-urls.ts`, `src/features/library/board-sets/list-board-summaries.ts`.
- **Source locations:** `src/features/library/storage/board-set-storage.ts:127-136`; `src/features/library/storage/asset-urls.ts:63-95`; `src/features/library/board-sets/list-board-summaries.ts:14-51`.
- **Evidence & explanation:** `Verified` (**Demonstrable inefficiencies** on `quick-core-60.obz`):
  1. **`readAssetURLs` (`asset-urls.ts:63-95`):** First visit to a 60-tile board opens up to **60 separate concurrent readonly IDB transactions** (1 per uncached asset) instead of 1 batched readonly transaction per `boardSetId`.
  2. **`insertBoardSetRecords` (`board-set-storage.ts:127-136`):** Executes **2,147 sequential `await store.put(...)`** IPC round-trips inside one transaction (preserving `boards-db.ts:97` unhandled-rejection safety). Pipelining in bounded batches of 64–128 writes where all batch promises are synchronously attached to `Promise.all(batch)` (and drained via `Promise.allSettled` on error) preserves the exact safety invariant while slashing round-trips by ~64×.
  3. **`listBoardSummaries` (`list-board-summaries.ts:14-51`):** Reads all 61 full `OBFBoard` records (2.18 MB JSON, 2,122 buttons + all button translations) on cold start / board-set switch just to extract `{ id, name, translatedNames }`, and builds full `obfToTranslationsByLocale` maps with an O(L²) `findStringTranslations` loop inside `findTranslatedNames`. (Parent loader does NOT re-run on intra-set folder taps, which mitigates frequency.)
- **Root cause:** Simple per-record storage helpers scaled up to 60-board / 2,085-asset sets.
- **High-consequence:** Yes (IDB write rollback invariant at `boards-db.ts:94-99` MUST be preserved!).
- **Should this be fixed?** Yes — items 1 & 2 (plus fixing O(L²) `findTranslatedNames` directly without an IDB schema bump) are P2; persisting precomputed summaries on `BoardSetRecord` should be **Deferred** until a real v2 IDB migration (`L7-01`) is otherwise needed.
- **Action:** Improve
- **Target state:** Batch uncached reads in `readAssetURLs` into 1 readonly transaction per `boardSetId` (preserving partial-failure `AggregateError` reporting); pipeline `insertBoardSetRecords` in bounded batches of 64 with `Promise.allSettled` drain on error; replace `obfToTranslationsByLocale` in `findTranslatedNames` with direct lookup of `obf.strings?.[locale]?.[name]`.
- **Alternatives & trade-offs:** Do _not_ bump `DB_VERSION` to v2 solely for precomputed board summaries yet — direct `obf.strings` lookup fixes the CPU waste immediately with zero migration risk.
- **Impact:** Faster first-visit board switches, markedly faster `quick-core-60.obz` import, lower CPU overhead in `boardSetLoader`.
- **Blast radius:** Local (`library/storage/` and `list-board-summaries.ts`).
- **Effort:** S–M
- **Regression risk:** Medium (HIGH-CONSEQUENCE IDB transaction abort semantics — must verify zero unhandled rejections on write failure!).
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Verify rollback/unhandled-rejection tests in `board-set-storage.test.ts` pass under batched writes.
- **Required verification before implementation:** Run `board-set-storage.test.ts`, `boards-db.test.ts`, `asset-urls.test.ts`, `list-board-summaries.test.ts` in Chromium and WebKit, explicitly testing mid-batch write error & transaction abort with zero unhandled rejections.
- **Success criteria:** First-visit 60-tile board uses 1 IDB transaction; `insertBoardSetRecords` preserves full atomic rollback with zero unhandled rejections; `findTranslatedNames` is O(L).
- **Adversarial review status:** **Confirmed**.

---

### L8-05 — Demonstrable Resource Risk: Unbounded `blob:` object URL pinning across multi-hour AAC sessions (`asset-urls.ts`)

- **Lane:** Lane 8 (Performance & resource management) — _Cross-references: L1-02, L2-05, L7-08_
- **Affected scope:** `src/features/library/storage/asset-urls.ts`.
- **Source locations:** `src/features/library/storage/asset-urls.ts:4-6, 35-55, 97-110`.
- **Evidence & explanation:** `Verified` (**Demonstrable resource growth**, runtime OOM threshold `Inferred` on 2–4 GB tablets). Every loaded asset's `Blob` and `blob:` URL stays cached in `urlsByBoardSetId` until the board set is deleted or the tab closes. Browsing all 61 boards of `quick-core-60.obz` pins **2,085 object URLs / 17.10 MB**; adding `quick-core-24.obz` adds **4.11 MB**; custom photographic/voice-recorded OBZ sets (up to 70 MB observed per `board-file-import.ts:36`) can pin **50–100+ MB** of non-evictable Blob memory for an all-day standalone PWA session.
- **Root cause:** Simple unbounded cache chosen so message-bar symbols survive board navigation (`asset-urls.ts:4`).
- **High-consequence:** Yes (must NEVER revoke a `blob:` URL still displayed on the active board or active `MessageBar`!).
- **Should this be fixed?** Conditional / Defer to P2 — low urgency for users with 1–2 standard sets (~21 MB), meaningful for users browsing multiple large custom photo/audio sets on low-RAM iPads/Chromebooks.
- **Action:** Improve
- **Target state:** Introduce bounded eviction (e.g., evict inactive board sets on set switch or LRU cap by entry count/byte budget) while pinning URLs referenced by the active board and active `MessageBar` (via a lightweight pin/ref-count or active-URL set).
- **Alternatives & trade-offs:** Revoking aggressively risks breaking images/audio in the message bar if pinning has any edge case; keeping pinning clean via `L1-02` media-reference encapsulation minimizes risk.
- **Impact:** Bounds session Blob memory on memory-constrained tablets.
- **Blast radius:** Module (`asset-urls.ts`, `board-loader.ts`, `use-message.ts`).
- **Effort:** M
- **Regression risk:** Medium (HIGH-CONSEQUENCE — premature revocation breaks visible tiles or active message playback).
- **Confidence:** Medium-High (memory footprint `Verified`; device OOM frequency `Inferred`).
- **Priority:** P2
- **Dependencies & prerequisites:** Complete `L1-01` (refresh race) and `L1-02` (media-reference seam) first.
- **Required verification before implementation:** Test navigating across 3+ board sets while keeping a tile from Set 1 in `MessageBar` (asserting Set 1's message-bar image and recorded audio remain playable while Set 1's unreferenced board assets are revoked).
- **Success criteria:** Unreferenced object URLs from inactive sets are reclaimed; active board and message-bar media remain intact.
- **Adversarial review status:** **Confirmed**.

---

## Compact P3 & Skip Summary Table

| ID        | Item                                                                                                                    | Source                                                             | Classification          | Priority | Adversarial Verdict & Notes                                                                                                                                                                                                                           |
| --------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L8-06** | Gate `<OnboardingDialog>` when `!onboarding.shouldShow` so idle `useMediaQuery` listeners aren't registered permanently | `src/app/shell/app-shell.tsx:57-62`, `onboarding-dialog.tsx:41-76` | Measured / Demonstrable | P3       | Trivial 1-line check (preserve exit animation via `useLastNonNull` or only skip once dismissed & exited).                                                                                                                                             |
| **L8-07** | Skip redundant `restoreMessageDraft()` in `boardLoader` on intra-set navigations (ignored by mounted `useMessage`)      | `src/app/routing/board-set/board-loader.ts:25-28`                  | Demonstrable            | P3       | Minor latency win; be careful to preserve initial load & reload hydration after error boundary recovery!                                                                                                                                              |
| **L8-08** | Omit CSS `filter: brightness(var(--tile-brightness))` on tile `<img>` when `brightness === 1` (default)                 | `src/features/board/tile/tile-appearance.ts:79-82`                 | Theoretical / Inferred  | P3       | Avoids compositor filter layer on 60 tiles at default setting; trivial conditional.                                                                                                                                                                   |
| **L8-09** | Lazy-load Paraglide's 35 locales (`messages-ChIXeYGJ.js`, 227 KB raw / 53 KB br)                                        | `vite.config.ts:30, 124`                                           | Measured                | **Skip** | **Refuted / Skip during adversarial review** (see `./audit/refuted.md`): Paraglide v3 `locale-modules` still imports all 35 statically; async wrapper adds flash/complexity while SW still must precache all 53 KB br for offline language switching. |
| **L8-10** | Consolidate 7 `window.addEventListener("storage", ...)` listeners in `persisted-store.ts`                               | `src/shared/stores/persisted-store.ts:55`                          | Theoretical             | **Skip** | Constant 7 listeners, zero leak, negligible overhead.                                                                                                                                                                                                 |

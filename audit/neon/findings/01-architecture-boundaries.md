# Lane 1: Architecture, Boundaries & Abstraction Leakage

## Scope & Methodology

- **Areas inspected:** `docs/architecture.md`, `oxlint.config.ts`, `tsconfig.app.json`, `vite.config.ts`, `src/main.tsx`, `src/app/`, `src/shared/`, `src/features/board/index.ts`, `src/features/library/index.ts`, and boundary-adjacent modules across both features.
- **Methods:** Direct source audit combined with full static import-graph extraction and Tarjan strongly-connected-components (SCC) cycle detection across all 299 non-generated TS/TSX files (175 production files).

## Verdict & Architectural Strengths to Retain

The architecture is **coherent, proportionate, and well-matched** to a single-maintainer, offline-first, client-side AAC PWA. Static analysis confirms **zero file-level circular dependencies** across all 175 production files (`SCCs = []`), **zero cross-layer relative imports** inside `src/`, and **100% adherence** to the documented 6-layer internal DAG inside `src/features/library/` (`obf/` → `storage/` → `board-sets/` → `{import/, export/, translation/}` → `catalog/` → `panel/`).

### Deliberate Retention Decisions

- **Unidirectional 4-tier architecture (`app` → `board` → `library` → `shared`)** (`Verified`): Clean separation with zero upward leakage; `src/shared/` imports nothing from `@app`, `@features`, or `react-router`.
- **Mechanical ownership boundaries for IndexedDB & Built-in AI** (`Verified`): `oxlint.config.ts:14-26, 109-116, 191-236` isolates `idb`/`indexedDB` to `library/storage/` (+ `library/testing/db.ts`) and `@shayc/react-built-in-ai` to `board/suggestions/` and `library/translation/`.
- **Module-singleton stores (`createExternalStore` / `createPersistedStore`)** (`Verified`): Retain. In a zero-SSR client SPA where route loaders (`root-index-route.ts`, `board-loader.ts`), Paraglide global bindings (`language-store.ts:71-72`), imperative playback (`speech-store.ts:115-126`), and drawer-surviving downloads (`board-set-downloads.ts`) must run outside React, singletons are simpler and more appropriate than DI/Context providers. Meanwhile `PlaybackCoordinator` _is_ Context-owned (`playback-provider.tsx`) specifically for unmount cleanup — a sound hybrid split.
- **Canonical OBF persistence + read-time `obfToBoard` projection** (`Verified`): Keeps stored records round-trip compatible while letting runtime UI types evolve freely.
- **`AppProviders` in `src/shared/providers/app-providers.tsx`** (`Verified`): Imports 100% `@shared/*`, enforces that `shared/playback` reads no settings store directly, and allows `@shared` and `@features` tests to render real providers without violating `@app` isolation.
- **DOM-driven switch scanning & `library` owning `board-types.ts`** (`Verified`): Keeps `Grid`/`Tile` scanning-free and avoids a `shared/domain` grab-bag.

---

## Detailed Findings

### L1-01 — Eager import-time IndexedDB/`BroadcastChannel` side effects & unguarded refresh race in `board-sets-store.ts`

- **Lane:** Lane 1 (Architecture, boundaries & abstraction leakage) — _Cross-references: L2-06, L7-08, L9-02_
- **Affected scope:** `src/features/library/board-sets/board-sets-store.ts`, transitively all consumers of `@features/library` (`src/features/library/index.ts`).
- **Source locations:** `src/features/library/board-sets/board-sets-store.ts:30, 32-45, 52-56`; `src/features/library/index.ts:16-23, 31`.
- **Evidence & explanation:** `Verified`. At module evaluation time, `board-sets-store.ts` constructs `new BroadcastChannel("board-sets-sync")` (line 30, unguarded if unavailable/restricted), attaches a listener (line 52), and invokes `void refreshBoardSets()` (line 56), opening IndexedDB before React mounts or route loaders run. Because `src/features/library/index.ts` statically re-exports UI/hooks that import `board-sets-store.ts`, _any_ consumer of `@features/library` (including pure path helpers in `use-board-route.ts:1` and `message-draft.ts:1`) triggers IDB I/O and global channel allocation on import, inhibits tree-shaking if code-splitting is introduced, and can double-report DB open errors pre-mount. Furthermore, `refreshBoardSets()` (lines 32-45) has no monotonic sequence/generation guard: if an earlier read resolves after a concurrent `addBoardSet()` refresh, it overwrites `boardSetsStore` with stale records and invokes `revokeAssetURLsExcept(...)` without the new set's ID, revoking active `blob:` URLs on screen.
- **Root cause:** Top-level imperative initialization + lack of latest-wins ordering in `refreshBoardSets()`, amplified by a single flat feature barrel.
- **High-consequence:** Yes (data/UI consistency and active asset URL revocation).
- **Should this be fixed?** Yes — small, localized fix eliminating a real race condition and unsolicited module-load I/O.
- **Action:** Improve
- **Target state:** Keep the singleton store, but initialize `BroadcastChannel` (with feature/`try-catch` guard) and the initial `refreshBoardSets()` lazily on first `useBoardSets()` subscription or store mutation (`ensureBoardSetsInitialized()`). Add a monotonic `refreshGeneration` counter in `refreshBoardSets()` so stale completions never call `revokeAssetURLsExcept` or overwrite newer state.
- **Alternatives & trade-offs:** Replacing the singleton with React Context was rejected because route loaders/actions and background translation run outside React. Splitting `@features/library` into sub-barrels is unnecessary once side effects are lazy.
- **Impact:** Eliminates stale-overwrite/URL-revocation race (demonstrable reliability fix), prevents startup crashes if `BroadcastChannel` throws, removes hidden IDB I/O from pure unit tests, and unblocks future code-splitting of import/export.
- **Blast radius:** Module (`board-sets-store.ts` is internal to `library`; `useBoardSets` has 2 prod callers).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Coordinate with `L9-02` / `L7-08` (also address concurrent `getAssetURL` vs `revokeAssetURLsExcept` epoch in `asset-urls.ts`).
- **Required verification before implementation:** Add unit tests in `board-sets-store.test.ts` proving (1) out-of-order `refreshBoardSets()` calls ignore stale completions and preserve newer set URLs, (2) `BroadcastChannel` receipt refreshes state and revokes deleted URLs, and (3) startup works when `BroadcastChannel` is unavailable/throws. Run `npm test` in Chromium and WebKit.
- **Success criteria:** Zero top-level I/O on module import; latest-wins refresh semantics verified by test; all 1,159+ Chromium/WebKit tests pass.
- **Adversarial review status:** **Confirmed** (code directly inspected; race and module-load side effect verified).

---

### L1-02 — Storage-layer abstraction leak from `library/storage/asset-urls.ts` into `board/message/message-draft.ts`

- **Lane:** Lane 1 (Architecture, boundaries & abstraction leakage) — _Cross-references: L7-05, L8-05_
- **Affected scope:** `src/features/library/index.ts`, `src/features/library/storage/asset-urls.ts`, `src/features/board/message/message-draft.ts`.
- **Source locations:** `src/features/library/index.ts:24, 34`; `src/features/board/message/message-draft.ts:1, 56-60, 82-101, 146-156`.
- **Evidence & explanation:** `Verified`. `library/index.ts` re-exports storage internals (`findAssetKey`, `readAssetURLs`, `type AssetKey`) straight from `./storage/asset-urls` for one consumer: `message-draft.ts`. Consequently, `board` knows that stored assets use `blob:` URLs (`toSavedSrc`, line 100), validates `AssetKey`'s internal `{ boardSetId, path }` fields (`parseAssetKey`, lines 146-156), depends on object-identity map keys in `readAssetURLs` (line 56), and passes a storage error message string into `library/storage`.
- **Root cause:** Ephemeral `blob:` URLs are carried directly on `BoardButton`/`TilePart`, forcing `message-draft.ts` to invert and reconstruct storage keys at the serialization boundary.
- **High-consequence:** No (persisted `localStorage` draft format must remain backward-compatible, so keep JSON keys unchanged).
- **Should this be fixed?** Yes — cleans the `board → library` seam cleanly in ~20 LOC.
- **Action:** Improve
- **Target state:** Expose domain-level media-reference persistence helpers from `library/board-sets/` (e.g., `serializeMediaSrc`, `parseAssetKey`, `resolveMediaAssetURLs`) while preserving exact `localStorage` JSON schema (`imageSrc`, `soundSrc`, `imageAssetKey`, `soundAssetKey`). Remove raw `findAssetKey` and `readAssetURLs` from `library/index.ts`.
- **Alternatives & trade-offs:** Replacing `imageSrc: string` with an opaque media-reference object across `Tile`/`MessageBar`/`plan-playback` would touch dozens of files for marginal benefit. Retaining as-is is tolerable short-term but leaks storage mechanics across the feature boundary.
- **Impact:** Encapsulates `blob:` URL mechanics and `AssetKey` validation inside `library`, simplifying future object-URL lifecycle or LRU eviction changes (`L8-05`).
- **Blast radius:** Local (2 modules + barrel + `message-draft.test.ts`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Preserve exact `localStorage` key/field structure for backward compatibility with existing drafts.
- **Required verification before implementation:** Run `message-draft.test.ts`, `asset-urls.test.ts`, `app-routes.test.tsx`, and `e2e/pwa-offline.spec.ts`.
- **Success criteria:** Zero references to `"blob:"` or `{ boardSetId, path }` parsing in `src/features/board/`; all existing draft round-trip tests pass unchanged.
- **Adversarial review status:** **Confirmed**.

---

### L1-03 — `oxlint.config.ts` boundary enforcement bypassed by relative imports and missing `import/no-cycle` & narrow path scopes

- **Lane:** Lane 1 (Architecture, boundaries & abstraction leakage) — _Cross-references: L6-05_
- **Affected scope:** `oxlint.config.ts` (governance for `src/`).
- **Source locations:** `oxlint.config.ts:28-44, 166-257`; `docs/architecture.md:179-180`.
- **Evidence & explanation:** `Verified` / `Static analysis`. `no-restricted-imports` restricts cross-layer imports solely via alias patterns (`@app/**`, `@features/**`, `@features/*/**`). Any relative import crossing a boundary (e.g., `../library/storage/boards-db` from `src/features/board/` or `../../app/...` from `src/shared/`) passes `npm run lint` cleanly. Currently **0** violations exist inside `src/` (only `src/app/settings/settings-drawer.tsx:16` traverses `../../../package.json`). Additionally, `import/no-cycle` is available in the enabled `import` plugin but not enabled, `src/main.tsx` is outside the `src/app/**` barrel override, and `src/app/routing/testing/` is outside the `src/app/**/*.test.*` override.
- **Root cause:** Boundary rules were authored around path aliases without guarding relative escapes or cycles.
- **High-consequence:** No (0 current violations; prevents future drift by contributors or AI tooling).
- **Should this be fixed?** Yes (requires maintainer sign-off per `AGENTS.md` infrastructure rule).
- **Action:** Introduce
- **Target state:** Block relative cross-boundary patterns (e.g., `../../**` in `src/` with `!../../../package.json` on `settings-drawer.tsx`, plus `../library/**` in `board` and `../board/**` in `library`), include `src/main.tsx` and `src/app/**/testing/**` in app overrides, and enable `"import/no-cycle": "error"` (and restrict `dom-chromium-ai` globals per `L6-05`).
- **Alternatives & trade-offs:** Adding `dependency-cruiser` or ESLint `boundaries` is unnecessary extra tooling when Oxlint handles this natively. Do _not_ add per-folder overrides for `library/`'s 6 internal folders — convention keeps them 100% clean today.
- **Impact:** Closes the main loophole in mechanical architectural enforcement at near-zero maintenance cost.
- **Blast radius:** Local (config-only).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Maintainer approval for `oxlint.config.ts` update.
- **Required verification before implementation:** Run `npm run lint` (measure runtime delta with `import/no-cycle`) and verify a temporary relative cross-boundary import fails lint.
- **Success criteria:** Relative cross-layer imports and cycles fail `npm run lint`; clean repo passes in <2s.
- **Adversarial review status:** **Confirmed**.

---

### L1-04 — Decouple `features/board/` from `react-router` (`use-board-route.ts`) while retaining `library/board-paths.ts`

- **Lane:** Lane 1 (Architecture, boundaries & abstraction leakage)
- **Affected scope:** `src/features/board/navigation/{use-board-route.ts,use-board-navigation.ts,board-selector.tsx}`, `src/features/board/communication-board.tsx`, `src/app/routing/board-set/board-page.tsx`, `src/app/shell/app-header.tsx`.
- **Source locations:** `src/features/board/navigation/use-board-route.ts:1-29`; `src/features/board/navigation/use-board-navigation.ts:14`; `src/features/board/testing/render-communication-board.tsx:30`.
- **Evidence & explanation:** `Verified`. `use-board-route.ts` is the _only_ file in `features/board/` importing `react-router` and the _only_ file in `board/` importing `BOARD_ROUTE_PATTERN`/`boardPath`. Both `BoardPage` (which already passes `board` with `board.id` + `rootBoardId`) and `AppHeader` (which passes `boards`) let child components reach back into `react-router` via `useMatch()`. Consequently, `canGoHome = Boolean(rootBoardId) && boardId !== rootBoardId` (`use-board-navigation.ts:14`) compares against the URL-matched `boardId` instead of `board.id`: outside a matching route (such as `render-communication-board.tsx:30`'s default `"/"`), `boardId` is `undefined`, making `canGoHome` evaluate `true` even on the root board while `goToBoard` no-ops, and forcing `<MemoryRouter>` in every board render test.
- **Root cause:** Reusing `library/board-paths.ts` inside `board` avoided passing one navigation callback from `BoardPage` and `AppHeader`.
- **High-consequence:** No.
- **Should this be fixed?** Conditional — **Yes (P2)** for decoupling `features/board/` (only 2 prod callers); **No / Defer** for moving `board-paths.ts` out of `library` (inverting `Link` rendering through `BoardSetLibrary → BoardSetList → BoardSetListItem` and 3 import hooks adds prop-drilling ceremony with little benefit for a 2-route app).
- **Action:** Simplify
- **Target state:** Move `use-board-route.ts` to `src/app/routing/board-set/`. Pass `onNavigateToBoard` into `CommunicationBoard` (computing `canGoHome` from `board.id !== rootBoardId`) and `currentBoardId` + `onSelectBoard` into `BoardSelector`.
- **Alternatives & trade-offs:** Keeping `use-board-route.ts` in `board` is low-harm (only 29 LOC), but moving it eliminates `react-router` from `features/board/` completely and fixes the `board.id` vs URL split-brain.
- **Impact:** Makes `features/board/` completely router-agnostic and simplifies board component tests.
- **Blast radius:** Module (2 prod callers + 3 board test files).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2 (Part A: `board`) / Defer (Part B: `library`).
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Run `board-selector.test.tsx`, `use-board-navigation.test.tsx`, `communication-board.test.tsx`, `app-routes.test.tsx`.
- **Success criteria:** Zero `react-router` imports in `src/features/board/`; `canGoHome` derives directly from `board.id` and `rootBoardId`.
- **Adversarial review status:** **Confirmed**.

---

## P3 & Skip Summary

| ID        | Item                                                                                                                                                                     | Source                                                                               | Priority                | Decision & Rationale                                                                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1-05** | `library/index.ts` re-exports raw `storage` getters (`getBoardSetRecord`, `listBoardSetRecords`) with implicit newest-first ordering assumed by `root-index-route.ts:26` | `src/features/library/index.ts:25-28`, `root-index-route.ts:26`                      | P3                      | **Defer** — avoid thin 1-line renaming wrappers; introduce intent-revealing `findLatestBoardSet()` / `loadBoardSet()` opportunistically when `board-sets/` evolves.               |
| **L1-06** | Incomplete test reset for non-persisted singletons (`voicesByLanguageStore`, `board-set-downloads.ts`)                                                                   | `src/shared/speech/speech-store.ts:72-80`, `src/shared/testing/stub-speech.ts:75-84` | P1 (tracked in `L5-01`) | Tracked and deduplicated under Lane 5 (`L5-01`).                                                                                                                                  |
| **L1-07** | Intra-`board` folder type edges, `theme.ts` length (491 LOC), `vite.config.ts` constant imports, single-layer `@shared` primitives                                       | `src/features/board/`, `src/shared/theme/theme.ts`, `vite.config.ts:7-11`            | **Skip**                | **Retain** — file-level graph is 100% acyclic; `theme.ts` is cohesive; `vite.config.ts` imports pure side-effect-free constants; `@shared` helpers are genuinely domain-agnostic. |

## Lane Limitations

- Static import-graph analysis covers TypeScript static imports; dynamic runtime coupling via `window` events (`storage`), `BroadcastChannel`, and React Router loader IDs was traced manually across all call sites.

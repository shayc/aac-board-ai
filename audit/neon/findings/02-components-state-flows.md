# Lane 2: Components, Modules, State & Competing Execution Flows

## Scope & Methodology

- **Areas inspected:** All production React components, hooks, stores, and orchestration flows in `src/main.tsx`, `src/app/`, `src/features/board/`, `src/features/library/`, and `src/shared/`. (Technical accessibility/switch scanning is detailed in Lane 11; i18n/RTL/Built-in AI in Lane 12.)
- **Methods:** Line-by-line state/effect/closure tracing, verification of all 16 `useExternalStore` selectors, behavioral comparison of suspected competing execution paths, and runtime checks in V8/Node.

## Verdict & Strong Patterns Worth Retaining

Component design, React 19 ergonomics (`useEffectEvent`, `use()`, `<Context value={...}>`), React Compiler discipline (`panicThreshold: "all_errors"`, zero render-phase ref mutations, zero infinite-loop `useSyncExternalStore` selectors), and state ownership boundaries are **notably strong**.

### Deliberate Retention Decisions

- **Compiler-native hot-path isolation** (`Verified`): `useMessage` ref-backed callbacks (`use-message.ts`), individual-member wiring in `CommunicationBoard` (`communication-board.tsx:100-111`), slice-subscribed playback (`use-playback.ts`), and `dispatch`-only `SnackbarProvider` context prevent tile-grid re-renders on message edits and playback cue updates.
- **Unified import pipelines & drawer composition** (`Verified`): All 6 import entry points share `importBoardFile`, all 3 file flows share `useImportBoardFiles`, all 3 URL flows share `importBoardFileFromURL`, and both drawers share `AppDrawer` + `useLastNonNull`. Do **not** merge the 4 distinct dialogs (`OnboardingDialog`, `BoardFileURLImportPage`, `BoardSetDeleteDialog`, `BoardSetInfoDialog`) or `focusableDisabledProps` vs `DownloadButton` (intentional visual/ARIA difference).
- **Consistent `createPersistedStore` cross-tab sync without echo loops** (`Verified`) and **two-tier route error boundaries** (`app-routes.tsx:18-25`).

---

## Detailed Findings

### L2-01 — `VoiceSelect` crashes `SettingsDrawer` on non-BCP-47/empty `voice.lang`; consolidate `Intl.DisplayNames` formatting into `locale.ts`

- **Lane:** Lane 2 (Components, modules, state & competing execution flows) — _Cross-references: L6-02, L7-02, L9-03, L12-02_
- **Affected scope:** `src/app/settings/speech-settings.tsx`, `src/shared/speech/speech-store.ts`, `src/app/settings/use-language-options.ts`, `src/app/settings/language-settings.tsx`, `src/shared/language/locale.ts`.
- **Source locations:** `src/app/settings/speech-settings.tsx:91-105`; `src/shared/speech/speech-store.ts:66-70`; `src/app/settings/use-language-options.ts:5-15`; `src/shared/language/locale.ts:1-4, 20-31`.
- **Evidence & explanation:** `Verified` (reproduced directly in Node/V8: `new Intl.DisplayNames(["en"], { type: "language" }).of("en_US")` and `.of("")` both throw `RangeError: invalid_argument`). `VoiceSelect` groups voices by raw `voice.lang` (line 91) without `normalizeLocale`, then when `voiceGroups.length > 1`, invokes `languageNames.of(voiceLocale)` (line 103) with no `try/catch`. Android Chrome/WebView, ChromeOS, and Linux speech engines routinely emit underscore tags (`"en_US"`, `"zh_CN"`) or `""` — throwing an uncaught `RangeError` during render that trips `AppDrawer`'s `<ErrorBoundary>` (`app-drawer.tsx:59-67`) and locks the user out of **all** Settings (speech, language, tile appearance, switch scanning). Additionally, `groupVoicesByLanguage` (`speech-store.ts:69`) maps `voice.lang === ""` to key `""`, injecting a blank `<MenuItem value="">` in `LanguageSettings` (`use-language-options.ts:7`), and `useLanguageOptions` omits a persisted voice-only `language` before `voiceschanged` fires (rendering an out-of-range MUI `<Select>`).
- **Root cause:** Competing inline `Intl.DisplayNames` call in `VoiceSelect` bypassed `src/shared/language/locale.ts`'s normalization and `try/catch` boundary.
- **High-consequence:** Yes (breaks access to all AAC settings on affected Android/Linux devices).
- **Should this be fixed?** Yes.
- **Action:** Consolidate
- **Mandatory Behavioral Diff (Consolidate):**

| Dimension                    | Path A (`locale.ts:getNativeLanguageName`)                           | Path B (`speech-settings.tsx:VoiceSelect`)                            | Consolidated Target                                                                                                                                                                            |
| ---------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inputs                       | `locale: string`                                                     | `voiceLocale: string`, `uiLocale: Locale`                             | Keep `getNativeLanguageName(locale)` + add `getLocaleDisplayName(locale, displayLocale)` in `locale.ts` sharing safe `Intl.DisplayNames` helper (**intentional output difference preserved**). |
| Normalization                | Strips region & normalizes `_`→`-` via `getLanguageCode`             | **None** — raw `voice.lang` grouped and passed directly               | **Bug in Path B.** Normalize via `normalizeLocale(voice.lang)` before `Map.groupBy` (merges `"en_US"` & `"en-US"`) and inside `getLocaleDisplayName`.                                          |
| Edge cases & errors          | `""`, `"en_US"`, invalid tag → returns fallback string, never throws | `""`, `"en_US"`, invalid tag → throws uncaught `RangeError`           | Never throws; returns normalized tag / raw fallback on error.                                                                                                                                  |
| Side effects / compatibility | Pure; works on all OS engines                                        | Crashes `SettingsDrawer` on Android/Linux underscore/blank voice tags | Pure; restores cross-platform compatibility while preserving 100% of `speech-settings.test.tsx` output.                                                                                        |

- **Target state:** `locale.ts` owns all `Intl.DisplayNames` formatting with `normalizeLocale` + `try/catch`; `groupVoicesByLanguage` ignores empty/invalid language codes; `useLanguageOptions` always includes the currently active `language`.
- **Alternatives & trade-offs:** Local `try/catch` in `VoiceSelect` alone would still split `"en_US"` vs `"en-US"` into duplicate headers and leave `Intl.DisplayNames` logic fragmented.
- **Impact:** Eliminates a guaranteed Settings crash on devices with underscore/blank OS voice tags and prevents blank/out-of-range Language dropdown items.
- **Blast radius:** Module (`locale.ts`, `speech-store.ts`, `speech-settings.tsx`, `use-language-options.ts`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Pair with `L12-05` (`getLanguageCode` canonicalization for `iw-IL` → `he`).
- **Required verification before implementation:** Add tests in `speech-settings.test.tsx`, `use-language-options.test.ts`, and `locale.test.ts` covering `"en_US"`, `"zh_CN"`, `""`, and voice-only language before `voiceschanged`.
- **Success criteria:** `VoiceSelect` renders `"en_US"` and `"en-US"` cleanly under one localized header without throwing; no blank `""` option in `LanguageSettings`.
- **Adversarial review status:** **Confirmed** (V8 crash reproduced; blast radius verified as `SettingsDrawer` content via `AppDrawer`'s `ErrorBoundary`, refuting Lane 7's wider "whole app crash" phrasing).

---

### L2-02 — `SnackbarProvider` state machine mixes preemption with FIFO queueing, trapping newer notifications behind stale ones during exit transitions

- **Lane:** Lane 2 (Components, modules, state & competing execution flows)
- **Affected scope:** `src/shared/snackbar/snackbar-provider.tsx` (all snackbar notifications: imports, downloads, export/delete errors, playback failure).
- **Source locations:** `src/shared/snackbar/snackbar-provider.tsx:23-27, 112-147`; `src/features/library/import/use-import-board-files.ts:46-68`; `src/shared/snackbar/snackbar-provider.test.tsx:55-69`.
- **Evidence & explanation:** `Verified` (reducer trace + verified against test contract `"replaces the current message with a new one after its exit transition"` at `snackbar-provider.test.tsx:55`). When `state.current` is defined and `"show"` fires, `snackbarReducer` appends to `queue` and sets `open: false` (lines 118-124). When a fast operation completes during the ~200ms exit transition of a prior snackbar (e.g., user drops a small `.obf` right after an earlier toast: `"Importing board file…"` queues at index 0, import finishes in ~30ms and `"Board set imported"` queues at index 1), `"exited"` pops `queue[0]` with `open: true` even when `queue.length > 1` (lines 133-139). `"Importing board file…"` then sits on screen for **4 full seconds after the import already succeeded**, hiding the result. If `queue[0]` is an error (`autoHideDuration: null`), `queue[1]` stays trapped indefinitely until manually dismissed — contradicting preemption behavior 200ms later.
- **Root cause:** FIFO `queue: readonly QueuedSnackbar[]` combined with immediate `open: false` preemption creates inconsistent behavior whenever 2+ `"show"` dispatches arrive during one exit transition.
- **High-consequence:** No (UI notification state, though misleading status after file imports/failures hurts clarity).
- **Should this be fixed?** Yes — simplifies state from an array to a single `pending` slot while fixing the bug.
- **Action:** Simplify
- **Target state:** Replace `queue: readonly QueuedSnackbar[]` with `pending: QueuedSnackbar | undefined`. On `"show"` while `state.current` exists, overwrite `pending: action.snackbar` and set `open: false`; on `"exited"`, promote `pending` (if any) to `current` with `open: true` and `pending: undefined`, else set `current: undefined, open: false`.
- **Alternatives & trade-offs:** Keeping a strict FIFO queue for errors (never preempting urgent errors with info toasts) is an explicit UX alternative; however, existing test `snackbar-provider.test.tsx:105-120` explicitly asserts a `"success"` toast replaces an `"error"` toast, confirming latest-wins preemption is the intended contract.
- **Impact:** Removes stale-toast traps and reduces reducer complexity.
- **Blast radius:** Local (`snackbar-provider.tsx`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add a test in `snackbar-provider.test.tsx` dispatching two `"show"` calls rapidly during an exit transition and verifying the latest message shows immediately after exit (without showing the superseded intermediate message).
- **Success criteria:** Rapid `show(A) → show(B) → show(C)` during A's exit displays `C` directly; all existing `snackbar-provider.test.tsx` tests pass.
- **Adversarial review status:** **Confirmed**.

---

### L2-03 — `useLatestAsync` resurfaces stale result/error with `isPending: false` on disable→re-enable; `useRewriterSource` omits `tone` from `deps`

- **Lane:** Lane 2 (Components, modules, state & competing execution flows) — _Cross-references: L3-05, L9-07_
- **Affected scope:** `src/shared/hooks/use-latest-async.ts`, `src/features/board/suggestions/sources/use-rewriter-source.ts`.
- **Source locations:** `src/shared/hooks/use-latest-async.ts:18-67`; `src/features/board/suggestions/sources/use-rewriter-source.ts:31-37`.
- **Evidence & explanation:** `Verified` (direct state/effect trace). In `useLatestAsync`, `result` stores only `dependencyKey` and is never cleared when `run` becomes `undefined` (`isEnabled = false`). When `isEnabled` toggles `true → false → true` with the same `deps` (e.g., an AI engine fails, leaves `"ready"`, and re-enters `"ready"` on retry with the same message text), `currentResult = isEnabled && result?.dependencyKey === dependencyKey ? result : undefined` (lines 57-58) matches the old `result` on render and returns `{ value: staleValue, error: staleError, isPending: false }` while the new request is actually in flight (flashing `"Couldn't get suggestions"` instead of pending dots). Also, a synchronous throw inside `runLatest(signal)` at line 31 escapes uncaught. Separately, `useRewriterSource` omits `tone` from `deps: [text, sharedContext, language]` (latent today because callers pass static literals `"as-is"` and `"more-casual"`).
- **Root cause:** Result validity keyed solely on `dependencyKey` without tracking enabled-cycle generation.
- **High-consequence:** No (progressive enhancement AI suggestions).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Track an enabled-cycle / run token (or reset `result` to `undefined` when `!isEnabled`), wrap synchronous `runLatest(signal)` throws into rejected state, and include `tone` in `useRewriterSource`'s `deps`.
- **Alternatives & trade-offs:** None — minimal 5-line fix.
- **Impact:** Eliminates stale-error flashes on AI retry and eliminates latent staleness if `tone` becomes dynamic.
- **Blast radius:** Local (`use-latest-async.ts`, `use-rewriter-source.ts`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add a test in `use-latest-async.test.ts` toggling `run: fn → undefined → fn` with unchanged `deps` and asserting `isPending: true, value: undefined, error: undefined` until the new promise settles.
- **Success criteria:** Re-enabling with identical `deps` never exposes prior settled value/error while the new request is pending.
- **Adversarial review status:** **Confirmed**.

---

### L2-04 — `ErrorBoundary` swallows caught render errors without calling `reportError`, violating the documented error-reporting invariant

- **Lane:** Lane 2 (Components, modules, state & competing execution flows) — _Cross-references: L6-04, L9-10_
- **Affected scope:** `src/shared/ui/error-boundary.tsx`, `src/app/shell/app-drawer.tsx`, `src/app/shell/app-shell.tsx`, `src/features/board/communication-board.tsx`.
- **Source locations:** `src/shared/ui/error-boundary.tsx:12-29`; `src/main.tsx:11-17`; `docs/architecture.md:56-62`; `node_modules/react-dom/cjs/react-dom-client.production.js:6185-6187`.
- **Evidence & explanation:** `Verified`. `docs/architecture.md:56-58` states: _"An error is reported where it stops. A catch that keeps an error from travelling further passes it to `reportError`, because the message on screen never names the cause."_ `ErrorBoundary` implements only `static getDerivedStateFromError()` without `componentDidCatch`, and `createRoot` passes no `onCaughtError`. Verified in installed React 19 `react-dom`: `defaultOnCaughtError` calls `console.error(error)` only, **not** `reportError(error)`. Consequently, render crashes caught by `AppDrawer` (showing generic `"Couldn't load settings"`/`"Couldn't load library"`) or `OnboardingDialog` (`fallback={null}`) never call `reportError` — unlike `RouteErrorBoundary` (`app-router.tsx:9`). Note: `MessageSuggestions` (`communication-board.tsx:162`) is built-in AI, which `docs/architecture.md:61-62` explicitly exempts from `reportError`.
- **Root cause:** Omission of `componentDidCatch` on `ErrorBoundary` (assuming React 19's default caught-error logging matched `reportError`).
- **High-consequence:** No (observability / invariant compliance).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Add `componentDidCatch(error: Error)` calling `reportError(error)` when `shouldReport` (default `true`, set `false` on `MessageSuggestions`'s boundary per the built-in AI exception) — or accept an `onError` callback defaulted to `reportError`.
- **Alternatives & trade-offs:** Configuring `onCaughtError: reportError` on `createRoot` in `src/main.tsx` would also report exempted built-in AI render errors in `MessageSuggestions` and wouldn't apply inside `renderWithProviders` tests. Handling it in `ErrorBoundary` keeps tests and production aligned and allows the AI opt-out.
- **Impact:** Restores 100% consistency with the documented `reportError` invariant.
- **Blast radius:** Local (`error-boundary.tsx` + 1 prop on `communication-board.tsx:162`).
- **Effort:** S
- **Regression risk:** Low (update `error-boundary.test.tsx` / `app-drawer.test.tsx` with `collectReportedErrors()`).
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Pair with `L6-04` (multi-file `archive-too-large` `reportError` gap).
- **Required verification before implementation:** Assert `collectReportedErrors()` receives the caught error in `error-boundary.test.tsx` and `app-drawer.test.tsx`.
- **Success criteria:** Every non-exempt `ErrorBoundary` catch passes the cause to `reportError`.
- **Adversarial review status:** **Confirmed** (verified directly in `error-boundary.tsx` and installed `react-dom` production bundle).

---

### L2-05 — `useMessage` stale `shouldClearAfterPlayback` closure, empty-message `play()` state corruption, and revoked `blob:` URL retention after board-set deletion

- **Lane:** Lane 2 (Components, modules, state & competing execution flows) — _Cross-references: L6-06, L7-08, L8-07_
- **Affected scope:** `src/features/board/message/use-message.ts`, `src/features/board/shortcuts/use-board-shortcuts.ts`, `src/features/board/tile/tile-activation.ts`, `src/app/routing/board-set/board-loader.ts`.
- **Source locations:** `src/features/board/message/use-message.ts:39, 52-59, 105-120`; `src/features/board/shortcuts/use-board-shortcuts.ts:57-59`; `src/features/board/tile/tile-activation.ts:84`; `src/features/board/message/message.ts:44-49`; `src/features/library/board-sets/board-sets-store.ts:36`.
- **Evidence & explanation:** `Verified` (**HIGH-CONSEQUENCE** core AAC state machine; note `CommunicationBoard` intentionally remains mounted across board navigations so active messages survive folder clicks — do **not** key it on `board.id`!). Three concrete bugs:
  1. **Empty-message `play()` corrupts `hasPlayed` and interrupts active playback:** Pressing `Cmd/Ctrl+Enter` (`use-board-shortcuts.ts:58`) or activating a `:speak` tile (`tile-activation.ts:84`) when `message.parts.length === 0` invokes `message.play()` → `playback.play({ owner: "board-message", steps: [] })` (interrupting active playback such as a voice preview) → returns `"completed"` → calls `setPlayed(true)` → leaves `{ parts: [], isWordOpen: false, hasPlayed: true }` (an invalid state per `message.ts:44-49`).
  2. **Stale `shouldClearAfterPlayback` closure in `useMessage.play()` (`use-message.ts:39, 57, 105-120`):** Because `SettingsDrawer` has an invisible backdrop and does not stop playback, toggling "Clear after speaking" while a message plays causes `setPlayed(true) → commit(next)` to decide whether to clear `localStorage` using the **stale** pre-playback preference. Likewise, toggling `false → true` _after_ a message finished playing leaves the played message persisted in `localStorage` until the next edit, contradicting the privacy guarantee at `use-message.ts:56`.
  3. **Revoked `blob:` URLs retained in `useMessage` after deleting a board set:** Deleting Set A while a tile from Set A is in the composed message revokes its `blob:` URLs via `revokeAssetURLsExcept()`, yet `useMessage` remains mounted with dead `blob:` `imageSrc`/`soundSrc` (broken images/sounds until reload).
- **Root cause:** Closure capture across async `await completion`, missing empty-parts guard on `play()`, and no invalidation bridge between asset-URL revocation and live `useMessage` parts.
- **High-consequence:** Yes (core AAC composition & privacy of played drafts).
- **Should this be fixed?** Yes (items 1 & 2 are P2 quick fixes; item 3 pairs cleanly with `L8-05` / `L7-08` asset URL lifecycle).
- **Action:** Improve
- **Target state:**
  1. In `useMessage.play()`, return early (no-op) when `messageRef.current.parts.length === 0 && editsAfterPlay.length === 0`.
  2. Read current `shouldClearAfterPlayback` via a live store getter (`getMessagePreferences().shouldClearAfterPlayback`) or ref inside `commit()` and `messageToEdit()`, and clear the saved draft in an effect if `shouldClearAfterPlayback` turns `true` while `message.hasPlayed` is `true`.
  3. Coordinate with `L8-05` / `L7-08` so live `MessageBar` parts either pin their asset URLs or gracefully degrade on `<img onError>` without showing broken image icons.
- **Alternatives & trade-offs:** Keying `<CommunicationBoard>` on `boardSetId` would wipe messages intentionally composed across board sets or during set switch — **rejected** (`app-routes.test.tsx` explicitly preserves message continuity).
- **Impact:** Preserves `Message` invariants, honors privacy setting live, and prevents dead image/audio references.
- **Blast radius:** Module (`use-message.ts`, `message-preferences-store.ts`).
- **Effort:** S (items 1–2) / M (item 3 with `L8-05`).
- **Regression risk:** Medium (HIGH-CONSEQUENCE state machine; requires targeted unit tests).
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Existing `use-message.test.ts` and `tile-activation.test.ts` must remain green; preserve `:speak` + post-play edits behavior when `parts` is empty (`editsAfterPlay.length > 0`).
- **Required verification before implementation:** Add unit tests in `use-message.test.ts` for (a) `play()` on empty message with no post-play edits being a no-op (not interrupting playback, not setting `hasPlayed`), (b) toggling `shouldClearAfterPlayback` mid-playback and post-playback updating `localStorage` draft immediately.
- **Success criteria:** Empty `play()` never calls `playMessage([])` or sets `hasPlayed: true`; live preference toggle immediately reflects in draft persistence.
- **Adversarial review status:** **Confirmed** (verified directly in `use-message.ts`, `use-board-shortcuts.ts`, `tile-activation.ts`).

---

### L2-06 — `BoardFileURLImportPage` permanently stuck on `<LoadingState />` on subsequent `?board=` navigations

- **Lane:** Lane 2 (Components, modules, state & competing execution flows)
- **Affected scope:** `src/app/routing/root/board-file-url-import-page.tsx`.
- **Source locations:** `src/app/routing/root/board-file-url-import-page.tsx:15-37`.
- **Evidence & explanation:** `Verified`. `hasAnswered` is `useState(false)` and never resets while `BoardFileURLImportPage` remains mounted. If a user clicks Cancel or Import on `/?board=https://a.example/x.obz` (`hasAnswered = true`) and another `/?board=https://b.example/y.obz` navigation lands before unmount (e.g., via PWA `launchQueue` `openLaunchedLink` or browser navigation), `hasAnswered` stays `true`, locking the screen on `<LoadingState />` instead of rendering the confirmation dialog for `b.example`.
- **Root cause:** Boolean UI state not keyed to the current `location.search`.
- **High-consequence:** Yes (`?board=` host-confirmation trust boundary flow).
- **Should this be fixed?** Yes — 3-line fix.
- **Action:** Simplify
- **Target state:** Store `answeredSearch: string | null` against `useLocation().search` and derive `const hasAnswered = answeredSearch === search`.
- **Alternatives & trade-offs:** None.
- **Impact:** Prevents stuck loading state on back-to-back `?board=` links while preserving double-click submission protection (`app-routes.test.tsx:314-330`).
- **Blast radius:** Local (1 file).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Verify double-tap test in `app-routes.test.tsx` still passes and add a test navigating to a second `?board=` URL while mounted.
- **Success criteria:** Second `?board=` navigation displays its confirmation dialog with the new host.
- **Adversarial review status:** **Confirmed**.

---

## P3 Summary Table (Targeted Lifecycle & Cleanup Items)

| ID        | Item                                                                                                                                                   | Source                                                                                                 | Priority | Summary                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **L2-07** | `useBoardFileDrop` misses drags/drops over open MUI portals (`Drawer`/`Dialog`/`Popover`) & stuck overlay on `Escape`/`blur`                           | `src/features/library/import/use-board-file-drop.ts:16-76`, `app-shell.tsx:34-65`                      | P3       | Attach listeners to `window`/`document` with `blur`/`dragend` reset so dragging over open Library drawer works and cancelled drags never strand the overlay.                   |
| **L2-08** | `BoardSetList` never clears `boardSetIdToFocus` after focus & caches stale `{ element, boardSet }` in `menuAnchor`                                     | `src/features/library/panel/board-set-list.tsx:41-47, 84`                                              | P3       | Clear `boardSetIdToFocus` via callback once focused; store `menuBoardSetId` and derive current `boardSet` from live `boardSets` so cross-tab deletion closes the menu cleanly. |
| **L2-09** | `SpeechSettings` voice preview continues playing after `SettingsDrawer` unmounts                                                                       | `src/app/settings/speech-settings.tsx:115-120`                                                         | P3       | Stop `"speech-preview"` playback on unmount (mirroring `useBoardPlayback`'s unmount cleanup in `use-board-playback.ts:47-54`).                                                 |
| **L2-10** | `useLaunchHandler` lacks unmount guard on `launchQueue.setConsumer`                                                                                    | `src/features/library/import/use-launch-handler.ts:41-60`                                              | P3       | Guard consumer callback with an effect-scoped `isActive` flag cleared on unmount and attach top-level error handling.                                                          |
| **L2-11** | `BoardSelector` retains stale `anchorElement` if route transitions to missing board in same set while open                                             | `src/features/board/navigation/board-selector.tsx:30-38`                                               | P3       | Clear/derive open state safely so returning to a valid board never reopens `<Popover>` on a detached button.                                                                   |
| **L2-12** | `board-set-downloads.ts` registers `pendingDownloadsByURL` after invoking `runDownload` & double-click shares promise into duplicate snackbars/reports | `src/features/library/catalog/board-set-downloads.ts:65-69, 96-110`, `use-board-set-download.ts:26-44` | P3       | Register pending entry before starting runner; ignore duplicate clicks while a download is already in progress and isolate listener exceptions.                                |
| **L2-13** | `useScreenWakeLock` unguarded `void lock.release()` / `void heldLock?.release()`                                                                       | `src/shared/hooks/use-screen-wake-lock.ts:39, 60`                                                      | P3       | Attach `.catch(() => undefined)` to prevent unhandled rejections if OS already released the sentinel.                                                                          |

_(Note: `board-sets-store.ts` refresh race is tracked in `L1-01`; `speak.ts` abort order in `L7-03` / `L5-02`; `board-set-export.ts` sync `revokeObjectURL` in `L7-04`.)_

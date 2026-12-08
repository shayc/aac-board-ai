# Lane 3: Dead Code, Stale Patterns & Implementation Quality

## Scope & Methodology

- **Areas inspected:** All 175 production TS/TSX files (`src/` excluding generated `src/paraglide/`), 1 ambient `.d.ts`, all test/helper files, `public/`, `messages/` (35 catalogs), `docs/`, `index.html`, and root/tool configs.
- **Methods:** Programmatic export reachability analysis across all TS/TSX + config files, full Paraglide message key/icon/asset/CSS custom-property usage scans, git blame on suspect overrides, and cross-browser verification of every platform workaround.

## Verdict: Near-Clean Bill of Health

Codebase hygiene is **exceptionally high**:

- **0** orphan files (175/175 prod files + `launch-queue.d.ts` reachable)
- **0** unused Paraglide keys (134/134 used in production via `useTranslate()`, 100% parity across 35 locales)
- **0** unused SVG icons (27/27 rendered in production)
- **0** unused public assets (10/10 referenced) or unused CSS custom properties
- **0** lint disable directives, TypeScript suppressions, `TODO`/`FIXME`/`HACK` comments, legacy React/MUI patterns, or redundant defensive guards (every runtime guard protects a verified trust boundary or browser quirk).

All 10 platform workarounds inspected (`navigator.platform` fallback, `crypto.getRandomValues` LAN HTTP fallback, IndexedDB `ArrayBuffer` for WebKit ephemeral mode, `.obz` `application/octet-stream` for Safari, single-letter English lowercase for Safari TTS `"Capital I"`, split `scrollSnapAlign`, touch `:active` instant feedback, fire-and-forget `storage.persist()` for Firefox, Wake Lock `visibilitychange` re-acquisition, WebKit `Alt+Tab` test helper) are **Verified still required** and must be **Retained**.

---

## Dead-Code Reachability Classification

| Candidate                                                                                                                                                                                                   | Location                                                                                            | Classification                                                        | Evidence                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sx={{ border: "none" }}` on library row `IconButton`s                                                                                                                                                      | `src/features/library/panel/board-set-list-item.tsx:54`, `downloadable-board-set-list-item.tsx:100` | **Confirmed dead**                                                    | `Verified`: Added in `d4fa8661` to override a former `MuiIconButton` border that no longer exists in `theme.ts:282-298`. MUI `ButtonBase` already sets `border: 0`.                                        |
| `MuiAutocomplete.defaultProps.slotProps.popper.modifiers`                                                                                                                                                   | `src/shared/theme/theme.ts:387-393`                                                                 | **Confirmed dead**                                                    | `Verified`: `board-selector.tsx:139` is the sole `<Autocomplete>` in `src/` and since `132b4bd5` replaces `popper` with `InlineList` (`<div>`, line 210), never rendering `Popper` or reading `modifiers`. |
| `export` keyword on `getCommunicationLanguage`                                                                                                                                                              | `src/shared/language/language-store.ts:35`                                                          | **Confirmed dead (export only; function Still reachable internally)** | `Verified`: Called only internally at `language-store.ts:60`; 0 external prod or test references.                                                                                                          |
| `BoardSetRecord.boardCount`                                                                                                                                                                                 | `src/features/library/storage/boards-db.ts:12`, `board-set-storage.ts:184`                          | **Potentially dead**                                                  | `Verified`: Written on import and asserted in storage tests, never read in production UI (`BoardSetInfoDialog` omits it). Retain or decide deliberately before touching IDB schema.                        |
| Unused-in-prod shared primitive options (`SnackbarOptions.durationMs`, plain-string `SnackbarMessage`, `"warning"` severity; optional wildcard `owner` on `useIsPlaying`/`useActiveCue`; `BoardAction.raw`) | `snackbar-context.ts:4-10`, `use-playback.ts:17,23,36`, `board-types.ts:38`                         | **Potentially dead (test-only / spec-preserving)**                    | `Verified`: Exercised by unit tests; keeping them is reasonable for clean generic shared primitives and OBF diagnostic fidelity.                                                                           |
| 30 test-only exports in production modules (29 also used internally in prod + `reloadPersistedStores` documented test hook) & 5 exported types referenced in exported signatures                            | Various (`persisted-store.ts`, `boards-db.ts`, `message.ts`, `language-store.ts`, etc.)             | **Still reachable**                                                   | `Verified`: Intentional unit-test seams and public TS signature types.                                                                                                                                     |

---

## Detailed Findings

### L3-01 — Empty-string fallback bug in `currentPlatform()` (`??` vs `||`)

- **Lane:** Lane 3 (Dead code, stale patterns & implementation quality) — _Cross-references: L5-06, L6-01_
- **Affected scope:** `src/features/board/shortcuts/use-board-shortcut-labels.ts`.
- **Source locations:** `src/features/board/shortcuts/use-board-shortcut-labels.ts:44-48`.
- **Evidence & explanation:** `Verified` / `Static analysis`. `return userAgentData?.platform ?? platform;` only falls back when `userAgentData.platform` is `null` or `undefined`. Per the User-Agent Client Hints specification, browsers return the empty string `""` when platform is unknown or reduced. In that case `"" ?? platform` returns `""` instead of falling back to `navigator.platform`, causing macOS/iPadOS browsers with empty `userAgentData.platform` to display `Ctrl+Enter` instead of `⌘↩`.
- **Root cause:** Nullish coalescing (`??`) used where empty string also represents "missing".
- **High-consequence:** No.
- **Should this be fixed?** Yes — 1-character fix (`||`).
- **Action:** Improve
- **Target state:** `return userAgentData?.platform || platform;`
- **Alternatives & trade-offs:** None.
- **Impact:** Accurate shortcut labels when UA-CH returns `""`.
- **Blast radius:** Local (1 line).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P3 (included in quick wins alongside `L5-06` test coverage for `useBoardShortcutLabels`).
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add unit tests in `use-board-shortcut-labels.test.ts` covering `{ platform: "" }` falling back to `navigator.platform`.
- **Success criteria:** Apple and non-Apple platform branches both tested and verified.
- **Adversarial review status:** **Confirmed**.

---

### L3-02 — Raw invisible Unicode bidi control characters in `bidi-isolate.ts`

- **Lane:** Lane 3 (Dead code, stale patterns & implementation quality) — _Cross-references: L12-06_
- **Affected scope:** `src/shared/language/bidi-isolate.ts`.
- **Source locations:** `src/shared/language/bidi-isolate.ts:1-3`.
- **Evidence & explanation:** `Verified`. Lines 1–3 embed raw literal U+2066 (`"⁦"`), U+2068 (`"⁨"`), and U+2069 (`"⁩"`). Literal invisible directional controls look like `""` in editors/diffs, are easily corrupted during editing, and trigger GitHub/IDE Trojan-Source (CVE-2021-42574) bidirectional-character warnings.
- **Root cause:** Literal characters pasted instead of escape sequences.
- **High-consequence:** No.
- **Should this be fixed?** Yes — trivial hygiene improvement.
- **Action:** Simplify
- **Target state:** `"\u2066"`, `"\u2068"`, `"\u2069"`.
- **Alternatives & trade-offs:** None; runtime values are byte-identical.
- **Impact:** Self-documenting, auditable codepoints; eliminates GitHub/IDE invisible-bidi warnings.
- **Blast radius:** Local (3 lines).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P3
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Run `npm test -- shortcut-tooltip` and `npm test -- app-routes`.
- **Success criteria:** Zero raw invisible bidi characters in `src/`.
- **Adversarial review status:** **Confirmed**.

---

## Compact P3 & Skip Summary Table

| ID        | Item                                                                                                                                                       | Source                                                                                                               | Action     | Priority | Notes                                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------- | -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **L3-03** | Remove confirmed-dead `sx={{ border: "none" }}` (2 files), dead `MuiAutocomplete` popper `modifiers`, and unused `export` on `getCommunicationLanguage`    | `board-set-list-item.tsx:54`, `downloadable-board-set-list-item.tsx:100`, `theme.ts:387-393`, `language-store.ts:35` | Remove     | P3       | Pure dead leftovers from earlier refactors (`d4fa8661`, `132b4bd5`).                                                           |
| **L3-04** | Add brief "why" comments on non-obvious invariants (`random-id.ts` non-secure LAN HTTP fallback; `use-translate-board-sets.ts:29` nested `useEffectEvent`) | `src/shared/utils/random-id.ts:1-11`, `src/features/library/translation/use-translate-board-sets.ts:29-38`           | Improve    | P3       | Prevents future maintainers from removing the secure-context fallback or collapsing the async callback wrapper.                |
| **L3-05** | Add `@media (prefers-reduced-motion: reduce)` guards to `PendingDots` fade-in (`animationDuration: "0ms"`) and tile image `filter` transition              | `src/features/board/suggestions/suggestion-bar.tsx:111`, `src/features/board/tile/tile-appearance.ts:81`             | Improve    | P3       | Also cross-referenced in `L11-09`. Preserves 700ms `backwards` delay without fading.                                           |
| **L3-06** | Redundant `<Stack spacing={3}>` wrappers inside `TileSettings` & `SpeechSettings` (already wrapped by `<SettingsSection>`)                                 | `tile-settings.tsx:38`, `speech-settings.tsx:43`                                                                     | **Skip**   | **Skip** | Harmless; keep standalone renderability of settings subpanels intact.                                                          |
| **L3-07** | Write-only `BoardSetRecord.boardCount` and unused-in-prod options on `SnackbarProvider` / `usePlayback` / `BoardAction.raw`                                | `boards-db.ts:12`, `snackbar-context.ts:4-10`, `use-playback.ts:17`                                                  | **Retain** | **Skip** | Changing `boards-db.ts` schema has migration cost (`L7-01`); shared primitive options keep clean APIs and diagnostic fidelity. |

_(Note: Undeclared phantom dependencies `@emotion/cache` & `stylis` are tracked in `L4-03`; `useRewriterSource` missing `tone` dep in `L2-03`.)_

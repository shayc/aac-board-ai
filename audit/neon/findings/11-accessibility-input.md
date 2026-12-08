# Lane 11: Technical Accessibility, Switch Scanning & Cross-Platform Input (Project-Specific Lane)

## Scope & Methodology

- **Justification for dedicated lane:** Accessibility is the #1 stated engineering priority (`docs/architecture.md:8`, `AGENTS.md:8`), and this repository contains substantial bespoke accessibility engineering (1-/2-switch DOM scanner, ARIA roving-tabindex grid, non-Latin keyboard shortcuts, `focusableDisabledProps`, eye-gaze-safe tooltips, CSS relative-color/`contrast-color()` styling, touch/pen interactions).
- **Areas inspected:** All files in `src/features/board/{scanning,grid,shortcuts,tile,message,navigation,playback,suggestions}/`, `src/features/board/{communication-board,aac-symbol,board-control-button,key-guards}.*`, `src/shared/{ui,theme,snackbar}/`, `src/app/{shell,settings,onboarding}/`, and `src/features/library/panel/`.
- **Scope discipline:** Strictly **technical accessibility engineering** (WCAG mechanics, keyboard/switch/stylus/screen-reader/forced-colors correctness). Out-of-scope product features (auditory scanning TTS engine, configurable switch-key remapping UI, new toolbar Clear button) are explicitly excluded and logged in `./audit/refuted.md`.

## Verdict & Exceptional Accessibility Engineering to Retain

Accessibility craftsmanship here is **far above industry average**: real Chromium + WebKit `axe-core` gate with WCAG 2.5.8 `target-size` enabled and strict `incomplete` review enforcement (`src/shared/testing/axe.ts`), programmatic `OffscreenCanvas` WCAG 4.5:1 / 3:1 contrast tests (`contrast.ts`), head-pointer/eye-gaze-safe `ShortcutTooltip`, focus-preserving `focusableDisabledProps`, iOS touch-flash suppression (`button-feedback.ts`), `isHeldEnter` repeat guard, non-Latin `isUndoKey`, coarse-pointer touch rows (`menuRowStyle`), and clean DOM-decoupled `scan-sequence.ts`.

Nevertheless, deep technical auditing uncovered **real, high-consequence accessibility bugs** affecting switch/keyboard users, macOS VoiceOver users, Windows High Contrast users, stylus/mouth-stick users, and screen-reader users.

---

## Detailed Findings

### L11-01 — Capture-phase `useSwitchKeys` locks keyboard users out of `AppHeader` & error `Snackbar` (and traps switch users inside `CommunicationBoard`)

- **Lane:** Lane 11 (Technical accessibility, switch scanning & cross-platform input)
- **Affected scope:** `src/features/board/scanning/use-switch-keys.ts`, `src/features/board/communication-board.tsx`, `src/app/shell/app-shell.tsx`.
- **Source locations:** `src/features/board/scanning/use-switch-keys.ts:12-62`; `src/features/board/communication-board.tsx:124-201`; `src/features/board/scanning/switch-scanner.test.tsx:397-408`.
- **Evidence & explanation:** `Verified` (HIGH-CONSEQUENCE WCAG 2.1.2 keyboard trap). To ensure a switch press still scans after closing a drawer leaves focus on `Open settings` (`use-switch-keys.ts:47`, explicitly tested in `switch-scanner.test.tsx:397-408`), `useSwitchKeys` registers capture-phase `keydown`/`keyup` listeners on `document` that unconditionally call `preventDefault()` + `stopPropagation()` on `Space` and `Enter` whenever `!isCovered(scope) && !isFormFieldTarget(event)`.
  - **Consequence 1 (Keyboard lockout):** Once switch scanning is enabled, a keyboard user can `Tab` to **Open library**, **Board selector**, **Open settings**, or an error **Snackbar Close** button, see focus land on it, and press `Enter`/`Space` — and the switch scanner steals the key! **There is no keyboard way left to open Settings and turn switch scanning off.**
  - **Consequence 2 (Switch scope trap):** Because `<ScanningScope>` wraps only `CommunicationBoard` (not `AppHeader` or `Snackbar`), a switch-only user cannot scan to **Library**, **Board selector**, **Settings**, or dismiss a persistent error snackbar.
- **Root cause:** Global capture-phase key interception paired with a board-only `ScanningScope`.
- **High-consequence:** Yes (WCAG 2.1.2 No Keyboard Trap — prevents turning off scanning or accessing Library/Settings/Board Selector).
- **Should this be fixed?** Yes — carefully, preserving the intentional post-drawer-close behavior tested in `switch-scanner.test.tsx:397-408`!
- **Action:** Improve
- **Target state:** Two viable clean designs (select with maintainer/domain owner — see `./audit/safety-net.md`):
  - _Option A (Comprehensive — recommended for switch accessibility):_ Lift `ScanningScope` (or add an app-header scan group) so `AppHeader` controls (Library, Board Selector, Settings) and visible error `Snackbar` Close are scannable as a group when scanning is on — OR keep header controls outside the hot board cycle by adding an explicit header/escape reachability path while ensuring `Enter`/`Space` works when a user explicitly tabs to a non-board control (distinguishing active keyboard `Tab` focus from residual post-drawer focus, or moving focus into the board on drawer close!).
  - _Option B (Smallest fix for keyboard lockout):_ When `LibraryDrawer`/`SettingsDrawer` closes, restore focus safely without requiring capture-phase hijacking of _all_ outside buttons, or only claim `Space`/`Enter` when scanning is active (`position !== null`) or focus is inside `scope` (requiring a behavioral decision against `switch-scanner.test.tsx:397-408`).
- **Alternatives & trade-offs:** Option A makes Library/Settings/Board Selector genuinely usable by switch users too, at the cost of one extra scan group (or putting it last in scan order so core communication stays first); Option B is smaller but still leaves switch-only users unable to reach Settings/Library.
- **Impact:** Eliminates a complete WCAG 2.1.2 keyboard lockout once switch scanning is toggled on.
- **Blast radius:** Module (`scanning/`, `communication-board.tsx`, `app-shell.tsx`, `switch-scanner.test.tsx`).
- **Effort:** M
- **Regression risk:** High (HIGH-CONSEQUENCE switch scanning + existing test contract `switch-scanner.test.tsx:397-408`).
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Explicit behavioral decision from maintainer on Option A vs Option B (documented in `./audit/safety-net.md`).
- **Required verification before implementation:** Verify with keyboard-only tests that a user can enable switch scanning in Settings, close Settings, still scan tiles without re-opening Settings inadvertently, AND still open Settings via keyboard/switch to disable scanning.
- **Success criteria:** Zero keyboard trap; keyboard and switch users can both scan the board AND reach Settings/Library/Snackbar Close.
- **Adversarial review status:** **Confirmed** (`use-switch-keys.ts` and `switch-scanner.test.tsx:397-408` directly verified).

---

### L11-02 — `resolveBoardShortcut` lacks `altKey`/`shiftKey` guards on `play`/`clear`/`stop`/`backspace`, colliding with macOS VoiceOver (`VO = Ctrl+Opt`)

- **Lane:** Lane 11 (Technical accessibility, switch scanning & cross-platform input)
- **Affected scope:** `src/features/board/shortcuts/resolve-board-shortcut.ts`.
- **Source locations:** `src/features/board/shortcuts/resolve-board-shortcut.ts:25-70`.
- **Evidence & explanation:** `Verified`. `isUndoKey()` (line 58) carefully guards `if (event.shiftKey || event.altKey) return false;`, yet **none** of the other branches in `resolveBoardShortcut` check `altKey` or `shiftKey`:
  - `if (event.metaKey || event.ctrlKey)` matches `Enter` (`"play"`) and `Backspace` (`"clear"`) even when `altKey` or `shiftKey` is held! On macOS, **VoiceOver's `VO` key is `Control+Option` (`ctrlKey && altKey`)** — so **`VO+Delete` silently clears the user's entire composed message**, and `VO+Return` triggers message playback!
  - Bare `Backspace` matches `Alt+Backspace` / `Shift+Backspace`; bare `Escape` matches `Shift+Escape` (Chrome Task Manager) and `Alt+Escape` (Windows window switching) while playback is active.
- **Root cause:** `altKey`/`shiftKey` guard was placed inside `isUndoKey` instead of at the top of `resolveBoardShortcut`.
- **High-consequence:** Yes (destroys composed AAC messages under macOS VoiceOver `VO` commands).
- **Should this be fixed?** Yes — 3-line fix!
- **Action:** Improve
- **Target state:** Guard `if (event.altKey || event.shiftKey || (event.ctrlKey && event.metaKey)) return null;` at the entry of `resolveBoardShortcut` (and remove the now-redundant check in `isUndoKey`).
- **Alternatives & trade-offs:** None — none of the documented board shortcuts (`Backspace`, `Escape`, `Cmd/Ctrl+Backspace`, `Cmd/Ctrl+Enter`, `Cmd/Ctrl+Z`) use `Alt` or `Shift`.
- **Impact:** Eliminates macOS VoiceOver `VO` modifier collisions and OS shortcut hijacking.
- **Blast radius:** Local (`resolve-board-shortcut.ts`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add unit tests in `resolve-board-shortcut.test.ts` verifying `Ctrl+Alt+Backspace` (`VO+Delete`), `Ctrl+Alt+Enter`, `Shift+Backspace`, `Alt+Backspace`, `Shift+Escape`, and `Ctrl+Meta+Enter` all return `null`.
- **Success criteria:** VoiceOver `VO` combos and `Alt`/`Shift` combos never fire board actions; all existing shortcut tests pass.
- **Adversarial review status:** **Confirmed** (`resolve-board-shortcut.ts:25-70` directly inspected).

---

### L11-03 — Windows High Contrast Mode (`forced-colors: active`) unhandled despite MUI v9.6.0 `enhanceHighContrast`

- **Lane:** Lane 11 (Technical accessibility, switch scanning & cross-platform input)
- **Affected scope:** `src/shared/theme/theme.ts`, `src/features/board/tile/{tile-settings.tsx,tile-appearance.ts}`, `src/shared/ui/focusable-disabled.ts`, `src/features/library/panel/board-set-list-item.tsx`, `src/features/board/message/message-bar.tsx`.
- **Source locations:** `src/shared/theme/theme.ts:473-481`; `src/features/board/tile/tile-settings.tsx:113-145`; `src/features/board/tile/tile-appearance.ts:89-107`; `src/shared/ui/focusable-disabled.ts:7-21`; `node_modules/@mui/material/styles/enhanceHighContrast.mjs`.
- **Evidence & explanation:** `Verified`. Zero `@media (forced-colors: active)` rules exist in `src/`, and `ltrTheme`/`rtlTheme` do not apply MUI v9.6.0's built-in `enhanceHighContrast`:
  1. `aria-disabled="true"` board controls (`HomeButton`, `BackspaceButton`, `PlayButton`, `DownloadButton`) do not receive native `disabled` `GrayText` styling in Forced Colors, so disabled and enabled buttons look identical.
  2. `LabelPlacementPreview` (`tile-settings.tsx:129-133`) distinguishes selected vs unselected options _only_ by `borderColor`/`color`/`bgcolor` (no checkmark/outline difference; all 3 look identical in `forced-colors: active` and weak on WCAG 1.4.1 Use of Color).
  3. `folderTileSx` (`tile-appearance.ts:103-104`) draws the corner fold with `borderBottom: "32px solid transparent"`, which Forced Colors overrides to a solid system color — turning the triangle into an opaque 32×32 square covering the top-end corner.
  4. Active `BoardSetListItem` (`selected`) and highlighted `BoardSelector` options rely solely on stripped `backgroundColor`.
  5. Dark-line Mulberry/OBF symbols on transparent PNG/SVG backgrounds can disappear on dark High Contrast themes (`Canvas` overrides `MessageBar`'s light `bgcolor`).
- **Root cause:** Theme and custom CSS shapes did not account for CSS Forced Colors (`forced-colors: active`).
- **High-consequence:** Yes (low-vision Windows High Contrast users depend on system contrast themes).
- **Should this be fixed?** Yes.
- **Action:** Introduce
- **Target state:** Apply MUI's `enhanceHighContrast` to `ltrTheme`/`rtlTheme` (`theme.ts:473-481`); add `@media (forced-colors: active)` styling for `[aria-disabled="true"]` (`color: GrayText; border-color: GrayText`) and `LabelPlacementPreview` (plus a non-color selection indicator such as a check badge or outline); replace `folderTileSx`'s transparent-border triangle with `clip-path: polygon(...)` (with `background-color` + `forced-colors` `Highlight` / `CanvasText`); add a light symbol backplate or `forced-color-adjust` strategy for dark forced-colors themes.
- **Alternatives & trade-offs:** `enhanceHighContrast` handles MUI's built-in components (Switches, Sliders, Radios, Selected items) in ~2 lines, leaving only the 4 custom CSS surfaces above.
- **Impact:** Makes the entire app legible and operable in Windows High Contrast themes (Aquatic, Desert, Dusk, Night Sky).
- **Blast radius:** Module (`theme.ts` + 4 UI styling files).
- **Effort:** M
- **Regression risk:** Low (scoped to `@media (forced-colors: active)` except `clip-path` fold triangle and `LabelPlacementPreview` check indicator — verify existing `tile.test.tsx` folder contrast tests!).
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Check compatibility of `clip-path` fold triangle with `tile.test.tsx`'s folder-corner pixel contrast test!
- **Required verification before implementation:** Run full `npm test` (including `tile.test.tsx` contrast checks and `axe` tests), plus test under Playwright `colorScheme: "dark"` + `forcedColors: "active"` (`page.emulateMedia({ forcedColors: "active" })`)!
- **Success criteria:** Disabled buttons, selected radio previews, folder corners, active list items, and dark-line symbols remain clearly distinguishable under `forcedColors: "active"`.
- **Adversarial review status:** **Confirmed** (`enhanceHighContrast.mjs`, `tile-settings.tsx`, `tile-appearance.ts` directly verified).

---

### L11-04 — `BackspaceButton` long-press rejects stylus/pen input (`pointerType === "pen"`)

- **Lane:** Lane 11 (Technical accessibility, switch scanning & cross-platform input)
- **Affected scope:** `src/features/board/message/backspace-button.tsx`.
- **Source locations:** `src/features/board/message/backspace-button.tsx:48-55`; verified in `node_modules/react-aria/dist/private/interactions/useLongPress.mjs:31`.
- **Evidence & explanation:** `Verified`. `react-aria`'s `useLongPress` defaults to `isAcceptedPointerType = (e) => e.pointerType === 'mouse' || e.pointerType === 'touch'`, **explicitly rejecting `pointerType === 'pen'`**. AAC users operating iPads/Surface tablets with an Apple Pencil, Surface Pen, mouth-stick stylus, or head-pointer stylus cannot hold Backspace to clear a message!
- **Root cause:** `react-aria` upstream default `useLongPress` pointer filter excludes `"pen"` (and only accepts a single `pointerType` override, not an array).
- **High-consequence:** Yes (breaks hold-to-clear for stylus/mouth-stick AAC users).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Either compose a second `useLongPress({ ..., pointerType: "pen" })` alongside the default `useLongPress(...)` via `mergeProps` (verify `useDescription` doesn't duplicate description IDs — only pass `accessibilityDescription` to one of them!), OR handle `pen` cleanly via a tiny wrapper while retaining `react-aria` for all its iOS/VoiceOver/touch protections (`L4`).
- **Alternatives & trade-offs:** Do **not** replace `react-aria` with a hand-rolled long-press hook (see `L4` retention rationale — `react-aria` solves critical iOS Safari/VoiceOver/tremor bugs). Composing `pointerType: "pen"` (after verifying `usePress` handles `pen` — `usePress` accepts mouse, touch, and pen!) is minimal and safe.
- **Impact:** Restores hold-to-clear for stylus and mouth-stick AAC users.
- **Blast radius:** Local (`backspace-button.tsx`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Verify `usePress` + dual `useLongPress` interaction (no duplicate `onLongPress` firing for mouse/touch) in `backspace-button.test.tsx`.
- **Required verification before implementation:** Add a test in `backspace-button.test.tsx` dispatching `PointerEvent("pointerdown", { pointerType: "pen" })`, advancing 600ms, and verifying `onLongPress` fires once (and `onPress` does not fire on release).
- **Success criteria:** Mouse, touch, AND pen long-press all trigger clear cleanly with single `aria-describedby`.
- **Adversarial review status:** **Confirmed** (`useLongPress.mjs:31` directly inspected; out-of-scope product proposals from original Lane 11 H4 like auditory scanning/key-remapping UI moved to `./audit/refuted.md`).

---

### L11-05 — Image-only tiles with `vocalization` render as silent empty `listitem`s in `MessageBar` and break playback highlighting

- **Lane:** Lane 11 (Technical accessibility, switch scanning & cross-platform input)
- **Affected scope:** `src/features/board/message/message-bar.tsx`, `src/features/board/aac-symbol.tsx`.
- **Source locations:** `src/features/board/message/message-bar.tsx:82-92, 184-228`; `src/features/board/aac-symbol.tsx:25-88`; contrast `src/features/board/tile/tile.tsx:63-65`.
- **Evidence & explanation:** `Verified`. When an OBF tile has `label: ""`, `vocalization: "I need help"`, and `imageSrc` (explicitly supported and tested in `communication-board.test.tsx:1096-1136`), `Tile` gives it `aria-label={button.vocalization}`, whereas `MessageBar` passes only `part.label` (`""`) to `MessagePartItem` and ignores `part.vocalization`. Because `AACSymbol` renders `<img alt="">` and omits `<Typography>` when `label` is empty:
  1. The `role="listitem"` has **zero accessible name/text** (silent to screen readers).
  2. `MessagePartItem` attaches `anchorName` solely to `.MuiTypography-root` (`message-bar.tsx:200-205`), which does not exist — so **word playback highlighting silently disappears** for image-only tiles!
- **Root cause:** `MessagePartItem` omitted `vocalization` fallback and anchored highlights exclusively to `.MuiTypography-root`.
- **High-consequence:** Yes (screen-reader silence & lost playback visual tracking on image-only tiles).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Pass `vocalization` (`part.kind === "tile" ? part.vocalization : undefined`) to `MessagePartItem`; expose visually hidden text or `aria-label` when `label` is blank and `vocalization` is present; anchor the highlight pill to the symbol/item container when no visible text label is rendered.
- **Alternatives & trade-offs:** None.
- **Impact:** Restores screen-reader names and visual playback highlighting for image-only vocalization tiles.
- **Blast radius:** Local (`message-bar.tsx`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add tests in `message-bar.test.tsx` for an image-only tile (`label: "", vocalization: "Help", imageSrc: ...`) verifying accessible text and visible playback highlight.
- **Success criteria:** Image-only vocalization parts are named for AT and visibly highlighted during playback.
- **Adversarial review status:** **Confirmed** (`message-bar.tsx:82-92, 200-205` directly inspected).

---

### L11-06 — `SwitchScanner` `MutationObserver` misses `aria-disabled` / `isCovered` / reused `<GridRow>` changes

- **Lane:** Lane 11 (Technical accessibility, switch scanning & cross-platform input) — _Cross-references: L2_
- **Affected scope:** `src/features/board/scanning/switch-scanner.tsx`, `src/features/board/scanning/scan-targets.ts`, `src/features/board/grid/grid.tsx`.
- **Source locations:** `src/features/board/scanning/switch-scanner.tsx:60-64, 110-115`; `src/features/board/scanning/scan-targets.ts:59-62`; `src/features/board/grid/grid.tsx:58`.
- **Evidence & explanation:** `Verified`.
  1. `MutationObserver` only observes `{ childList: true, subtree: true }` and only checks `!target.isConnected`. Because board controls use `aria-disabled="true"` (node stays connected) and `<GridRow key={rowIndex}>` reuses row DOM nodes across board navigations, an asynchronously disabled highlighted button or a newly empty Row 0 after navigating boards leaves `position` stale with an invisible/empty outline until the next switch press.
  2. In `step` scan (no timer), opening the undimmed `SettingsDrawer` leaves the previous scan outline frozen on the visible board behind the drawer (`isCovered` is only checked on switch press or auto-scan interval).
  3. On a wide scrolling board, `scrollScanTargetIntoView(target)` (`scan-targets.ts:59-62`) runs `target.querySelector(ITEM_SELECTOR)` on the exit step (`level === "exit"`, `target = row`), snapping scroll abruptly back to column 1!
- **Root cause:** Observer limited to DOM disconnects rather than scan-target validity and cover state; exit-step scroll target assumed group start.
- **High-consequence:** Yes (core switch scanning visual & state accuracy).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Observe `attributes: true, attributeFilter: ["disabled", "aria-disabled", "hidden", "aria-hidden", "inert"]` on `scope` (and watch modal cover state on `scope` ancestors/body or clear `position` via an ancestor observer when `isCovered(scope)` flips true), re-validate that the active `target` is still present in `listScanGroups(scope)` when mutations occur, and skip `querySelector(ITEM_SELECTOR)` scrolling when `position.level === "exit"`.
- **Alternatives & trade-offs:** Keep attribute filter tight (`attributeFilter` list above) so style/text animations don't trigger re-scans.
- **Impact:** Keeps switch scan highlights synchronized with enabled controls, board switches, and open drawers across both auto and step scanning.
- **Blast radius:** Local (`switch-scanner.tsx`, `scan-targets.ts`).
- **Effort:** S
- **Regression risk:** Medium (HIGH-CONSEQUENCE switch scanner; verify all 32 tests in `switch-scanner.test.tsx`).
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add tests in `switch-scanner.test.tsx` for (a) async `aria-disabled="true"` on highlighted button, (b) step-scan highlight clearing immediately when Settings drawer opens, and (c) wide-row exit step not snapping scroll back to column 1.
- **Success criteria:** Scan highlight never lingers on disabled/empty targets or behind open drawers in step-scan mode.
- **Adversarial review status:** **Confirmed**.

---

### L11-07 — Focus loss on `BoardSetMenu → Dialog` close, hover-only `pointer-events: none` More Options button on hybrid devices, `Grid` cross-board focus/scroll carry-over, and small secondary touch targets

- **Lane:** Lane 11 (Technical accessibility, switch scanning & cross-platform input)
- **Affected scope:** `src/features/library/panel/{board-set-list.tsx,board-set-list-item.tsx,board-set-library.tsx}`, `src/features/board/grid/{use-grid-focus.ts,grid.tsx}`, `src/shared/theme/theme.ts`, `src/shared/snackbar/snackbar-provider.tsx`.
- **Source locations:**
  - Menu→Dialog focus loss: `board-set-list.tsx:56-62`, `board-set-library.tsx:36-67, 110-128`.
  - Hybrid-device hover hiding: `board-set-list-item.tsx:79-98` (`opacity: 0; pointer-events: none` under `@media (hover: hover)` at `md+`).
  - Grid cross-board focus/scroll carry-over & `body` focus steal: `communication-board.tsx:175-182`, `use-grid-focus.ts:34-36, 52-78`.
  - Secondary touch target sizes: `snackbar-provider.tsx:98-106` (~30×30px `Alert` Close button), `theme.ts:417-429` (`MuiSlider` overrides `@media (pointer: coarse)` 44px padding down to 28px!).
- **Evidence & explanation:** `Verified` (all four inspected directly in source and MUI internals).
  1. Opening Info/Delete dialog from `BoardSetMenu` closes the menu synchronously, so MUI `FocusTrap` captures the detached `<MenuItem>` as `nodeToRestore`, dropping focus to `document.body`/drawer root on dialog close.
  2. On hybrid touch+mouse AAC tablets/Chromebooks (Surface Pro, iPad+trackpad, touch Chromebooks ≥900px), `@media (hover: hover)` is true, hiding the More Options button with `pointer-events: none` so touch users cannot tap it (tapping opens the board set instead).
  3. Because `<Grid>` stays mounted across board changes without resetting on `board.id`, opening a child board keeps the previous board's `(row, col)` `rememberedPosition` and `scrollTop`/`scrollLeft`, and `restoreLostFocus` steals focus whenever `document.activeElement === document.body`.
  4. `MuiSlider` in `theme.ts:425` explicitly shrinks coarse-pointer touch height back down to 28px, and persistent error `Snackbar` Close button is ~30×30px (`size="small"`).
- **Root cause:** Individual UI/focus edge cases in secondary panels and cross-board grid persistence.
- **High-consequence:** No (WCAG AA passes today; these degrade real-world motor-impaired, touch-hybrid, and keyboard/screen-reader usability).
- **Should this be fixed?** Yes — four clean, independent P2 fixes.
- **Action:** Improve
- **Target state:**
  1. Restore focus to the row's `More options` button (or next list item / Import button after delete) in `BoardSetInfoDialog`/`BoardSetDeleteDialog` `slotProps.transition.onExited`.
  2. Keep `More options` visible at low-emphasis opacity with `pointer-events: auto` (or restrict hiding strictly to `@media (hover: hover) and (pointer: fine)` without `pointer-events: none`).
  3. Reset `rememberedPosition` and viewport scroll when `board.id` changes, and track whether focus was inside `rootRef` before restoring lost focus.
  4. Remove the `@media (pointer: coarse)` padding shrink on `MuiSlider` (`theme.ts:425`) and enlarge persistent error `Snackbar` Close button to ≥44×44px.
- **Alternatives & trade-offs:** Keeping `More options` subtly visible on desktop adds negligible visual noise while eliminating hybrid-touch and Voice Control breakage.
- **Impact:** Smooth keyboard focus recovery, reliable hybrid-device touch access, predictable board-switch focus, and larger motor-accessible secondary targets.
- **Blast radius:** Local (independent component-level fixes).
- **Effort:** M (combined across 4 items; S each).
- **Regression risk:** Low (check `use-grid-focus.test.tsx`, `board-set-library.test.tsx`, `e2e/pwa-offline.spec.ts:90`).
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add targeted focus-return tests in `board-set-library.test.tsx` and board-change focus/scroll tests in `communication-board.test.tsx`; verify `e2e/pwa-offline.spec.ts:90` still passes.
- **Success criteria:** Closing Info/Delete returns focus to trigger; touch works on hybrid devices; child boards open at top-start; coarse sliders & error close buttons ≥44px.
- **Adversarial review status:** **Confirmed**.

---

## Compact P3 & Skip Summary Table

| ID         | Item                                                                                                                                                                                                                                                                                                                                                                                                                 | Source                                                                                                                                                                             | Action       | Priority | Adversarial Verdict & Notes                                                                                                                                                                                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **L11-08** | Guard `MessageBar` white highlight text (`primary.contrastText`) with `@supports (anchor-name: --a)` so pre-2026 browsers without Anchor Positioning don't show white-on-white invisible text                                                                                                                                                                                                                        | `src/features/board/message/message-bar.tsx:153-173, 200-205`                                                                                                                      | Improve      | P3       | **Downgraded** from High/P2 during adversarial review: CSS Anchor Positioning IS Baseline Newly available (Jan 2026, matching `README.md:48`), so this is defensive hardening for older school iPads (3-line `@supports` fix).                                                 |
| **L11-09** | `AppDrawer` `<Toolbar component="header">` exposes `banner` landmark inside `dialog`; drawer `width` lacks `maxWidth: "100%"`; `BoardSelector` popover lacks `aria-modal="true"`; `SuggestionStatusNotice` lacks `role="status"`; `Tile` with blank label + single `spell` action has empty accessible name; `OnboardingDialog` close drops focus to `body`; `PendingDots` & tile `img` filter reduced-motion guards | `app-drawer.tsx:47, 105`, `board-selector.tsx:89`, `suggestion-status-notice.tsx:35`, `tile.tsx:63`, `onboarding-dialog.tsx:79`, `suggestion-bar.tsx:111`, `tile-appearance.ts:81` | Improve      | P3       | Clean low-risk WCAG polish items.                                                                                                                                                                                                                                              |
| **L11-10** | Add JS fallback for CSS `contrast-color()` in `tile-appearance.ts`                                                                                                                                                                                                                                                                                                                                                   | `src/features/board/tile/tile-appearance.ts:57`, `docs/architecture.md:324-327`                                                                                                    | **Retain**   | **Skip** | **Refuted / Skip** during adversarial review (see `./audit/refuted.md`): `contrast-color()` is Baseline Newly available (Apr 2026) and intentionally documented as no-fallback; duplicating relative-color + brightness + saturation math in JS creates high complexity/drift. |
| **L11-11** | Auditory scanning TTS engine, custom switch-key remapping UI, dedicated toolbar Clear button                                                                                                                                                                                                                                                                                                                         | `src/features/board/scanning/`                                                                                                                                                     | Out of scope | **Skip** | **Excluded** during adversarial review as product feature requests outside engineering health audit scope (logged in `./audit/refuted.md`).                                                                                                                                    |

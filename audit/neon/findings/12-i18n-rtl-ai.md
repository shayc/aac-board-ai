# Lane 12: Internationalization, RTL/Bidi & On-Device AI Translation/Suggestions (Project-Specific Lane)

## Scope & Methodology

- **Justification for dedicated lane:** The app ships 35 UI locales (including RTL `ar`, `he`), maintains a triple-language runtime model (UI locale vs communication language vs per-board/per-part speech language), and integrates three experimental on-device Built-in AI APIs (`Proofreader`, `Rewriter`, `Translator`).
- **Areas inspected:** `project.inlang/*`, all 35 `messages/*.json` catalogs, `src/shared/language/*`, `src/shared/theme/{directional-theme-provider,rtl}.*`, `src/shared/speech/*`, `src/app/settings/{language-settings,use-language-options,speech-settings}.*`, `src/features/library/{board-sets,obf,translation}/*`, `src/features/board/suggestions/*`, and `node_modules/@shayc/react-built-in-ai/dist/index.mjs`.
- **Methods:** Direct execution of `@mui/stylis-plugin-rtl@9.6.0` + `stylis` on safe-area CSS rules, V8 `Intl.DisplayNames`/`Intl.Locale`/`localeCompare` checks, 35-catalog parity/plural checks, and tracing `@shayc/react-built-in-ai` user-activation gates.

## Verdict & Strengths Worth Retaining

The i18n, RTL, and AI progressive-enhancement foundations are **thoughtfully architected (`Verified`)**: zero-leak singleton `ltrCache`/`rtlCache` & `ltrTheme`/`rtlTheme`, 100% reactive `useTranslate()` adoption across all 134 keys & 35 locales with zero drift, triple-language utterance splitting (`plan-playback.ts`), logical CSS in `MessageBar`/`Tile`/`Grid`, `:dir(rtl)` arrow navigation, `Intl.Segmenter` grapheme-safe backspace, Oxlint-enforced AI isolation, and atomic IDB translation persistence.

Deep inspection uncovered **6 concrete, high-impact engineering defects** in RTL safe-area handling, Android/Hebrew voice tags, on-device translation user-activation dead-ends, blank AI suggestions wiping messages, Hebrew gershayim filtering, and RTL bidi number/symbol reordering.

---

## Detailed Findings

### L12-01 — `@mui/stylis-plugin-rtl` inverts physical `safe-area-inset-left` / `safe-area-inset-right` in RTL across 6 sites in 5 files

- **Lane:** Lane 12 (i18n, RTL/Bidi & Built-in AI)
- **Affected scope:** `src/features/board/communication-board.tsx`, `src/app/shell/app-header.tsx`, `src/app/shell/app-drawer.tsx`, `src/shared/theme/theme.ts`, `src/shared/snackbar/snackbar-provider.tsx`, `src/shared/theme/safe-area.ts`.
- **Source locations:**
  - `src/features/board/communication-board.tsx:132-133` (`pl: { sm: safeAreaInset("left") }`, `pr: { sm: safeAreaInset("right") }`)
  - `src/app/shell/app-header.tsx:78-79` (`pl: safeAreaGutter(..., "left")`, `pr: safeAreaGutter(..., "right")`)
  - `src/shared/theme/theme.ts:197, 205, 224-227` (`MuiDrawer` paper variants, `MuiDialog` `fullScreen`)
  - `src/app/shell/app-drawer.tsx:47` (`width: safeAreaGutter(DRAWER_BASE_WIDTH, anchor)`)
  - `src/shared/snackbar/snackbar-provider.tsx:160-161` (`right`/`left` safe-area gutters)
- **Evidence & explanation:** `Verified` (**directly executed against installed `@mui/stylis-plugin-rtl@9.6.0` + `stylis`!**). Running `rtlPlugin` on `.a{padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right);}` emits:
  `.a{padding-right:env(safe-area-inset-left);padding-left:env(safe-area-inset-right);}`!
  `stylis-plugin-rtl` flips physical property names (`padding-left` ↔ `padding-right`, `left` ↔ `right`) while leaving `env(safe-area-inset-left)` / `env(safe-area-inset-right)` unflipped. On landscape phones/tablets with asymmetric notches / Dynamic Island in RTL (`ar`, `he`, `fa`, `ur`), the notched physical edge gets `0px` clearance (clipping header buttons, drawers, dialogs, snackbars, and board tiles under the notch) while the un-notched edge gets wasted notch padding!
- **Root cause:** Physical `env(safe-area-inset-left|right)` values paired with RTL-flippable CSS properties (`pl`/`pr`/`left`/`right`).
- **High-consequence:** Yes (clips core AAC controls under device notches on landscape RTL phones/tablets).
- **Should this be fixed?** Yes — clean, verified fix.
- **Action:** Improve
- **Target state:** Verified directly against installed `@mui/stylis-plugin-rtl@9.6.0`: value-side `/* @noflip */` works cleanly inside Emotion JS objects (`paddingLeft: "/* @noflip */ env(safe-area-inset-left)"` compiles to `.a{padding-left:env(safe-area-inset-left);}`!). Add a small `noFlip()` helper in `src/shared/theme/safe-area.ts` (or apply `/* @noflip */` to physical safe-area declarations), and for `MuiDrawer` / `AppDrawer` (`theme.ts:197,205`, `app-drawer.tsx:47`), compute the drawer's actual physical edge from `direction` (`anchor === "left" ? startSide : endSide`) so `safeAreaInset` matches the physical screen edge the drawer sits against!
- **Alternatives & trade-offs:** Using `paddingInlineStart`/`End` would _still_ mismatch `env(safe-area-inset-left)` in RTL; `/* @noflip */` on physical left/right + physical-edge mapping for Drawers is exact and minimal.
- **Impact:** Restores correct safe-area notch clearance for all RTL locales (`ar`, `he`) and RTL communication languages (`fa`, `ur`).
- **Blast radius:** Module (`safe-area.ts` + 5 UI/theme files).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add a Vitest browser test in RTL (`he`) verifying computed `paddingLeft` references `safe-area-inset-left` (not `right`), and `LibraryDrawer` (`anchor="left"`, rendered physically on the right in RTL) applies `paddingRight: env(safe-area-inset-right)` and `width: calc(320px + env(safe-area-inset-right))`.
- **Success criteria:** In both LTR and RTL, physical left properties always pair with `safe-area-inset-left` and physical right properties always pair with `safe-area-inset-right`.
- **Adversarial review status:** **Confirmed** (both the bug AND value-side `/* @noflip */` fix directly executed against `@mui/stylis-plugin-rtl@9.6.0`).

---

### L12-02 — `VoiceSelect` `RangeError` crash on underscore/blank `voice.lang` & `parseStoredLanguage` crash chain

- **Lane:** Lane 12 (i18n, RTL/Bidi & Built-in AI)
- **Status:** **Confirmed (P1)** — Tracked and deduplicated under **`L2-01`** (`VoiceSelect` / `locale.ts` consolidation) and **`L6-01`** (`parseStoredLanguage` validation).

---

### L12-03 — On-device board translation silently dead-ends on `MissingUserActivationError` with zero UI recovery

- **Lane:** Lane 12 (i18n, RTL/Bidi & Built-in AI) — _Cross-references: L8-02, L9-07_
- **Affected scope:** `src/features/library/translation/{translate-board-sets.ts,use-translate-board-sets.ts,board-translation-notice.tsx,board-translation-coordinator.ts}`.
- **Source locations:** `src/features/library/translation/translate-board-sets.ts:79-86, 179-188`; `src/features/library/translation/use-translate-board-sets.ts:33-46`; verified in `node_modules/@shayc/react-built-in-ai/dist/index.mjs:244-276`.
- **Evidence & explanation:** `Verified` (directly inspected `@shayc/react-built-in-ai@0.12.1` `provisionInstance` at `index.mjs:264`: `if (availability === "downloadable" && !hasUserActivation()) throw new MissingUserActivationError();`).
  - `useTranslateBoardSets` triggers translation from `useEffect` (often after async `listBoards()`, starter import, file import, or catalog download when transient user activation has expired or never existed — e.g., **first visit in any non-English browser**!), AND loops **sequentially** across source languages awaiting `createTranslator()` (`translate-board-sets.ts:179-188`), so activation expires while model #1 downloads!
  - `translateBoardSet` catches **all** errors via `.catch(() => undefined)` (`line 83`) and swallows `MissingUserActivationError` silently — leaving boards permanently untranslated with **no Enable/Download button** (unlike `SuggestionBar`'s `"Enable suggestions"` chip), because `[language, boardSetIdsKey, isLoading]` won't re-trigger!
- **Root cause:** Catch-all `.catch(() => undefined)` conflating missing user gesture (`MissingUserActivationError`) with unsupported language pairs, plus sequential `createTranslator()` across `await`s.
- **High-consequence:** No (optional Built-in AI enhancement, though it silently breaks the flagship board-translation feature on first non-English visit and multi-language downloads).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Distinguish `MissingUserActivationError` (from `@shayc/react-built-in-ai`) in `translateBoardSet` and surface a `"needs-activation"` state in `board-translation-coordinator.ts` so `BoardTranslationNotice` (in `LanguageSettings`) offers a click-to-download `"Translate boards"` / `"Enable translation"` button (matching `SuggestionBar`'s pattern!). Also initiate `createTranslator()` for all needed source languages in parallel while transient user activation is active, and fix `board-translation-notice.tsx:22-24`'s `0%` unknown-progress display (matching `suggestion-status.ts:46`).
- **Alternatives & trade-offs:** Browser security mandates user activation to initiate on-device model downloads, so a click affordance is the only spec-compliant recovery path when activation is absent.
- **Impact:** Eliminates the silent dead-end for non-English first-run users and multi-language board sets.
- **Blast radius:** Module (`library/translation/` + 1 Paraglide button label across 35 locales if adding a new UI button).
- **Effort:** M
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** If adding a new UI button string, update all 35 `messages/*.json` catalogs per `AGENTS.md` locale maintenance rules; coordinate with `L9-07` & `L8-02`.
- **Required verification before implementation:** Add tests in `translate-board-sets.test.ts` and `app-routes.test.tsx` simulating `availability: "downloadable"` without active user gesture, verifying notice displays enable action and clicking it downloads & translates the board set.
- **Success criteria:** Non-English first visit / expired gesture surfaces a working one-click translation trigger instead of failing silently forever.
- **Adversarial review status:** **Confirmed** (`provisionInstance` in `@shayc/react-built-in-ai@0.12.1` directly inspected).

---

### L12-04 — Blank/punctuation-only AI suggestion passes deduplication and wipes the user's message on tap; `phrase.includes('"')` drops valid Hebrew gershayim abbreviations

- **Lane:** Lane 12 (i18n, RTL/Bidi & Built-in AI)
- **Affected scope:** `src/features/board/suggestions/select-suggestion-phrases.ts`.
- **Source locations:** `src/features/board/suggestions/select-suggestion-phrases.ts:11-33`; `src/features/board/message/use-message.ts:132-139`.
- **Evidence & explanation:** `Verified`.
  1. **Blank/punctuation-only wipe (`lines 14-26`):** If `Proofreader` or `Rewriter` returns `"   "` or `"."`/`"。"`, `!candidate` is `false`, `hasArtifacts(candidate)` is `false`, and `key = normalize(candidate)` is `""`. Since `seen` contains `normalize(text)` (non-empty), `seen.has("")` is `false` — so `"   "` or `"."` is emitted as a clickable `<Chip>`! Clicking `"   "` calls `message.replaceWithText("   ", language)` (`input.match(/\S+/g) ?? []` → `[]`), **erasing the AAC user's entire composed message**. Untrimmed candidates also pass verbatim (`line 25`).
  2. **Hebrew gershayim dropped (`line 32`):** `hasArtifacts` rejects any candidate with `phrase.includes('"')`. In Hebrew (a first-class UI locale), ASCII `"` is standard for gershayim abbreviations (`ד"ר`, `ת"א`, `ארה"ב`, `ב"ה`, `ש"ח`), so every Hebrew suggestion containing common abbreviations is silently dropped.
- **Root cause:** Missing `!key` check after `normalize()`, and overly broad `includes('"')` filter meant to catch LLM meta-quotes.
- **High-consequence:** Yes (clicking a bad chip erases the user's composed message).
- **Should this be fixed?** Yes — ~5-line fix.
- **Action:** Improve
- **Target state:** Reject `if (!key || seen.has(key)) continue;` and push `candidate.trim()`. Replace `phrase.includes('"')` with a targeted check for wrapping quotes (`/^".*"$/s`) or non-Hebrew quote artifacts (preserving internal Hebrew gershayim `[\u0590-\u05FF]"[\u0590-\u05FF]`).
- **Alternatives & trade-offs:** Check existing `select-suggestion-phrases.test.ts` cases for quote artifacts to keep every real LLM artifact test passing while permitting Hebrew gershayim.
- **Impact:** Prevents accidental message erasure from blank AI responses and fixes broken Hebrew suggestions.
- **Blast radius:** Local (`select-suggestion-phrases.ts`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add unit tests in `select-suggestion-phrases.test.ts` for `"   "`, `"."`, `"。"`, `"  Hello!  "`, and Hebrew `"אני הולך לד\"ר מחר"` alongside existing meta-quote rejection cases.
- **Success criteria:** Blank/punctuation-only candidates never appear as chips; trimmed candidates returned; Hebrew gershayim preserved.
- **Adversarial review status:** **Confirmed** (`select-suggestion-phrases.ts:11-42` directly inspected).

---

### L12-05 — Legacy BCP-47 voice tags (`iw-IL`, `in-ID`) break Android Hebrew/Indonesian voice lookup & duplicate Language entries

- **Lane:** Lane 12 (i18n, RTL/Bidi & Built-in AI) — _Cross-references: L2-01, L6-01_
- **Affected scope:** `src/shared/language/locale.ts`, `src/shared/speech/speech-store.ts`.
- **Source locations:** `src/shared/language/locale.ts:6-10, 33-39`; `src/shared/speech/speech-store.ts:66-70`.
- **Evidence & explanation:** `Verified` (in Node/V8: `new Intl.Locale("iw-IL").language === "he"` and `new Intl.Locale("in-ID").language === "id"`). `getLanguageCode()` (`locale.ts:7`) splits on `/[_-]/` instead of using `parseLocale(locale)?.language`, returning `"iw"` for `"iw-IL"` and `"in"` for `"in-ID"`. On Android Chrome/WebView where Hebrew TTS voices report `"iw-IL"`, `groupVoicesByLanguage` buckets them under `"iw"` instead of `"he"` — leaving Hebrew (`he`) users with **zero voices** and displaying a duplicate `"עברית"` entry in Language Settings!
- **Root cause:** Raw string split bypassed `Intl.Locale` canonicalization already available in `parseLocale()` on line 33 of the same file.
- **High-consequence:** Yes (silences Hebrew/Indonesian voice selection on Android).
- **Should this be fixed?** Yes — 1-line fix.
- **Action:** Improve
- **Target state:** In `getLanguageCode(locale)`: `return parseLocale(locale)?.language ?? (locale.split(/[_-]/, 1)[0] ?? "").toLowerCase();` (and skip empty keys in `groupVoicesByLanguage`).
- **Alternatives & trade-offs:** None; fallback preserves behavior on malformed non-BCP-47 tags.
- **Impact:** Fixes Android Hebrew (`iw-IL` → `he`) and Indonesian (`in-ID` → `id`) voice matching and eliminates duplicate language entries.
- **Blast radius:** Local (`locale.ts`, `speech-store.ts`).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Pair with `L2-01` and `L6-01`.
- **Required verification before implementation:** Add unit tests in `locale.test.ts` and `speech-store.test.ts` for `"iw-IL"`, `"in-ID"`, `"ji-YI"`, and `""`.
- **Success criteria:** `"iw-IL"` resolves to `"he"` and populates `"he"` voices; `""` produces no empty bucket.
- **Adversarial review status:** **Confirmed**.

---

### L12-06 — RTL Bidi reordering bugs: `4×6` renders as `6×4`, `1.0×` renders as `×1.0`, and external names/descriptions lack bidi isolation

- **Lane:** Lane 12 (i18n, RTL/Bidi & Built-in AI) — _Cross-references: L3-02_
- **Affected scope:** `src/features/library/panel/{board-set-info-dialog.tsx,board-set-delete-dialog.tsx}`, `src/app/settings/speech-settings.tsx`, `src/features/library/catalog/use-board-set-download.ts`.
- **Source locations:** `src/features/library/panel/board-set-info-dialog.tsx:34, 52, 70-74`; `src/app/settings/speech-settings.tsx:54`; `src/features/library/panel/board-set-delete-dialog.tsx:39`; `src/features/library/catalog/use-board-set-download.ts:34, 40`.
- **Evidence & explanation:** `Static analysis` (UAX #9 Unicode Bidirectional Algorithm Rule N1). `×` (`U+00D7`) has Bidi class `ON` (Other Neutral). Inside an RTL paragraph (`he`, `ar`), `EN` adjacent to `ON` resolves `×` as `R`, visually flipping `4×6` to **`6×4`** (swapping rows and columns!) and `1.0×` (`speech-settings.tsx:54`) to **`×1.0`**. Additionally, external `{name}` and `{author}` strings in delete/download/info dialogs lack `isolateBidi()` (unlike `board-file-url-import-page.tsx:51`), scrambling names starting with digits (e.g. `"24 Core"`) or trailing punctuation (`"Food (v2)"`), and OBF `description` lacks `dir="auto"` / `lang`.
- **Root cause:** Inconsistent application of existing `isolateLTR()` / `isolateBidi()` helpers (`src/shared/language/bidi-isolate.ts`).
- **High-consequence:** No (visual/comprehension defect in RTL locales).
- **Should this be fixed?** Yes — small, clean reuse of existing `bidi-isolate.ts`.
- **Action:** Improve
- **Target state:** Wrap `${multiplierFormat.format(value)}×` and grid dimensions with `isolateLTR()`, wrap interpolated `{name}`/`{author}` strings with `isolateBidi()`, and set `dir="auto"` + `lang={shownBoardSet.locale}` on `BoardSetInfoDialog`'s description.
- **Alternatives & trade-offs:** Wrapping `{rows}`/`{columns}` via `isolateLTR` in code works across all 35 catalogs without editing 35 JSON files (for `{rows}×{columns}`, check if passing `isolateLTR` around the whole formatted `t(m.libraryGridDimensions, ...)` is wrong because the localized word `"רשת"`/`"شبكة"` is inside the message! Instead, use `dir="ltr"` / `unicodeBidi: "isolate"` or embed LRI/PDI around `{rows}×{columns}` or pass LTR-isolated segments — verify visually in `he` and `ar`!).
- **Impact:** Fixes swapped grid dimensions and speech multipliers in Hebrew and Arabic.
- **Blast radius:** Local (4 small UI files).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Verify rendered glyph order in Hebrew using existing `text-position.ts` (`Range.getBoundingClientRect()`) pattern from `app-routes.test.tsx:349-360`!
- **Success criteria:** `4×6` renders `4` before `6` (left-to-right) and `1.0×` renders `1.0` before `×` in `he` and `ar`.
- **Adversarial review status:** **Confirmed**.

---

### L12-07 — Missing `board.locale` defaults to `"en"`, risking corrupted self-translation of locale-less non-English OBF boards; suggestions ignore `vocalization` & mismatch foreign-board language

- **Lane:** Lane 12 (i18n, RTL/Bidi & Built-in AI) — _Cross-references: L8-02_
- **Affected scope:** `src/features/library/board-sets/board-in-language.ts`, `src/features/library/translation/translate-board-sets.ts`, `src/features/board/message/use-message.ts`, `src/features/board/communication-board.tsx`, `src/features/board/suggestions/`.
- **Source locations:** `src/features/library/board-sets/board-in-language.ts:10, 42-44`; `src/features/library/translation/translate-board-sets.ts:74, 145`; `src/features/board/message/use-message.ts:43, 132-139`; `src/features/board/communication-board.tsx:163-169`.
- **Evidence & explanation:** `Static analysis`.
  1. Because OBF `locale` is optional and `getSourceLanguage()` defaults `undefined` to `"en"`, importing a locale-less Hebrew/Spanish/Arabic board while `communicationLanguage === "he"` feeds Hebrew strings to `Translator({ sourceLanguage: "en", targetLanguage: "he" })` and persists mangled translations into IndexedDB.
  2. `useMessage`'s `text` (`use-message.ts:43`) maps `part.label`, omitting `part.vocalization` (unlike `plan-playback.ts:104`), sending incomplete/empty text to AI suggestions for image-only vocalization tiles or abbreviated labels.
  3. `CommunicationBoard` passes `language={communicationLanguage}` to `MessageSuggestions` even when message parts come from an untranslated foreign board, and `replaceWithText` (`use-message.ts:133`, `input.match(/\S+/g)`) collapses space-less CJK/Thai sentences into a single `TextPart`.
- **Root cause:** English-centric defaults (`"en"`, whitespace tokenization, `label`-only text) in optional AI pipelines.
- **High-consequence:** No (optional AI features, except persisting mangled translations into stored OBF boards for locale-less non-English imports!).
- **Should this be fixed?** Conditional — **Yes (P2)** for avoiding silent `"en"` self-translation corruption on locale-less boards (use `LanguageDetector` when available or skip auto-translation when `locale` is omitted) and including `vocalization` in `message.text`; **Defer (P3)** for CJK/Thai `Intl.Segmenter(lang, { granularity: "word" })` in `replaceWithText` and mixed-language `expectedInputLanguages`.
- **Action:** Improve
- **Target state:** Do not blindly assume `"en"` for `translateBoardSets` when `board.locale === undefined` (detect via `LanguageDetector` if available, else skip auto-translating unspecified-locale boards); derive `message.text` using `part.kind === "tile" ? (part.vocalization || part.label) : part.label` (verify impact on `communication-board.test.tsx`!).
- **Alternatives & trade-offs:** Skipping auto-translation on locale-less boards may mean legacy English boards that omitted `locale` won't auto-translate unless `LanguageDetector` detects `"en"` — using `LanguageDetector` first handles _both_ legacy English and non-English locale-less boards cleanly.
- **Impact:** Prevents silently corrupting locale-less non-English user boards and improves suggestion accuracy on vocalization tiles.
- **Blast radius:** Module (`board-in-language.ts`, `translate-board-sets.ts`, `use-message.ts`).
- **Effort:** M
- **Regression risk:** Medium (verify existing `board-in-language.test.ts`, `translate-board-sets.test.ts`, and `use-message.test.ts` contracts!).
- **Confidence:** Medium-High (`Static analysis`).
- **Priority:** P2
- **Dependencies & prerequisites:** Maintainer confirmation on `board.locale === undefined` behavior (see `./audit/safety-net.md`).
- **Required verification before implementation:** Add tests verifying a locale-less board is not blindly translated as `"en"` without detection, and verify vocalization tiles feed vocalization text to suggestions.
- **Success criteria:** Locale-less non-English boards never get corrupted by `en → target` translation.
- **Adversarial review status:** **Confirmed** (with explicit maintainer decision gate on `locale === undefined` fallback).

---

## Compact P3 & Skip Summary Table

| ID         | Item                                                                                                                                                                                                                                                                                                                  | Source                                                                                                  | Action           | Priority                          | Notes                                                                                                                 |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **L12-08** | Guard blank AI translation outputs (`nonBlankText(translated)`) before saving into OBF `strings` (pairs with `L6-06`); skip translating board sets deleted mid-pass; fix `0%` unknown download progress in `BoardTranslationNotice` (`suggestion-status.ts:46` pattern)                                               | `translate-board-sets.ts:30-46, 220`, `board-translation-notice.tsx:22-24`                              | Improve          | P2 (pair with `L6-06` / `L12-03`) | Clean, small translation robustness fixes.                                                                            |
| **L12-09** | Script-only locale region fallback (`"zh-Hant"` maximizes to `"TW"` rather than `"zh"`→`"CN"` in `resolve-voice.ts`); `utterance.lang = voice?.lang \|\| language` in `speak.ts:74`; `dir="auto"` on tiles/message parts for untranslated foreign boards; `board-set-list.tsx:126` sorting by `communicationLanguage` | `resolve-voice.ts:41-52`, `speak.ts:74`, `tile.tsx:60`, `message-bar.tsx:195`, `board-set-list.tsx:126` | Improve          | P3                                | Targeted multilingual polish.                                                                                         |
| **L12-10** | `onboardingLanguageDescription` (`messages/*.json`) hardcodes plural grammar for `count === 35` without CLDR `:plural` selector; Arabic/Slovenian dual (`count=2`) on the 4 file/board-set plural keys                                                                                                                | `messages/*.json`                                                                                       | Defer            | P3                                | Valid today at 35 locales; switch to `:plural` before adding/removing UI locales.                                     |
| **L12-11** | `useLanguageOptions` sorts by ISO code instead of localized display name; `SpeechSettings` preview uses UI-locale phrase for non-UI voice languages                                                                                                                                                                   | `use-language-options.ts:10`, `speech-settings.tsx:118`                                                 | Defer / **Skip** | P3 / **Skip**                     | Minor UX sorting quirk (P3); shipping preview phrases for 100+ non-UI voice languages is disproportionate (**Skip**). |

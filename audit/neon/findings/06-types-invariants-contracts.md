# Lane 6: Type Safety, Invariants & Software Contracts

## Scope & Methodology

- **Areas inspected:** `tsconfig.json`, `tsconfig.{app,node,e2e}.json`, `oxlint.config.ts`, `src/features/library/import/launch-queue.d.ts`, every type assertion across `src/` & `e2e/`, every `localStorage`/`IndexedDB`/`URL`/OBF/Web Speech/AI trust boundary, core domain models (`Message`, `Board`, `PlaybackState`, `ScanPosition`, `SnackbarState`), and **all 29 catch / error-stopping sites** in production code against `docs/architecture.md:56-62`.

## Verdict & Strengths to Retain

Static TypeScript hygiene is **exemplary**: TypeScript 7.0.2 with `strict`, `noUncheckedIndexedAccess`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `noImplicitOverride`, plus type-aware Oxlint (`no-explicit-any`, `no-unsafe-*`, `no-unnecessary-condition`, `denyWarnings: true`). Across 12,453 prod LOC there are **0** `@ts-ignore`/`@ts-expect-error`/`oxlint-disable`, **0** `any`, **0** `!` non-null assertions, **10/10** exhaustive union `switch` statements terminating in `assertNever`, and only **5** runtime `as` casts in production code (all reviewed and runtime-sound for current call sites).

The gaps lie strictly at **runtime external trust boundaries** (`localStorage`, OS voice metadata, URL/ID boundaries, OBF blank translations, IndexedDB schema contracts) and **two breaks in the documented `reportError` invariant**.

---

## Detailed Findings

### L6-01 — Unvalidated `parseStoredLanguage` + plain-object `Record<string, string>` lookups allow `RangeError` crashes and `Object.prototype` function leaks

- **Lane:** Lane 6 (Type safety, invariants & software contracts) — _Cross-references: L12-02_
- **Affected scope:** `src/shared/language/language-store.ts`, `src/features/board/navigation/board-selector.tsx`, `src/features/library/board-sets/board-in-language.ts`, `src/features/library/board-sets/list-board-summaries.ts`, `src/shared/speech/speech-store.ts`.
- **Source locations:** `src/shared/language/language-store.ts:22-24`; `src/features/board/navigation/board-selector.tsx:115, 117`; `src/features/library/board-sets/board-in-language.ts:50`; `src/shared/speech/speech-store.ts:16, 48, 121, 132`.
- **Evidence & explanation:** `Verified` (reproduced in Node/V8: `"a".localeCompare("b", "not_valid!")` throws `RangeError: Invalid language tag`; `({})["toString"]` evaluates to `Function`).
  1. `parseStoredLanguage(raw)` only checks `typeof raw === "string" && raw !== ""` — it accepts malformed BCP-47 tags (`"not_valid!"`, `"123"`), region-qualified tags (`"en-US"` when downstream code expects primary codes), and prototype keys (`"toString"`, `"constructor"`).
  2. In `BoardSelector` (`board-selector.tsx:115, 117`), `translatedNames[language]` on a plain `{}` returns `Object.prototype.toString` (`Function`) typed as `string | undefined`, and `a.name.localeCompare(b.name, language)` throws `RangeError` (or `TypeError`) right inside `AppHeader` (outside `AppDrawer`'s `ErrorBoundary`, taking down the route into `RouteErrorBoundary`). The same prototype leak affects `boardSetInLanguage` (`board-in-language.ts:50`) and `voiceURIs[language]` (`speech-store.ts:121`).
- **Root cause:** Missing BCP-47 primary-language validation on `localStorage["language"]` combined with prototype-bearing `Record<string, string>` maps indexed by dynamic keys.
- **High-consequence:** Yes (persisted user state crashing header/board rendering).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Validate and canonicalize `parseStoredLanguage` via `parseLocale` (`Intl.Locale`) + primary language code extraction, falling back to `getPreferredLanguage()` on invalid tags. Guard dynamic plain-object lookups with `Object.hasOwn(map, key)` (or store/read via `Object.create(null)` / `Map`) for `translatedNames` and `voiceURIs`.
- **Alternatives & trade-offs:** Converting persisted `BoardSetRecord.translatedNames` in IndexedDB to a `Map` would alter the IDB v1 record shape (`L7-01`); using `Object.hasOwn()` at read sites keeps the IDB schema 100% unchanged with zero migration risk.
- **Impact:** Eliminates `RangeError`/`TypeError` crash chains from corrupted/non-canonical `localStorage["language"]` and closes prototype-key leakage structurally.
- **Blast radius:** Module (5 small sites).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Pair with `L12-05` (`locale.ts` canonical `getLanguageCode`).
- **Required verification before implementation:** Add unit tests in `language-store.test.ts` (`"not_valid!"`, `"toString"`, `"en-US"`, `""`) and `board-selector.test.tsx`.
- **Success criteria:** Invalid or prototype-key `localStorage["language"]` safely falls back to preferred language; `Object.hasOwn` prevents prototype property leakage.
- **Adversarial review status:** **Confirmed** (reproduced in V8).

---

### L6-02 — Unprotected `Intl.DisplayNames.of(voiceLocale)` in `SpeechSettings`

- **Lane:** Lane 6 (Type safety, invariants & software contracts)
- **Status:** **Confirmed (P1)** — Full details, mandatory consolidation behavioral diff, and verification plan tracked in **`L2-01`** (and cross-referenced in `L7-02`, `L9-03`, `L12-02`).

---

### L6-03 — Dot-segment (`"."`, `".."`) and lone-surrogate board/set IDs violate React Router path contract

- **Lane:** Lane 6 (Type safety, invariants & software contracts)
- **Status:** **Confirmed (P1)** — Verified directly against `react-router@8.5.3` `generatePath`: `boardSetId: ".."` resolves to `/boards/home` (404), `boardId: ".."` resolves to `/sets/set-1/` (infinite redirect loop via `boardSetIndexLoader`), and UTF-16 `.slice(0, 255)` across a non-BMP emoji throws `URIError: URI malformed` on every load of `/` and `BoardSetList`. Full remediation & verification tracked in **`L7-06`**.

---

### L6-04 — Two breaks in the documented `reportError` invariant (`ErrorBoundary` and multi-file `archive-too-large`)

- **Lane:** Lane 6 (Type safety, invariants & software contracts) — _Cross-references: L2-04, L9-10_
- **Affected scope:** `src/shared/ui/error-boundary.tsx`, `src/features/library/import/use-import-board-files.ts`, `src/features/library/import/summarize-import.ts`, `docs/architecture.md:56-62`.
- **Source locations:** `src/shared/ui/error-boundary.tsx:12-29`; `src/features/library/import/use-import-board-files.ts:56-68`; `src/features/library/import/summarize-import.ts:20-41`; `docs/architecture.md:56-62`.
- **Evidence & explanation:** `Verified` (audited all 29 error-stopping sites in `src/`). 27 of 29 sites comply strictly with `docs/architecture.md:56-62`, with **2 concrete violations**:
  1. **`ErrorBoundary`** (`error-boundary.tsx:12-29`): Does not call `reportError(error)` (`L2-04`).
  2. **Multi-file `archive-too-large` suppression (`use-import-board-files.ts:56-68` vs `summarize-import.ts:20-41`):** `use-import-board-files.ts:58` skips `reportError(error)` for _every_ `isArchiveTooLarge(error)` assuming the UI explains `"too large"`. However, `summarizeImport` only displays `libraryImportTooLargeBoardFiles` when `!(importedCount > 0 && failedCount > 1)` **and** `failures.every(isArchiveTooLarge)`. In mixed batches (e.g., 1 imported + 2 too-large → `"Couldn't import some board files (2 of 3)"`, or 1 too-large + 1 corrupt → `"Couldn't import board files"`), the UI never mentions size limits yet `archive-too-large` errors are silently dropped from `reportError`.
  - _Minor doc sync:_ `use-screen-wake-lock.ts:32` and `message-draft.ts:108` (reading corrupt drafts) are reasonable device/storage exceptions not yet named in `docs/architecture.md:58-62`.
- **Root cause:** Error-reporting skip condition duplicated separately from `summarizeImport`'s message-selection condition.
- **High-consequence:** No (diagnostics / observability invariant).
- **Should this be fixed?** Yes.
- **Action:** Improve
- **Target state:** Have `summarizeImport` return whether the message names size limits (or compute `shouldSkipTooLargeReport` from the exact same condition), add `componentDidCatch` → `reportError` on `ErrorBoundary` (with AI opt-out for `MessageSuggestions`), and update `docs/architecture.md:58-62` to mention wake lock and draft reads.
- **Alternatives & trade-offs:** None.
- **Impact:** Restores 100% alignment between documented error-reporting contract and runtime code.
- **Blast radius:** Local (3 files + 1 doc paragraph).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Coordinate with `L2-04`.
- **Required verification before implementation:** Add a test in `use-import-board-files.test.tsx` importing 1 valid + 2 oversized (or 1 oversized + 1 corrupt) files and verifying `reportError` receives the oversized error(s).
- **Success criteria:** Every catch that hides the cause behind a generic UI message reports the cause via `reportError`.
- **Adversarial review status:** **Confirmed** (`use-import-board-files.ts` and `summarize-import.ts` directly inspected).

---

### L6-05 — `dom-chromium-ai` globals exposed non-optionally across `src/` without Oxlint global restriction

- **Lane:** Lane 6 (Type safety, invariants & software contracts) — _Cross-references: L1-03_
- **Affected scope:** `tsconfig.app.json`, `oxlint.config.ts`.
- **Source locations:** `tsconfig.app.json:7`; `oxlint.config.ts:20-24, 109-116`; `node_modules/@types/dom-chromium-ai/index.d.ts:44, 228, 278, 327, 379, 410, 446`.
- **Evidence & explanation:** `Verified`. `tsconfig.app.json:7` loads `"dom-chromium-ai"` globally, declaring `Translator`, `Rewriter`, `Proofreader`, `Summarizer`, `Writer`, `LanguageModel`, and `LanguageDetector` as **always-defined** global classes everywhere in `src/`. While `oxlint.config.ts:109-116` restricts the `indexedDB` global alongside the `idb` package, it restricts only `@shayc/react-built-in-ai` imports and forgets to restrict these 7 AI globals — so any module could bypass the AI boundary without TypeScript or Oxlint complaining.
- **Root cause:** Asymmetric boundary enforcement between IndexedDB (package + global) and Built-in AI (package only).
- **High-consequence:** No (0 current violations; prevents accidental violation of the core "no AI dependency" invariant).
- **Should this be fixed?** Yes — trivial addition alongside `L1-03`.
- **Action:** Introduce
- **Target state:** Add `Translator`, `Rewriter`, `Proofreader`, `Summarizer`, `Writer`, `LanguageModel`, `LanguageDetector` to `no-restricted-globals` in `oxlint.config.ts` (allowing them only in `src/shared/testing/stub-built-in-ai.ts` and tests if needed).
- **Alternatives & trade-offs:** None.
- **Impact:** Closes the global-access bypass on the Built-in AI boundary.
- **Blast radius:** Local (`oxlint.config.ts` — requires maintainer approval).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Pair with `L1-03`.
- **Required verification before implementation:** Run `npm run lint`.
- **Success criteria:** Direct use of `Translator` / `Proofreader` / `Rewriter` globals in non-test production files fails `npm run lint`.
- **Adversarial review status:** **Confirmed**.

---

### L6-06 — Blank OBF translation values erase board/tile labels (`applyTranslations` & `listBoardSummaries`)

- **Lane:** Lane 6 (Type safety, invariants & software contracts) — _Cross-references: L12-08_
- **Affected scope:** `src/features/library/board-sets/board-in-language.ts`, `src/features/library/board-sets/list-board-summaries.ts`, `src/features/library/obf/obf-strings.ts`.
- **Source locations:** `src/features/library/board-sets/board-in-language.ts:72-76`; `src/features/library/board-sets/list-board-summaries.ts:45-47`; `src/features/library/obf/obf-strings.ts:12-17`.
- **Evidence & explanation:** `Verified`. `OBFLocalizedStringsSchema` permits `""` or whitespace values (`z.record(z.string(), z.string())`). In `applyTranslations`, `const translated = text ? (translations.get(text) ?? text) : text; return nonBlankText(translated);` runs `nonBlankText()` _after_ the `??` fallback — so a blank translation (`""` or `"   "`) does **not** fall back to `text` and permanently wipes the tile label or board name to `""`! Similarly, `list-board-summaries.ts:45` checks `translatedName !== undefined`, allowing `""` to overwrite the board name in `BoardSelector`. Additionally, `obf-strings.ts:12-17` overwrites rather than merges if an OBF file has two locale keys normalizing to the same tag (e.g., `"es_ES"` and `"es-ES"`).
- **Root cause:** Fallback order checked `undefined` instead of `nonBlankText(translated)`.
- **High-consequence:** Yes (blanked tile labels impair AAC communication).
- **Should this be fixed?** Yes — 2-line fix.
- **Action:** Improve
- **Target state:** In `applyTranslations`: `return nonBlankText(text ? translations.get(text) : undefined) ?? nonBlankText(text);`. In `list-board-summaries.ts:45`: guard with `nonBlankText(translatedName)`. Merge colliding normalized locale maps in `obf-strings.ts`.
- **Alternatives & trade-offs:** None.
- **Impact:** Prevents blank OBF or AI translations from erasing visible tile labels and board names.
- **Blast radius:** Local (3 small functions).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** None.
- **Required verification before implementation:** Add unit tests in `board-in-language.test.ts` and `list-board-summaries.test.ts` with `""` and `"   "` translation values asserting source text is preserved.
- **Success criteria:** Blank/whitespace translation values fall back to original board/tile text.
- **Adversarial review status:** **Confirmed** (`board-in-language.ts:72-76` and `list-board-summaries.ts:45` directly inspected).

---

## Compact P3 Summary Table

| ID        | Item                                                                                                                                                                                                                                | Source                                                                                   | Action     | Priority                | Notes                                                                                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L6-07** | `docs/architecture.md:142-146` inaccurately states in-place IDB schema edits fail every load (in reality `openDB` succeeds silently and returns stale shapes; `new Blob([undefined])` silently yields 9-byte `"undefined"`!)        | `docs/architecture.md:142-146`, `boards-db.ts`, `board-content-storage.ts:41`            | Improve    | P1 (tracked in `L7-01`) | Addressed as part of freezing `boards-db` v1 and establishing a real migration contract in `L7-01`.                                                                    |
| **L6-08** | `launch-queue.d.ts` narrows `files` to `FileSystemFileHandle[]` (spec includes `FileSystemDirectoryHandle`) and omits `targetURL?: string \| null`; `openLaunchedLink` lacks `try/catch` & origin check around `new URL(targetURL)` | `src/features/library/import/launch-queue.d.ts:1-12`, `use-launch-handler.ts:27`         | Improve    | P3                      | Widen ambient types to match WICG spec, filter `handle.kind === "file"`, and guard `new URL(targetURL, window.location.origin)` + `origin === window.location.origin`. |
| **L6-09** | Uncorrelated union in `canRunEngine` (`suggestion-support.ts:67-76`), unconstrained `useLastNonNull<T>`, and `SuggestionSettings` conflating `languageSupport.error` with `undefined`                                               | `suggestion-support.ts:67-76`, `use-last-non-null.ts:4`, `suggestion-settings.tsx:44-68` | Improve    | P3                      | Small type-precision tightenings; low runtime urgency.                                                                                                                 |
| **L6-10** | `parseSavedPart` in `message-draft.ts` does not deduplicate `part.id` or strip stale `blob:` URLs on restore                                                                                                                        | `src/features/board/message/message-draft.ts:113-144`                                    | Improve    | P3                      | Strip `blob:` URLs and reject duplicate IDs on draft restore (pairs with `L9-08`).                                                                                     |
| **L6-11** | `useTranslate` (`use-translate.ts:28`) & `BoardSelector` `InlineList` (`board-selector.tsx:210`) narrow `as` casts                                                                                                                  | `use-translate.ts:28`, `board-selector.tsx:210`                                          | **Retain** | **Skip**                | Verified sound for all 134 generated Paraglide messages and MUI `Autocomplete`.                                                                                        |

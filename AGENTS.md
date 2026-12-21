# AGENTS.md

## Project Overview

- Client-side AAC (communication board) web app.
- Stack: React 19 + TypeScript + Vite; MUI; React Router.
- Built-in AI is progressive enhancement; core app must work when AI APIs are unavailable.
- Accessibility is the top quality goal (AAC users depend on it), then offline reliability and privacy.

## Commands

- Install (CI): `npm ci`
- Dev: `npm run dev`
- Lint: `npm run lint`
- Format: `npm run format`
- Check formatting: `npm run format:check`
- Test: `npm test`
- Test with coverage: `npm run test:coverage` (Chromium only; V8 coverage does not run in WebKit)
- PWA offline test: `npm run test:pwa`
- Test one file: `npm test -- <file-or-pattern>`
- Test in WebKit only: `npm run test:webkit`
- Test in Chromium only: `npm test -- --browser chromium`
- Lint specific files: `npm run lint -- <files>`
- Build (includes typecheck): `npm run build`
- Playwright browsers (required for `npm test` / CI): `npx playwright install --with-deps chromium webkit`
- CI runs install → format check → lint → typecheck and build → Playwright install → test:coverage → test:webkit → PWA install and offline test (CI enforces coverage floors on Chromium; `npm test` runs the same suite in both browsers without them).
- Pre-commit: `lint-staged` runs Oxlint `--fix` + Oxfmt on staged files.

## Project Structure

- `src/main.tsx`: React entry
- `src/app/`: app shell, routing, and pages
- `src/features/`: feature modules, each with a public `index.ts`
  - `board/`: using a board (grid, tiles, message, suggestions, activation, playback, scanning)
  - `library/`: stored board sets (storage, import, export, OBF mapping, translation)
- `board` may import `library` through its public entry point; `library` imports no feature. Only `library/storage/` touches IndexedDB, and only `board/suggestions/` and `library/translation/` use built-in AI. Oxlint enforces all three.
- `src/shared/`: shared code
- See [docs/architecture.md](docs/architecture.md) for module boundaries, invariants, and the "why" behind the structure.

## Testing Instructions

- **Structure:** Colocate tests as `*.test.ts(x)`.
- **Runner:** `npm test` runs Vitest browser mode via Playwright in real Chromium and WebKit.
- **Utilities:** Use `vitest-browser-react` for components and interactions.
- **Determinism:** No sleeps; prefer real timers — use `vi.useFakeTimers()` only when advancing time deterministically.
- **Mocking:** Render the full tree. Do not mock internals (child components, hooks, contexts, providers, utilities). Use the browser's real web APIs except for the allowed stubs below.
  - _Allowed stubs (closed list):_ network (`fetch`, WebSocket), non-determinism (`Date.now`, `Math.random`), device output (`speechSynthesis`, `HTMLAudioElement.play`), and browser capabilities unavailable in the test runtime (only at the platform boundary).
- **Cross-browser:** Assert behavior both engines share, not one engine's internals. Safari on macOS skips native buttons, radios and checkboxes without a `tabindex` on a plain Tab (MUI buttons set one); reach those with `tabToNextControl()` from `@shared/testing/tab-to-next-control`.
- **Scope:**
  - **Interactive:** Prove a behavior (interaction → observable result).
  - **Presentational:** Render-only assertions for accessibility, content, and visibility.

## Code Style

Oxfmt and Oxlint own formatting and mechanical rules; the guidance below covers what tooling can't check. Apply it to code you write or touch, not to untouched files.

### Craftsmanship

Treat code as an interface for human understanding.

- Optimize for conceptual simplicity, coherence, and effortless reading.
- Use precise, concise, glanceable names with consistent domain vocabulary.
- Minimize indirection, mental translation, and unnecessary concepts.
- Prefer direct, idiomatic solutions over cleverness or speculative abstraction.
- Preserve good design; refactor only for meaningful improvement.

Optimize total comprehension cost, not line count. Style conventions
serve clarity, not the reverse. Never sacrifice correctness,
accessibility, offline reliability, or privacy for elegance.

### Layout & Control Flow

- Order a file as imports → module constants → types → the main export → private helpers in the order they are called. Store modules (`*-preferences-store`, `language-store`, `speech-store`, `board-sets-store`, `board-set-downloads`) keep helpers above the exports that use them.
- In a component or hook, call hooks first, then derive values.
- Use early returns and guard clauses; keep the happy path at the left margin.
- Extract dense conditionals, nested ternaries, complex conditional JSX and nested mapping loops into named locals, helpers or sub-components.
- End a `switch` over a union with a `default` that calls `assertNever`, so a new member fails the build.

### Naming

- Folders under `src/` are kebab-case.
- Prefer precise domain names over filler words (`data`, `info`, `manager`) and cryptic abbreviations (`usr`, `amt`).
- Collections are plural nouns; booleans pose a true/false question (`isFeatureEnabled`), except props that mirror a native or MUI prop (`open`, `disabled`).
- Follow React's naming: a handler is `handle` + the event (`handleClose`), the prop that receives one is `on` + the event (`onClose`), a component's props type is `XProps`, and a hook's options and return types are `UseXOptions` and `UseXReturn`.
- Use `UPPER_SNAKE_CASE` for module constants (`UNDO_LIMIT`). Use camelCase for values returned by calls (`languageStore`) and objects passed whole to JSX or libraries, including props, `sx`, routes, and theme options.
- Write acronyms in uppercase (`boardURL`) except at the start of a camelCase name (`url`). `Id` is an abbreviation, not an acronym (`boardSetId`).

### Abstraction & Data Flow

- Keep functions at a coherent level of abstraction; extract helpers when they improve comprehension.
- Prefer the smallest meaningful input a component or function needs; don't pass large objects solely to access one leaf property.
- Avoid long dot-chains (`order.customer.address.city`); derive values close to the data source.
- Use the path aliases (`@app/*`, `@features/*`, `@shared/*`, `@paraglide/*`).
- User-facing strings go through Paraglide: add keys to `messages/en.json` (and sibling locales); import `m` from `@paraglide/messages.js`. Never hardcode UI text. In React, call messages through `useTranslate()` as `t(m.messageKey)` so renders subscribe to locale changes; Sherlock extraction emits `m.messageKey()` and must be adapted before committing.
- The React Compiler is enabled: write Compiler-native code; don't add `useMemo`/`useCallback` for performance.

### Locale Maintenance

- Update `messages/en.json` and all sibling catalogs together when adding, removing, or changing a message's meaning. Matching keys alone do not ensure translation consistency.
- Preserve interpolation names and plural inputs across locales; review plural sentences with representative values.
- Follow the [domain glossary](docs/architecture.md#glossary): keep board, board set, tile, and symbol distinct, using each locale's established terms and appropriate grammatical inflections across sentences, labels, hints, and accessible names.
- Import, export, and delete failure messages leave out file and board set names: the person just picked that file or set, and names the app doesn't control can be long. Catalog download results and the delete confirmation do name the set.
- Review visible text and accessible labels together, including both the action and its target (for example, stopping a message). Suggestion instructions describe wording; speech settings describe voice output.

### Comments

- Comments document non-obvious whys — business requirements, edge cases — never what the code does.

## Boundaries (Safety Rules)

### Always

- When starting new work without an existing task branch, create a branch from `main` using an intent-based prefix (`feat/`, `fix/`, `refactor/`). Never switch away from an existing task branch unless asked.
- Keep changes closely scoped; avoid sweeping refactors or structural reformatting outside the task.
- For code changes, verify with `npm run lint`, `npm test`, and `npm run build` before pushing or marking the task complete. For documentation-only changes, run only applicable formatting, link, or documentation checks.
- Keep a pull request's title and description true to its final diff: after each round of changes, and always before merging, rewrite them to describe what the PR does now, not how it got there.
- Follow existing module boundaries and adjacent file design patterns.

### Ask First

Ask first unless the requested task explicitly requires the change:

- Modifying dependencies (`package.json`, `package-lock.json`).
- Infrastructure modifications (CI configurations, build tooling, lint/test configs).
- Data schema or breaking changes affecting import/export compatibility (OBF/OBZ formats).
- Cross-cutting architectural updates (large UI rewrites, routing changes).

### Never

- Commit or push directly to the `main` branch.
- Commit secrets, environment tokens, or private API keys.
- Suppress linting directives, bypass typechecking, or drop tests to force a build through.
- Manually edit or commit generated artifacts (`dist/`, `coverage/`, `src/paraglide/`).
- Introduce telemetry, analytics, tracking, or undisclosed transmission of user content or usage data.

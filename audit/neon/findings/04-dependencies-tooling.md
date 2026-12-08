# Lane 4: Dependencies, Tooling & Technology Choices

## Scope & Methodology

- **Areas inspected:** `package.json`, `package-lock.json`, `vite.config.ts`, `oxlint.config.ts`, `oxfmt.config.ts`, `lint-staged.config.ts`, `playwright.config.ts`, `tsconfig*.json`, `project.inlang/*`, `dist/assets/*`, and installed package metadata/implementations in `node_modules/`.
- **Baseline:** 14 `dependencies`, 23 `devDependencies`, 366 total lockfile packages (109 prod, 257 dev), **0** `npm audit` vulnerabilities (verified `2026-12-08`), 100% permissive production licenses (`MIT`/`Apache-2.0`/`ISC`/`BSD-3-Clause`/`0BSD`; `MPL-2.0` `axe-core` is dev-only).

## Technology Stack Verdict & Retention Matrix

The stack (`React 19` + `TS 7` + `Vite 8`/Rolldown + `Vitest 5` real browsers + `Oxlint`/`tsgolint` + `Oxfmt` + `MUI 9` + `React Router 8` + `Paraglide 3`) is **unusually lean, fast, and attractive** for a solo maintainer — zero ESLint/Prettier/Babel bloat, sub-2s lint/format/build feedback, and high-fidelity cross-engine tests.

| Dependency / Tool                                                                                                                                                                                                                                                       | Verdict                              | Grounded Rationale                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `react@19.3.1`, `react-dom@19.3.1`, `react-router@8.5.3`, `@mui/material@9.6.0`, `@emotion/react`, `@emotion/styled`, `@mui/stylis-plugin-rtl`                                                                                                                          | **Retain**                           | High leverage for a solo maintainer; MUI + Emotion's `unsafe-inline` style CSP and 120 KB gz footprint remain pragmatic vs massive churn/a11y risk of replacing MUI.                                                                                                                                                                                                        |
| `react-aria@3.53.1`                                                                                                                                                                                                                                                     | **Retain**                           | **Assumption challenged & validated (`Verified`):** Tree-shakes to only **20.17 KB raw / 7.08 KB gz** (1.8% of JS) in `vendor-*.js`, yet solves critical iOS Safari VoiceOver virtual-pointer bugs, touch-callout suppression, text-selection locking, and motor-tremor drag-out cancellation on `BackspaceButton`. Removing it would be a severe regression for AAC users. |
| `mrmime@2.0.1`, `idb@8.0.4`                                                                                                                                                                                                                                             | **Retain**                           | `mrmime` (3.11 KB gz, 0 deps) prevents broken MIME types on arbitrary imported third-party `.obz` audio/SVG assets; `idb` (1.33 KB gz, 0 deps) is gold-standard typed IDB.                                                                                                                                                                                                  |
| `@shayc/open-board-format@2.0.0`, `zod@4.6.7`, `@shayc/react-built-in-ai@0.12.1`                                                                                                                                                                                        | **Retain** (fix chunking in `L4-02`) | `zod` is a required peerDep (`^4.0.0`) of `@shayc/open-board-format`. Same-author ownership enables fast co-evolution while Oxlint quarantines `@shayc/react-built-in-ai`. (Optional upstream win: migrating `@shayc/open-board-format` to `zod/v4-mini` would trim ~25 KB gz.)                                                                                             |
| `typescript@7.0.2`, `vite@8.4.1`, `@vitejs/plugin-react@6.3.1`, `oxc-transform-react@0.156.0`, `oxlint@1.96.0`, `oxlint-tsgolint@7.0.2009`, `oxfmt@0.81.0`, `vitest@5.1.2`, `@playwright/test@1.65.2`, `axe-core@4.14.1`, `magicast@0.5.5`, `@unplugin-pwa/vite@0.0.12` | **Retain (with upgrade discipline)** | Every devDep is verified active (`magicast` required by `@vite-pwa/workbox-build`'s `generateSW`; `oxc-transform-react` required by native React Compiler). Keep exact pin on `@unplugin-pwa/vite@0.0.12` until 1.0, and always pair `oxc-transform-react` updates with `@vitejs/plugin-react` (peer window `>=0.152.0 <0.157.0`).                                          |
| `project.inlang/settings.json` jsDelivr CDN plugin URLs                                                                                                                                                                                                                 | **Replace** (`L4-01`)                | Unverified network-first remote JS execution during `npm ci`/build; breaks offline builds.                                                                                                                                                                                                                                                                                  |
| `@emotion/cache`, `stylis` (undeclared phantom deps)                                                                                                                                                                                                                    | **Reconfigure** (`L4-03`)            | Directly imported without `package.json` declaration; also causes duplicate `stylis` (`4.2.0` + `4.4.0`) in production bundle.                                                                                                                                                                                                                                              |

---

## Detailed Findings

### L4-01 — Unverified remote JS plugins loaded network-first from `cdn.jsdelivr.net` during install and build

- **Lane:** Lane 4 (Dependencies, tooling & technology choices) — _Cross-references: L9-01, L10-01_
- **Affected scope:** `project.inlang/settings.json`, `package.json` (`prepare`, `paraglide:compile`, `build`), CI and Netlify builds.
- **Source locations:** `project.inlang/settings.json:41-44`; `package.json:10, 14, 20`; verified in `node_modules/@inlang/sdk/dist/project/createCatalogLoader.js:345-398` and `directoryPlugins.js:28-65`.
- **Evidence & explanation:** `Verified`. `project.inlang/settings.json:41-44` loads `@inlang/plugin-message-format@4.4.3` and `@inlang/plugin-m-function-matcher@2.2.12` from `https://cdn.jsdelivr.net/npm/...`. Direct inspection of `@inlang/sdk`'s `createCatalogLoader.js:352, 389-391` confirms:
  1. It fetches remote JS **network-first** on every `npm ci` (`prepare`), `npm run build`, and `npm run dev`.
  2. It performs **no SRI/integrity verification** before executing fetched code in Node via `await import("data:text/javascript;base64," + btoa(text))`.
  3. It does **not** check `response.ok` — a non-2xx error page from jsDelivr is written to `project.inlang/cache/` and executed instead of falling back.
  4. Because `project.inlang/cache/` is gitignored (`.gitignore:23`), fresh clones, CI jobs, and Netlify deploys fail completely if jsDelivr is unreachable or blocked.
  5. `plugin-m-function-matcher` is IDE-only metadata for Sherlock, yet is fetched and dynamically executed in every CI/production build.
- **Root cause:** Default Inlang template uses CDN module URLs for browser-editor compatibility rather than npm-locked local dependencies.
- **High-consequence:** Yes (build-time supply chain executing unverified remote JS that generates production `src/paraglide/` code, plus build availability).
- **Should this be fixed?** Yes.
- **Action:** Replace
- **Target state:** Install `@inlang/plugin-message-format@4.4.3` (and `@inlang/plugin-m-function-matcher@2.2.12` if retaining Sherlock) as pinned `devDependencies` (SHA-512 integrity-locked in `package-lock.json`) and point `project.inlang/settings.json:modules` to `./node_modules/@inlang/plugin-message-format/dist/index.js` (natively supported by `@inlang/sdk`'s `importLocalPlugins` at `directoryPlugins.js:28-65`).
- **Alternatives & trade-offs:** Browser-based Fink web editor requires `https://` URLs; if the maintainer only edits JSON locally / in VS Code, local paths have zero downside. Verify Sherlock VS Code extension compatibility with `./node_modules/...` for `plugin-m-function-matcher` before switching the second entry.
- **Impact:** Eliminates unverified remote code execution on every install/build and makes builds 100% offline-reproducible.
- **Blast radius:** Cross-cutting (build pipeline + `package.json` / `package-lock.json` — requires maintainer approval).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P1
- **Dependencies & prerequisites:** Maintainer approval for `package.json` / `package-lock.json` change; verify Sherlock VS Code extension with local plugin path.
- **Required verification before implementation:** Delete `project.inlang/cache/`, disconnect network (or block `cdn.jsdelivr.net`), run `npm run paraglide:compile && npm run build`, and diff generated `src/paraglide/` against current output to confirm byte-identical compilation.
- **Success criteria:** Clean offline `npm run build` succeeds with zero network requests to `cdn.jsdelivr.net`; generated `src/paraglide/` matches existing output.
- **Adversarial review status:** **Confirmed** (`createCatalogLoader.js` and `directoryPlugins.js` directly inspected).

---

### L4-02 — Rolldown `codeSplitting.groups` (`shayc`) swallows `zod` and `fflate`, defeating PWA cache isolation

- **Lane:** Lane 4 (Dependencies, tooling & technology choices) — _Cross-references: L8-01_
- **Affected scope:** `vite.config.ts` (`build.rolldownOptions.output.codeSplitting.groups`), PWA precache stability.
- **Source locations:** `vite.config.ts:122-138`; verified in `dist/assets/shayc-C8zWEj8v.js` and `node_modules/rolldown/dist/shared/define-config-8qWQAt7e.d.mts:1207-1209`.
- **Evidence & explanation:** `Verified`. Commit `599f9db4` introduced the `shayc` chunk group (`priority: 20`) so frequent bumps to pre-1.0 `@shayc/react-built-in-ai` would not invalidate `zod`, `react-router`, or `idb` in users' PWA precaches. However, Rolldown's `includeDependenciesRecursively` defaults to `true`, so `shayc` (`priority: 20` > `vendor` `priority: 10`) recursively swallowed `zod` (**88.66 KB raw / 24.87 KB gz**) and `fflate` (**15.16 KB raw / 7.04 KB gz**), turning `shayc-C8zWEj8v.js` into **124.3 KB raw / 38.7 KB gz** (84% third-party deps, only ~6.3 KB gz `@shayc/*`). Every bump to `@shayc/react-built-in-ai` re-downloads `zod` + `fflate` for all users.
- **Root cause:** Unaware of Rolldown's `includeDependenciesRecursively: true` default on manual chunk groups.
- **High-consequence:** No.
- **Should this be fixed?** Yes — 1-line config fix (or coordinate with `L8-01` lazy-loading of import/export).
- **Action:** Reconfigure
- **Target state:** Set `includeDependenciesRecursively: false` on the `shayc` group (safe because `zod`/`fflate` never import `@shayc/*`) — or better, pair with `L8-01` dynamic `import()` for `board-file-import` and `board-set-export` so `zod` + `fflate` + `@shayc/open-board-format` split into an async chunk off the critical boot path entirely.
- **Alternatives & trade-offs:** Just adding `includeDependenciesRecursively: false` is a zero-risk 1-line fix; pairing with `L8-01` yields both cache isolation and ~130 KB raw cold-start reduction.
- **Impact:** Drops `shayc` chunk from ~38.7 KB gz to ~6.3 KB gz; stops unnecessary SW cache invalidation on `@shayc/*` bumps.
- **Blast radius:** Local (`vite.config.ts` — requires maintainer approval).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Maintainer approval for `vite.config.ts`; coordinate with `L8-01`.
- **Required verification before implementation:** Run `npm run build` and `npm run test:pwa`, inspect `dist/assets/` chunk contents to verify `zod` and `fflate` are excluded from `shayc-*.js`.
- **Success criteria:** `shayc-*.js` contains only `@shayc/*` code (~6 KB gz); PWA E2E passes.
- **Adversarial review status:** **Confirmed** (measured exact byte shares in `dist/assets/shayc-C8zWEj8v.js`).

---

### L4-03 — Undeclared phantom direct dependencies (`@emotion/cache`, `stylis`) and duplicate `stylis` bundled in production

- **Lane:** Lane 4 (Dependencies, tooling & technology choices) — _Cross-references: L3_
- **Affected scope:** `package.json`, `package-lock.json`, `src/shared/theme/directional-theme-provider.tsx`, `vite.config.ts`, `dist/assets/mui-*.js`.
- **Source locations:** `src/shared/theme/directional-theme-provider.tsx:1, 6`; `vite.config.ts:109, 116`; `package.json:22-37, 45`; `package-lock.json` (`node_modules/stylis@4.4.0` and `node_modules/@emotion/cache/node_modules/stylis@4.2.0`).
- **Evidence & explanation:** `Verified`. `directional-theme-provider.tsx` directly imports `@emotion/cache` and `stylis`, `vite.config.ts` lists both in `optimizeDeps.include`, and `package.json` declares `@types/stylis@4.2.7`, yet neither `@emotion/cache` nor `stylis` is declared in `package.json` `dependencies`. Both currently resolve via npm transitive hoisting. Moreover, because `@emotion/cache@11.14.0` pins exact `stylis@4.2.0` while `@mui/stylis-plugin-rtl@9.6.0` resolves hoisted `stylis@4.4.0`, **both copies of `stylis`** are bundled into `dist/assets/mui-_NaijRBX.js` (duplicate prefixer code verified in bundle).
- **Root cause:** Direct imports added relying on transitive hoisting from `@emotion/react` / `@mui/stylis-plugin-rtl`.
- **High-consequence:** No.
- **Should this be fixed?** Yes (declare explicit deps; duplicate `stylis` is upstream `@emotion/cache@11.14.0`'s exact pin, so declaring `"@emotion/cache"` and `"stylis"` documents the dependency cleanly without forcing unsafe overrides).
- **Action:** Reconfigure
- **Target state:** Declare `@emotion/cache` and `stylis` explicitly in `package.json` `dependencies`. (Note: do _not_ force an npm `overrides` on `@emotion/cache`'s `stylis` unless verified compatible with Emotion's serialization; monitor upstream `@emotion/cache` for `4.x` range update.)
- **Alternatives & trade-offs:** Relying on npm hoisting works today under npm flat `node_modules`, but breaks under strict resolvers (`pnpm`, isolated mode) or if MUI changes transitive deps.
- **Impact:** Eliminates phantom dependency fragility.
- **Blast radius:** Local (`package.json`, `package-lock.json` — requires maintainer approval).
- **Effort:** S
- **Regression risk:** Low
- **Confidence:** High
- **Priority:** P2
- **Dependencies & prerequisites:** Maintainer approval for `package.json` change.
- **Required verification before implementation:** Run `npm run lint`, `npm test`, `npm run build`.
- **Success criteria:** Every direct import in `src/` and `vite.config.ts` is declared in `package.json`.
- **Adversarial review status:** **Confirmed** (lockfile entries and bundle duplicates verified).

---

## Compact P3 & Skip Summary Table

| ID        | Item                                                                                                                                         | Source                   | Action      | Priority | Adversarial Verdict & Rationale                                                                                                                                                                                                                                                                      |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ----------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L4-04** | `vite.config.ts:113` `"@mui/utils/*"` glob expands to **62** pre-bundled modules (61 unused) on every cold dev/Vitest run                    | `vite.config.ts:113`     | Reconfigure | P3       | **Downgraded** from Lane 4's "remove `@mui/utils` & inline `visuallyHidden`": `@mui/material` bundles `@mui/utils` transitively (0 prod byte savings). Simply narrow `"@mui/utils/*"` → `"@mui/utils/visuallyHidden"` (1 line) to get 100% of the Vitest cold-start win without duplicating MUI CSS. |
| **L4-05** | `engines.node >=24` permits odd-numbered Node 25 (rejected by `vitest@5.1.2`'s `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0`)                        | `package.json:64`        | Reconfigure | P3       | Align `engines.node` to `"^24.0.0 \|\| >=26.0.0"` (and optionally add `.node-version` = `24` matching CI/Netlify).                                                                                                                                                                                   |
| **L4-06** | Pre-1.0 / tight-peer-window tooling (`@unplugin-pwa/vite@0.0.12`, `oxc-transform-react@0.156.0`, `oxfmt@0.81.0`, `oxlint-tsgolint@7.0.2009`) | `package.json:46, 54-57` | Retain      | **Skip** | Well-mitigated by exact pin on `@unplugin-pwa/vite`, Playwright offline E2E, `panicThreshold: "all_errors"`, and paired updates. No replacement justified.                                                                                                                                           |

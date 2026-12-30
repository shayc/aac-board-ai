<div align="center">

# AAC Board AI

**Winner of the [Google Chrome Built-in AI Challenge 2025](https://developer.chrome.com/blog/ai-challenge-winners-2025) — Most Helpful Application**

**[Try AAC Board AI](https://aacboard.app)**

[![CI](https://github.com/shayc/aac-board-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/shayc/aac-board-ai/actions/workflows/ci.yml)

</div>

**AAC Board AI** is a free augmentative and alternative communication (AAC) app for people who cannot rely on speech, including some autistic people and those with cerebral palsy, ALS, or aphasia. Users select symbols to build messages and have them spoken aloud. The app runs in a browser, works offline, and requires no account.

On supported desktop browsers, the app uses the browser’s built-in, on-device AI models to proofread messages, suggest more complete phrasing, and translate board content. No API key or cloud AI service is required, and core communication works without AI.

![On Everyday 24, a user selects “want,” opens the Eat board, and selects “water.” They choose the suggestion “Could I please have some water?” and press Speak.](docs/demo.gif)

## From tiles to a sentence

```text
Selected tiles:  [ I ] → [ want ] → [ eat ] → [ water ]
Board message:   "I want water"
AI suggestion:   "Could I please have some water?"
```

Suggestions appear only where the browser’s built-in AI supports your device and language. An empty message offers three to start with. Selecting a suggestion replaces the message. To give the board more space, turn off **Show suggestions** in **Settings → Suggestions**.

## Core features

- Optional on-device AI suggestions and board translation
- [Everyday 24](public/boards/everyday-24.obz), a built-in set of 49 boards with a 24-tile home board
- Touch, keyboard navigation, and switch scanning with one or two switches
- Import [Open Board Format](https://www.openboardformat.org) files (`.obf` and `.obz`) from your device or a URL, and export board sets as `.obz` files
- 35 interface languages, including right-to-left layouts
- Installable PWA with offline communication

## Privacy

No accounts, backend, or tracking. Boards, settings, and the message being composed are stored on the device, so an unfinished message is still there when the app opens again. Once the whole message has been spoken, it is no longer kept, unless "Clear after speaking" is off. URL imports, remote media, and some online speech voices use the network.

## Limitations

Everyday 24 includes draft translations in all 35 interface languages. Check the wording with a fluent speaker before relying on a translated board. The spelling keyboard uses Latin letters.

Boards can be imported, stored, and exported, but not edited or synced across devices. To use custom boards, create them in any AAC tool that exports [Open Board Format](https://www.openboardformat.org) (`.obf` or `.obz`), then import them on each device. To back up a board set or move it to another device, export it from the library.

## Browser support

The app supports the current versions of Chrome, Edge, Firefox, and Safari ([Baseline Newly available](https://web.dev/baseline)). AI features need a supported desktop browser.

## Enable AI suggestions

To use AI suggestions on desktop, enable the following experimental flags for your browser:

**Google Chrome**

```text
chrome://flags/#proofreader-api
chrome://flags/#rewriter-api
```

**Microsoft Edge Canary or Dev**

Open `edge://flags`, search for `Proofreader API` and `Rewriter API`, and enable both flags.

Restart your browser to apply the changes. AI features need enough free disk space and memory to run on-device models, and AI suggestions appear only for languages those models support. See the API documentation for current requirements:

- **Google Chrome:** [Proofreader](https://developer.chrome.com/docs/ai/proofreader-api) · [Rewriter](https://developer.chrome.com/docs/ai/rewriter-api) · [Translator](https://developer.chrome.com/docs/ai/translator-api)
- **Microsoft Edge:** [Proofreader](https://learn.microsoft.com/en-us/microsoft-edge/web-platform/proofreader-api) · [Rewriter](https://learn.microsoft.com/en-us/microsoft-edge/web-platform/writing-assistance-apis) · [Translator](https://learn.microsoft.com/en-us/microsoft-edge/web-platform/translator-api)

## Develop locally

```bash
git clone https://github.com/shayc/aac-board-ai.git
cd aac-board-ai
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

To run tests in Chromium and WebKit, install Playwright with `npx playwright install --with-deps chromium webkit`, then run `npm test`.

## Release

Netlify builds a deploy preview for every pull request and publishes production from the `release` branch. Merging to `main` does not deploy.

To ship, bump the version in a pull request, tag the merged commit, and publish a GitHub release for the tag. The [Publish release](.github/workflows/publish-release.yml) workflow fast-forwards `release` to the tag, and Netlify deploys it. To roll back, publish an earlier deploy from the Netlify deploy list.

## Architecture

Built with React 19, TypeScript, Vite, and MUI.

- IndexedDB stores boards and assets; a service worker caches the app shell for offline use
- Behavior and accessibility tests run in Chromium and WebKit with Vitest and axe-core; Playwright verifies offline board loading in CI

The app uses [@shayc/open-board-format](https://github.com/shayc/open-board-format) to parse OBF/OBZ files and [@shayc/react-built-in-ai](https://github.com/shayc/react-built-in-ai) to manage browser AI availability and sessions.

See [docs/architecture.md](docs/architecture.md) for invariants, data ownership, and module boundaries.

## Read the code

Three short files show how a selected tile becomes part of a spoken message:

1. [`board-types.ts`](src/features/library/board-types.ts): the data. A `Board` is a grid of `BoardButton`s, the model both features share.
2. [`communication-board.tsx`](src/features/board/communication-board.tsx): the board screen. It wires message, suggestions, playback and navigation together, and its imports are a table of contents for `features/board/`.
3. [`tile-activation.ts`](src/features/board/tile/tile-activation.ts): what activating a tile does. It opens a linked board, adds to the message and plays it unless tiles are set to stay silent, or runs the tile's actions.

[`board-page.tsx`](src/app/routing/board-set/board-page.tsx) is where a stored board reaches that screen. The [glossary](docs/architecture.md#glossary) settles what board, board set, tile, symbol and message mean.

## Contributing

[Bug reports and feedback](https://github.com/shayc/aac-board-ai/issues) are welcome. The project has a single maintainer and limited capacity for code contributions.

## License

[MIT](LICENSE) © Shay Cojocaru

Everyday 24 by [AAC Board AI](https://aacboard.app) adapts [Quick Core 24](https://app.mycoughdrop.com/example/core-24) by [OpenAAC](https://www.openaac.org). It keeps the original grid positions and adds Everyday Symbols, a new color palette, revised titles and multilingual labels. The original board set, adaptation and symbols are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

App icons are [Material Symbols](https://fonts.google.com/icons) by Google, licensed under [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).

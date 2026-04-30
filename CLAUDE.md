# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install          # Install dependencies
npm run dev          # Dev mode: sets isDev=true, builds, launches Firefox with hot-reload
npm run build        # Production build: sets isDev=false, bundles TS+CSS, creates ZIP in web-ext-artifacts/
npm run build:ts     # TypeScript bundle only (esbuild: script.ts → script.js, background.ts → background.js)
npm run build:css    # Tailwind compile only (src/style.css → style.css)
npm run watch:css    # CSS watch mode
npm run typecheck    # Type-check without emitting (tsc --noEmit)
```

**License key for testing premium features:** `DEV-KEY`

There is no test suite. Type-check with `npm run typecheck` to catch errors.

## Releasing a new version

When asked to compile/release a new version, **always** bump the version AND produce both ZIPs (extension + source) — Firefox AMO submission requires both. Steps in order:

1. **Determine version bump** (ask if not specified): Major / Minor / Bug fix → update `"version"` in both `manifest.json` and `package.json`, and `WHATS_NEW_VERSION` in `js/ui/WhatsNew.ts`.
2. **Update What's New** — edit `html/components/modals/whats-new-modal.html`: update the version label and replace feature entries with what changed in this release (keep previous notable features below new ones).
3. **Type-check** — `npm run typecheck` must pass with 0 errors before building.
4. **Build extension ZIP** — `npm run build` produces the signed extension ZIP in `web-ext-artifacts/` (the artifact uploaded to AMO).
5. **Build source ZIP** — required by Firefox AMO for review. Zip the repo excluding `node_modules/`, `web-ext-artifacts/`, and `.git/`: `zip -r web-ext-artifacts/kura-source-<version>.zip . --exclude "node_modules/*" --exclude "web-ext-artifacts/*" --exclude ".git/*"`.
6. **Short description** — write a concise English release note (2–4 bullet points) summarising what changed.

**AMO linter rule:** never assign to `innerHTML` directly — always use the `setHTML()` helper from `js/utils/domUtils.ts`, which uses DOMParser + `replaceChildren` to satisfy the Firefox Add-on linter.

## Architecture

Kura is a Firefox extension (Manifest V3) that replaces the new tab page. It has two entry points:

- **`script.ts`** → bundled to `script.js`: drives `newtab.html`, the main UI
- **`background.ts`** → bundled to `background.js`: service worker handling the toolbar button (quick-save current tab) and context menus

### State Management

`js/state/store.ts` holds a mutable singleton `store` object. All mutations go through exported setter functions (`setLinks`, `updateSettings`, `setCurrentPath`, etc.). UI re-renders are triggered by dispatching a `render-required` custom DOM event; `scheduleRender()` batches these through `requestAnimationFrame`. Saves are debounced via `scheduleSave()` (100ms).

The store maintains two Maps for O(1) lookups: `itemIndex` (id → item) and `parentIndex` (id → parentFolderId). Call `rebuildIndex()` after bulk link mutations.

### Data Model

Links are a recursive tree of `LinkItem = Link | Folder` (see `js/types/index.ts`). Folders can be nested arbitrarily and can be marked `isPrivate` (zero-knowledge AES-GCM encryption via PBKDF2 key derivation — see `js/services/crypto.ts`). The tree is stored in `browser.storage.local` under the key `"links"`, with a `localStorage` fallback.

Workspaces wrap independent link trees; `store.links` always mirrors the active workspace's links.

### Rendering Pipeline

`script.ts` (DOMContentLoaded):
1. Load settings + links from storage
2. Fetch and inject HTML component fragments (`html/components/**/*.html`) into placeholder `div` containers
3. `applySettings()` — apply theme/background/CSS vars
4. `render()` → `renderBreadcrumbs()` + `renderMainContent()` (generates the folder/link grid)
5. `setupEventListeners()` — delegates all click/keyboard events
6. Init widgets (weather, quote, IP, timezone, world clock), edit mode, private unlock, drag

### Module Layout

| Path | Responsibility |
|------|---------------|
| `js/state/store.ts` | Singleton state, index cache, workspace management |
| `js/types/index.ts` | All TypeScript interfaces and types |
| `js/services/storage.ts` | Load/save links & settings to `browser.storage.local` + localStorage |
| `js/services/sync.ts` | GitHub Gist sync + auto-backup (Premium) |
| `js/services/crypto.ts` | Zero-knowledge encryption for private folders |
| `js/services/license.ts` | Premium license validation |
| `js/components/` | Pure rendering: `Grid`, `MainContent`, `Breadcrumbs`, `WorldClock`, `TopSites`, `Workspaces` |
| `js/ui/` | Interactive UI controllers: `Settings`, `Modal`, `ContextMenu`, `EditMode`, `PrivateUnlock`, widgets |
| `js/ui/settings/` | Settings panel split into renderers (clock, weather, language, presets, quickSave) and initializers |
| `js/actions/linkActions.ts` | CRUD operations on the link tree (add, edit, delete, move, reorder) |
| `js/i18n/i18n.ts` | `t(key)` translation helper; supported languages: `en`, `fr` |
| `js/data/links/` | Demo/seed data used in dev mode via the "Populate App" button |
| `html/components/` | HTML fragments fetched at runtime (modals, settings panel, onboarding overlay) |

### `isDev` Flag

`js/config.ts` is **overwritten** by the `dev` and `build` npm scripts — never edit it manually. In dev mode, a "Populate App" button (loads demo data from `js/data/links/`) and a "Seed Browser" button appear in the header.

### Background Script

`background.ts` is intentionally minimal and does not import from `js/` (it runs in an isolated service worker context). It duplicates the minimal types it needs inline.

### External APIs

- Background images: Pexels (photos + videos), Unsplash (scraped collection URLs)
- Weather: Open-Meteo (forecast) + Open-Meteo Geocoding
- IP info: ip-api.com
- Quotes: ZenQuotes (`/api/today`) fetched daily, cached in localStorage, falls back to built-in collection
- AI classification: OpenRouter (user-supplied API key, configured in Settings → AI)
- Video backgrounds: Pexels collection `uprzkvq`, rotates every 2 hours

# Kura — Link Manager

A Firefox extension that replaces the new tab page with a fast, beautiful link manager and dashboard.

---

## Features

- **New tab dashboard** — folders, sub-folders, drag & drop reordering (Edit Mode)
- **One-click save** — toolbar button saves the current page directly to Kura (icon turns green when the page is already saved)
- **Widgets** — Weather (Open-Meteo), World Clock, Daily Quote, IP / Speedtest
- **Backgrounds** — video loops (Pexels), Unsplash photos, preset gradients, auto-rotation
- **Private folders** — zero-knowledge AES-GCM encryption (password never stored)
- **Workspaces** — separate link trees per context
- **Sync** — GitHub Gist backup/restore (Premium)
- **Bookmark import** — import existing browser bookmarks

---

## Prerequisites

- Node.js ≥ 18
- Firefox ≥ 140

---

## Install

```bash
npm install
```

---

## Commands

| Command | Description |
|---|---|
| `npm run dev` | Build in dev mode + launch Firefox with the extension loaded |
| `npm run build` | Production build → ZIP in `web-ext-artifacts/` |
| `npm run build:ts` | TypeScript bundle only (esbuild) |
| `npm run build:css` | Tailwind compile only |
| `npm run watch:css` | Tailwind watch mode |
| `npm run typecheck` | Type-check without emitting |

---

## Test locally (Firefox)

### Option A — `npm run dev` (recommended)

Launches a dedicated Firefox instance with the extension pre-loaded and live-reloads on file changes.

```bash
npm run dev
```

Open a new tab to see Kura. Any TypeScript or CSS change requires re-running `build:ts` / `build:css` — the `dev` command does not watch `.ts` files, only reloads when built files change.

For a full watch loop, run in two terminals:

```bash
# Terminal 1 — CSS
npm run watch:css

# Terminal 2 — TS + Firefox reload
npx web-ext run --target=firefox-desktop --start-url about:newtab
```

Then rebuild the TS manually after each change:

```bash
npm run build:ts
```

### Option B — Load a temporary add-on manually

1. Run `npm run build` to generate `script.js`, `background.js`, and `style.css`
2. Open Firefox → `about:debugging` → **This Firefox** → **Load Temporary Add-on**
3. Select `manifest.json` in this directory

The extension stays loaded until Firefox is closed. Reload it from `about:debugging` after each rebuild.

### Option C — Install the ZIP (production)

1. `npm run build` — creates `web-ext-artifacts/kura_-_link_manager-x.x.x.zip`
2. `about:addons` → gear icon → **Install Add-on From File** → select the ZIP

---

## Dev mode extras

When running with `npm run dev` (`isDev = true`), two extra buttons appear in the header:

- **Populate App** — fills the dashboard with demo links (overwrites existing data)
- **Seed Browser** — creates dummy bookmarks in your Firefox profile

**Premium license key for local testing:** `DEV-KEY`

> `js/config.ts` is auto-overwritten by the `dev` and `build` scripts. Do not edit it manually.

---

## Project structure

```
script.ts          # Main entry point (newtab page)
background.ts      # Service worker (toolbar button, context menus, dynamic icon)
src/style.css      # Tailwind CSS source → compiled to style.css
newtab.html        # New tab HTML shell
manifest.json      # Extension manifest (v3)
js/
  state/           # Singleton store + O(1) index cache
  services/        # Storage, sync, crypto, weather, background rotation…
  components/      # Pure rendering (Grid, Breadcrumbs, WorldClock…)
  ui/              # Interactive controllers (Settings, Modal, ContextMenu, widgets…)
  actions/         # CRUD on the link tree
  i18n/            # t() translation helper (en / fr)
  types/           # All TypeScript interfaces
  data/links/      # Demo data (dev mode only)
html/components/   # HTML fragments loaded at runtime (modals, settings panel…)
```

---

## Tech stack

- **TypeScript** — bundled with esbuild (no framework)
- **Tailwind CSS v3**
- **web-ext** — Firefox extension tooling
- **Open-Meteo** — weather & geocoding API (no key required)
- **Pexels / Unsplash** — background images and videos

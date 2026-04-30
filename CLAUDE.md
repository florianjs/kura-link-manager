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
2. **Update What's New** — edit `html/components/modals/whats-new-modal.html`: update the version label and prepend new feature entries (keep previous notable features below the new ones).
3. **Type-check** — `npm run typecheck` must pass with 0 errors before building. If `@types/chrome` is missing, run `npm install` first.
4. **Build extension ZIP** — `npm run build` produces the signed extension ZIP in `web-ext-artifacts/` (the artifact uploaded to AMO).
5. **Build source ZIP** — required by Firefox AMO for review. Must include `js/config/secrets.ts` so reviewers can rebuild, must exclude git/editor/build dirs:
   ```bash
   zip -r web-ext-artifacts/kura-source-<version>.zip . \
     --exclude "node_modules/*" --exclude "web-ext-artifacts/*" \
     --exclude ".git/*" --exclude ".claude/*" --exclude ".ignore/*" \
     --exclude ".DS_Store" --exclude "**/.DS_Store"
   ```
6. **Short description** — write a concise English release note (2–4 bullet points) summarising what changed.
7. **Tag + GitHub release** — see "Git workflow & releasing on GitHub" below. Always cut the tag *after* both ZIPs build successfully so the release assets match the tagged commit.

**AMO linter rule:** never assign to `innerHTML` directly — always use the `setHTML()` helper from `js/utils/domUtils.ts`, which uses DOMParser + `replaceChildren` to satisfy the Firefox Add-on linter.

## Git workflow & releasing on GitHub

**Repo:** https://github.com/florianjs/kura-link-manager (public, default branch `main`).

### What MUST stay out of git

These paths are gitignored — never commit, never `git add -f`:

- `js/config/secrets.ts` — contains the real Pexels API key. Template is `js/config/secrets.example.ts` (committed).
- `script.js`, `style.css`, `background.js` — bundle outputs, contain inlined secrets.
- `web-ext-artifacts/`, `release/`, `*.zip`, `*.xpi` — release artifacts (attach via `gh release create` instead).
- `node_modules/`, `.DS_Store`, `.vscode/`, `.idea/`, `*.swp`.
- `.claude/` — local Claude Code settings.
- `.ignore/` — internal docs / scratch (formerly `documentation/`); never push.

Before the first push of any session, run `git check-ignore .ignore/ .claude/ js/config/secrets.ts script.js style.css background.js node_modules/ web-ext-artifacts/` and confirm every path echoes back. Then `git ls-files --others --exclude-standard | xargs grep -l <known-key-fragment>` to be sure the Pexels key isn't sitting in a tracked file. If anything leaks, fix `.gitignore` *before* committing — never rely on a follow-up "remove the secret" commit (the value remains in history).

### Routine commit + push

```bash
git add <specific files>          # avoid `git add -A`; review what gets staged
git commit -m "<conventional message>"
git push origin main
```

Co-author the commit when work is done with Claude:
```
Co-Authored-By: Claude <noreply@anthropic.com>
```

### Tagging + publishing a release

After step 6 of the release flow, the working tree should be clean and both ZIPs should sit in `web-ext-artifacts/`. Then:

```bash
# 1. Commit the version bump if not already done
git add manifest.json package.json js/ui/WhatsNew.ts html/components/modals/whats-new-modal.html
git commit -m "Release 1.x.y"
git push origin main

# 2. Annotated tag matching the version
git tag -a v1.x.y -m "Kura 1.x.y"
git push origin v1.x.y

# 3. GitHub release with both ZIPs attached
gh release create v1.x.y \
  web-ext-artifacts/kura_-_link_manager-1.x.y.zip \
  web-ext-artifacts/kura-source-1.x.y.zip \
  --title "Kura 1.x.y" \
  --notes "<release notes — same bullets as the AMO description>"
```

Conventions:
- Tag format is `v<semver>` (lowercase `v`, no spaces). The version inside it must match `manifest.json` exactly.
- Always attach **both** ZIPs to the GitHub release: the extension build (`kura_-_link_manager-<version>.zip`) and the source bundle (`kura-source-<version>.zip`). They are separate uploads on AMO too, and users / reviewers fetch them from the GitHub release page.
- Release notes on GitHub should mirror the What's New modal entries plus a short "Building from source" snippet pointing at `cp js/config/secrets.example.ts js/config/secrets.ts && npm install && npm run build`.
- Never `git push --force` to `main` and never force-push a tag that has already been published — cut a new patch version instead.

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

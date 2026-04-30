# Build Instructions for Mozilla Reviewers — Kura 1.2.0

## Build tools used

| Tool | Purpose | Version |
|------|---------|---------|
| **esbuild** | Bundles TypeScript → `script.js` / `background.js` | ^0.27.0 |
| **Tailwind CSS** | Compiles `src/style.css` → `style.css` | ^3.4.1 |
| **TypeScript** | Type checking only (no separate transpile step) | ^5.7.2 |
| **web-ext** | Packages the final `.zip` | ^9.2.0 |

No code is obfuscated or minified. esbuild outputs readable, non-minified ESM.

## Requirements

- **Node.js** v18 or later (tested with v24)
- **npm** v9 or later

## Reproduce the build

```bash
# 1. Install dependencies
npm install

# 2. Production build
npm run build
```

`npm run build` does exactly this, in order:

1. Writes `export const isDev = false;` to `js/config.ts` (disables dev-only buttons)
2. `esbuild script.ts --bundle --outfile=script.js --format=esm`
3. `esbuild background.ts --bundle --outfile=background.js --format=esm`
4. `tailwindcss -i ./src/style.css -o ./style.css`
5. `web-ext build` → `web-ext-artifacts/kura_-_link_manager-1.2.0.zip`

## Source → built file mapping

| Built file | Source |
|-----------|--------|
| `script.js` | `script.ts` + everything under `js/` |
| `background.js` | `background.ts` (self-contained, no shared imports) |
| `style.css` | `src/style.css` (Tailwind input file) |
| HTML fragments | `html/components/**/*.html` — included verbatim, no build step |

## Source structure

```
├── script.ts              # Main entry point → script.js
├── background.ts          # Service worker → background.js
├── src/style.css          # Tailwind source → style.css
├── js/
│   ├── components/        # Rendering: Grid, MainContent, Breadcrumbs…
│   ├── ui/                # Interactive controllers: Settings, Modal, Widgets…
│   ├── ui/settings/       # Settings renderers and initializers
│   ├── services/          # Storage, background images, weather, crypto…
│   ├── state/store.ts     # Singleton state
│   ├── actions/           # Link CRUD
│   ├── utils/             # DOM helpers (setHTML via DOMParser)
│   └── i18n/              # Translation helper
├── html/components/       # HTML fragments loaded at runtime via fetch()
└── newtab.html            # Main page
```

## License key for testing premium features

Use `DEV-KEY` to unlock premium features during review.

## Development mode

```bash
npm run dev   # isDev=true, hot-reload in Firefox
```

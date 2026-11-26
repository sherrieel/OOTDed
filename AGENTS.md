# OOTDed

Secondhand fashion marketplace through outfit sharing. Standalone React + Vite + TypeScript app
(no Figma Make dependency). See README.md for setup, scripts and roadmap.

## Commands

- `pnpm dev`: dev server on http://localhost:5173 (`PORT` overrides)
- `pnpm build`: type-check + production build into `dist/` (`BASE_PATH` sets a sub-path)
- `pnpm typecheck`: `tsc --noEmit`
- `pnpm test`: Playwright end-to-end tests (builds and serves on ports 4310/4311)

## Project structure

- `src/main.tsx`: entry point; imports `polish.css` and `index.css`, mounts `App`
- `src/App.tsx`: screen switcher + bottom navigation, driven by `src/router.ts` (hash routes)
- `src/store.tsx`: all app state in one React context, persisted to `localStorage`
- `src/data.ts`: seed outfits/items, `assetUrl()` / `photoUrl()` helpers
- `src/search.ts`, `src/sell.ts`, `src/commerce.ts`, `src/sales.ts`: domain logic
- `src/pages/*`, `src/components/*`: screens and shared UI
- `public/assets/`: bundled photos and icons (plain git files, not LFS)
- `tests/e2e/`: Playwright tests

## Conventions

- Preserve the existing visual design. Styling is hand-written CSS in `src/*.css`; Tailwind v4
  is imported in `src/index.css` and available for new utility classes. Put global element
  styles inside `@layer base { ... }` so utilities still apply.
- Fonts are self-hosted from `@fontsource-variable` in `src/index.css`. The family names
  (`"DM Sans:Regular"`, `"DM Sans:Medium"`, `"DM Sans:SemiBold"`, `"Bodoni Moda:Regular"`) are
  referenced throughout the CSS; keep them.
- Never hard-code `/assets/...`: use `assetUrl(file)` from `src/data.ts` (or
  `import.meta.env.BASE_URL`) so the app works under a sub-path.
- Checkout, payments, orders and sales are simulated and must stay clearly labelled as such.

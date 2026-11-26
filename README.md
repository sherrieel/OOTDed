# OOTDed

A secondhand fashion marketplace through outfit sharing. Sellers post a photo of a whole outfit,
tag each piece in it, and every tagged piece becomes a listing that shoppers can buy on its own.

SI 535 final project. This is a standalone React + Vite web app. It started as a Figma Make
prototype but no longer depends on Figma in any way.

> **Project status: Phase 0 (standalone frontend).** All data is currently stored in the
> browser's `localStorage`. Supabase (database, authentication and image storage) is added in
> later phases; see [Roadmap](#roadmap).

## Tech stack

| Area         | Technology                                                         |
| ------------ | ------------------------------------------------------------------ |
| UI           | React 19, TypeScript (strict)                                      |
| Build / dev  | Vite 8                                                             |
| Styling      | Hand-written CSS in `src/*.css`, with Tailwind CSS v4 available    |
| Fonts        | DM Sans and Bodoni Moda, self-hosted via `@fontsource-variable`    |
| Routing      | Small hash router (`src/router.ts`), e.g. `#/outfit/sofia`         |
| State        | React context (`src/store.tsx`), persisted to `localStorage`       |
| Tests        | Playwright end-to-end tests (`tests/e2e`)                          |

## Prerequisites

- **Node.js 20.19 or newer** (Node 22 LTS recommended). Check with `node -v`.
- **pnpm 10**. If you don't have it, enable it through Corepack, which ships with Node:

```bash
corepack enable pnpm
```

## Getting started

Clone the repository and install dependencies:

```bash
git clone https://github.com/sherrieel/OOTDed.git
```

```bash
cd OOTDed
```

```bash
pnpm install
```

Start the development server (hot reload included):

```bash
pnpm dev
```

Then open <http://localhost:5173>. To use a different port, set `PORT`, e.g. `PORT=3000 pnpm dev`.

## Scripts

| Command          | What it does                                                         |
| ---------------- | -------------------------------------------------------------------- |
| `pnpm dev`       | Start the Vite dev server on port 5173                               |
| `pnpm build`     | Type-check, then build the production site into `dist/`              |
| `pnpm preview`   | Serve the production build from `dist/` on port 4173                 |
| `pnpm typecheck` | Run the TypeScript compiler without emitting files                   |
| `pnpm test`      | Build the app and run the Playwright end-to-end tests                |
| `pnpm format`    | Format the code with oxfmt                                           |

## Running the tests

The functional tests use Playwright with Chromium. The first time on a new machine, download the
browser:

```bash
pnpm exec playwright install chromium
```

Then run the suite:

```bash
pnpm test
```

The tests build the app and serve it on ports 4310 and 4311, so they don't clash with
`pnpm dev` or `pnpm preview`. They check that:

- every main screen renders with no console errors and no requests to third-party hosts;
- bundled photos and the brand fonts load from the app itself;
- the app works when hosted under a sub-path (`BASE_PATH=/ootded/`);
- the core flows work: browsing looks, search and filters, saving a look, editing the profile,
  starting the sell flow, and the clearly labelled simulated checkout.

## Deploying

`pnpm build` produces a static site in `dist/` that any static host can serve (Netlify, Vercel,
GitHub Pages, etc.). Routing uses URL hashes, so no server rewrite rules are needed.

If the site is served from a sub-path rather than the domain root (for example GitHub Pages at
`https://<user>.github.io/OOTDed/`), set `BASE_PATH` when building:

```bash
BASE_PATH=/OOTDed/ pnpm build
```

## Project structure

```text
index.html            HTML shell
vite.config.ts        Vite config (React + Tailwind plugins, "@" alias for src/, BASE_PATH)
playwright.config.ts  End-to-end test config
public/
  favicon.png
  assets/             Bundled outfit photos and icons
src/
  main.tsx            Entry point
  App.tsx             Screen switcher and bottom navigation
  router.ts           Hash router
  store.tsx           App state (saved items, bag, listings, profile, ...) + localStorage
  data.ts             Seed outfits and items, asset URL helpers
  search.ts           Search, filters and sorting
  sell.ts             Listing draft, photo processing, validation
  commerce.ts         Bag, shipping and checkout helpers (simulated payments)
  sales.ts            Seller-side sales (simulated)
  pages/              One component per screen
  components/         Shared UI pieces
  *.css               Styles for each area of the app
tests/e2e/            Playwright tests
```

## What is real and what is simulated

| Feature                                   | Status today                                        |
| ----------------------------------------- | --------------------------------------------------- |
| Discover feed, outfit and product pages   | Working, using built-in sample data                 |
| Search, filters, sorting                  | Working, in the browser                             |
| Saved looks and items, moodboards         | Working, stored in this browser only                |
| Selling: photo upload, tagging, details   | Working, stored in this browser only                |
| Profile editing                           | Working, stored in this browser only                |
| User accounts and login                   | Not yet built (Phase 2)                             |
| "AI" piece detection when selling         | **Simulated**: preset tag positions + colour sampling |
| Checkout and payments                     | **Simulated** and labelled "Demo"; no card data is collected |
| Orders, sales and shipping tracking       | **Simulated**                                       |

Use **Profile → Settings → Reset prototype data** to clear everything stored in your browser.

## Roadmap

1. **Phase 0, standalone app (done):** removed Figma Make dependencies, self-hosted fonts,
   base-path-safe asset URLs, images stored directly in git, test suite.
2. **Phase 1, Supabase database:** tables for profiles, outfits, items, photos, saves and
   moodboards with row-level security; data-access layer behind the existing store.
3. **Phase 2, authentication:** sign-up, log-in and log-out with Supabase Auth; protected
   screens.
4. **Phase 3, listings and photo uploads:** listings and outfit photos stored in Supabase Storage.
5. **Phase 4, discovery and search** from the database.
6. **Phase 5, saved items and moodboards** per user.
7. **Phase 6, availability management:** sellers mark items available, reserved, sold or hidden.
8. **Phase 7, hardening and deployment.**

Checkout, payments and order management stay simulated and clearly labelled; they are outside
the MVP scope.

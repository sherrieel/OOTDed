# OOTDed

A secondhand fashion marketplace through outfit sharing. Sellers post a photo of a whole outfit,
tag each piece in it, and every tagged piece becomes a listing that shoppers can buy on its own.

**Live app: https://ootded.netlify.app** (best on a phone; on a computer it shows as a centred
phone-width column). SI 535 Vibe Coding final project.

## Overview and motivation

Secondhand shopping usually means scrolling through flat photos of single garments on a
hanger, which makes it hard to picture how a piece is actually worn. Meanwhile people already
share their "outfit of the day" (OOTD) on social media, but the clothes in those photos can't be
bought. OOTDed joins the two: the outfit photo *is* the storefront. Shoppers discover pieces
through real looks, see how they are styled, save looks and pieces into moodboards for an
occasion, and ask the seller to hold a piece; sellers get a simple way to resell the clothes
they have already photographed.

This is a standalone React + Vite web app backed by Supabase. It started as a Figma Make
prototype but no longer depends on Figma in any way.

## Core features

- **Accounts:** sign-up, log-in, log-out, sessions that survive reloads; guests can browse and
  search, while selling, saving and the profile ask them to log in.
- **Profiles:** display name, bio, ship-from city/state (ZIP kept private), profile photo.
- **Outfit sharing and listings:** a 6-step Sell flow uploads an outfit photo, tags each piece
  and publishes one listing per piece (price, size, condition, description, photos); share links.
- **Discovery:** For You feed ranked from your likes, saves and chosen styles; occasion feeds;
  search with filters and sorting.
- **Social:** likes with counts and comments on looks.
- **Saved looks, saved pieces and moodboards:** moodboards are editable collages; add saved
  looks, pieces and your own images, then move, resize, rotate, layer and recolour the
  background; autosaved and identical on every device.
- **Seller tools:** availability (Available / Reserved / Sold), edit or remove a listing,
  purchase requests that the seller accepts (piece becomes Reserved) or declines.
- **Simulated commerce:** bag, checkout, payment, orders and sales, clearly labelled as demo.

> **Project status: all six MVP features are in.** Accounts and profiles, listings with photo
> uploads, outfit sharing, discovery and search, saved items and moodboards, and seller
> availability management are stored in Supabase and protected by row-level security. Guests can
> browse and search; selling, saving and the profile need an account. Checkout, payments, orders
> and sales are simulated and labelled as such. See [Known limitations](#known-limitations).

## Tech stack

| Area         | Technology                                                         |
| ------------ | ------------------------------------------------------------------ |
| UI           | React 19, TypeScript (strict)                                      |
| Build / dev  | Vite 8                                                             |
| Styling      | Hand-written CSS in `src/*.css`, with Tailwind CSS v4 available    |
| Fonts        | DM Sans and Bodoni Moda, self-hosted via `@fontsource-variable`    |
| Routing      | Small hash router (`src/router.ts`), e.g. `#/outfit/sofia`         |
| Database     | Supabase (Postgres + row-level security) via `@supabase/supabase-js` |
| Accounts     | Supabase Auth (email + password), sessions kept in the browser     |
| State        | React context (`src/store.tsx`); personal data in `localStorage`   |
| Storage      | Supabase Storage (public `photos` bucket, per-user folders)        |
| Tests        | Playwright end-to-end tests (`tests/e2e`, `tests/supabase`)        |
| Hosting      | Netlify (static build, auto-deploys from GitHub)                   |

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

To run the production build locally instead:

```bash
pnpm build
```

```bash
pnpm preview
```

Then open <http://localhost:4173>.

Without Supabase settings the app runs on its bundled demo data, which is handy for working
offline: you are then always signed in as a local demo account (`@your.closet`). To use the
real database and real accounts, set up Supabase as described next.

## Supabase setup

1. Create a project at [supabase.com](https://supabase.com) (this project uses one named
   `OOTDed-SI535`).
2. In the dashboard, open **SQL Editor → New query**, paste the whole of
   `supabase/migrations/20261126000000_initial_schema.sql` and click **Run**. This creates the
   tables, the row-level security policies and the table privileges.
3. Open another new query, paste the whole of `supabase/seed.sql` and click **Run**. This loads
   the 12 demo sellers, 12 looks and 34 pieces. It is safe to run again: it resets the demo data.
4. Open another new query, paste the whole of
   `supabase/migrations/20261127000000_auth_profiles.sql` and click **Run**. This creates each new
   user's profile automatically at sign-up and makes usernames permanent.
5. **Turn off email confirmation** (this course project uses plain email-and-password accounts):
   **Authentication → Sign In / Providers → Email**, switch off **Confirm email**, **Save**.
   New accounts can then log in straight away. (If it is on, new users must click a link in a
   confirmation email, and Supabase's built-in email service only sends to members of your
   Supabase organization; the app handles that flow too.) Under **Authentication → URL
   Configuration**, set **Site URL** to the deployed site's address.
6. Open another new query, paste the whole of
   `supabase/migrations/20261128000000_photo_storage.sql` and click **Run**. This creates the
   public `photos` storage bucket (5 MB per file, JPEG/PNG/WebP) where each user can only upload
   or delete files in their own folder.
   Then run `supabase/migrations/20261130000000_photo_storage_select.sql` too: it lets users
   see their own files, which Storage requires before it will delete them (replacing a profile
   photo, cleaning up after a failed publish).
7. Open another new query, paste the whole of `supabase/migrations/20261129000000_social.sql`
   and click **Run**. This adds likes and comments (public to read, written only as yourself)
   and some activity from the demo sellers.
   Then run `supabase/migrations/20261201000000_requests_and_preferences.sql`: purchase requests
   (buyer asks, seller accepts or declines; readable only by the two of them, changed only
   through checked database functions) and private style preferences for the For You feed.
   Then run `supabase/migrations/20261202000000_moodboard_canvas.sql`: moodboards become
   collage canvases (one row per element with position, size, rotation and layer; a background
   colour per board; owner-only). Existing moodboard contents are copied onto the canvases.
8. Copy `.env.example` to `.env.local` and fill in the values from **Project Settings → API**:

   ```bash
   cp .env.example .env.local
   ```

   ```text
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

9. Restart `pnpm dev`. The feed now loads from the database and you can create an account.

**Environment variables.** All are read at build time by Vite (so they end up in the public
JavaScript). Set them in `.env.local` for local work and in Netlify's environment variables for
the deployed site. No other API keys or paid services are needed.

| Variable | Required | What it is |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | For the real database | Project URL from **Project Settings → API** |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | For the real database | The **publishable** key (`sb_publishable_...`), public by design |
| `VITE_DEMO_EMAIL`, `VITE_DEMO_PASSWORD` | No | Shared demo account button on the log-in screen (see below) |
| `E2E_USER_A_EMAIL`, `E2E_USER_B_EMAIL`, `E2E_PASSWORD` | No | Only for the optional two-account tests; `.env.local` only, never Netlify |
| `PORT`, `BASE_PATH` | No | Dev-server port; sub-path for the production build |

Leave the two Supabase variables empty to run on the bundled demo data.

**Demo account for instructors (optional).** Sign up in the app once with a demo-only email
and password (for example username `demo`). Then add `VITE_DEMO_EMAIL` and
`VITE_DEMO_PASSWORD` to Netlify's environment variables (or `.env.local`) and redeploy: the
log-in screen shows **Explore with the demo account**. These values end up in the public
JavaScript, so use a password you use nowhere else. Anyone using the button shares the same
account and can change its data.

**About the keys.** The publishable key is public by design: it is built into the JavaScript
that every visitor downloads, and what it can do is limited by the row-level security policies.
`.env.local` is still git-ignored so each developer can point at their own project. Never put
the **secret** key (`sb_secret_...` / `service_role`) or the database password in a `VITE_`
variable, in the repository or in chat.

**Confirmation emails.** Supabase's built-in email service is meant for trying things out: it
can only send to the email addresses of members of your Supabase organization, and only a few
emails per hour. For classmates or testers to sign up with their own addresses, either add them
to the organization (**Organization settings → Team**) or connect an email provider under
**Authentication → Emails → SMTP Settings** (for example Resend, Postmark or SendGrid, which have
free tiers). The app shows a clear message when an address can't be emailed or the hourly limit
is reached.

**Accounts.**

- **Sign-up** asks for a username (3–30 lowercase letters, numbers, dots or underscores; shown as
  `@username` and permanent), an optional display name, an email and a password (8+ characters).
  A database trigger creates the public profile and the private profile row. With email
  confirmation off (this project), the new account is logged in straight away. With it on,
  the app shows **Check your inbox** (with **Resend email**). Opening the link on the same device logs the
  person straight in; opening it on another device confirms the address and the app asks them
  to log in. Expired or already-used links, and logging in before confirming (with a
  **Resend confirmation email** button), each get their own explanation.
- **Sessions** are kept in the browser and refreshed automatically, so you stay logged in across
  reloads until you choose **Profile → Settings → Log out**.
- **Guests** can browse looks, open products, search and filter. **Sell**, **Saved**,
  **Profile** and the save (bookmark) buttons show the log-in screen instead, and after logging
  in you return to where you were.
- **Profile → Settings** edits the display name, bio and ship-from address, saved to the database
  with **Save profile**. Shoppers see your city and state; the ZIP code is private. The profile
  photo is uploaded to Storage as soon as you pick it.
- **Moodboards are fashion collages, made canvas-first.** **Saved → Moodboards → + Create new
  moodboard**: name it and it opens as a blank canvas in the editor. **+ Add content** opens a
  picker with three tabs (**Saved Outfits**, **Saved Pieces**, **Upload Images**); select as
  many as you like across the tabs and add them in one go. New content lands straight, near the
  centre, slightly staggered: nothing is arranged for you. Drag to move, ↘ to resize, ↻ to
  rotate (touch or mouse; arrow keys nudge), **Forward / Backward** for layers, **Remove** takes
  it off the canvas only (it stays saved), **Background** offers curated swatches and a custom
  colour. **+ Add content** stays available the whole time. Every change saves automatically
  and the board looks the same on any device. Open a board to view it: looks and pieces link to
  their listings. "Add to moodboard" on a saved look or piece is still there as a shortcut.
- **Saved looks, saved pieces and moodboards** are stored in the database, so they follow the
  account to any device. New accounts start with four moodboards (Vacation, Graduation,
  Birthday, Everyday Style). Changes appear instantly; if one can't be saved, a message says so
  and the screen reloads your saves from the database.
- The bag and the simulated orders and sales stay in the browser, separately for each account.

**Listings and sharing.**

- **Sell** walks through photo, pieces, details, condition, price and preview. **Publish**
  uploads the outfit photo and any piece photos to the `photos` bucket (in the seller's own
  folder) and creates the look and one listing per tagged piece in the database. If anything
  fails, whatever was already created is removed again and the draft is kept, with a message
  explaining what went wrong.
- New looks appear at the top of **Discover**, in **Search**, and under **Profile → My Looks /
  Active Listings** for the seller, on every device. Sellers can't buy their own pieces.
- **Availability:** under **Profile → Active Listings**, each piece has a status menu:
  **Available**, **Reserved** (on hold for a buyer, can't be added to a bag) or **Sold**. The
  change is saved to the database and shown to every shopper. Pieces marked Sold move to a
  **Marked as sold** list, where they can be set back to Available.
- **Edit or remove a listing:** **Profile → Active Listings → Edit** changes a piece's title,
  brand, size, condition, prices, description, measurements, flaws and photos. **Remove this
  piece** deletes it (and the whole look, if it was the last piece), photos included.
- **Purchase requests:** on an available piece, **Request to buy** (with an optional message)
  asks the seller to hold it. Sellers answer under **Profile → Requests** with **Accept** (the
  piece becomes Reserved and other pending requests for it are declined) or **Decline**; buyers
  follow the status there and on the piece, and can cancel while it is pending. The accepted
  buyer can then complete the (simulated) checkout for the reserved piece; nobody else can. No
  payment is taken. Requests to the built-in demo sellers never get an answer.
- **For You** is ranked once per visit and keeps that order: saving, liking or adding to a
  moodboard never reshuffles the feed or moves the scroll position. New likes and saves count
  the next time the app is opened or the For You tab is tapped again. It ranks looks by a simple taste profile: styles picked under **Profile → Settings →
  Your styles**, plus the styles, occasions, categories and brands of looks you liked or saved
  and pieces you saved. With none of these yet it shows the newest looks.
- **Share this look** on any look opens the phone's share sheet, or copies a link to the look
  on computers. Anyone with the link can view and shop it, without an account.

**Database layout.** `profiles` (public seller profile) and `profile_private` (ship-from
address), `outfits` (a shared outfit photo) and `items` (each tagged piece, with price, size,
condition, description and an `available` / `reserved` / `sold` / `hidden` status),
`item_photos`, `saved_outfits`, `saved_items`, `boards` (with a background colour) and
`board_elements` (one row per collage element: position, size, rotation, layer), `outfit_likes`,
`outfit_comments` and `purchase_requests`; style preferences are a column of `profile_private`. (`board_outfits` and
`board_items` are legacy and no longer written.) Anyone can read the catalog, likes and
comments; only a piece's seller can change it; saves, moodboards and private profile data are
visible only to their owner; requests only to their buyer and seller. Checkout, payments,
orders and sales are simulated and have no tables.

**Changing the demo data.** Edit `src/data.ts`, then regenerate the seed and run it again in the
SQL Editor:

```bash
pnpm db:seed:generate
```

## Scripts

| Command          | What it does                                                         |
| ---------------- | -------------------------------------------------------------------- |
| `pnpm dev`       | Start the Vite dev server on port 5173                               |
| `pnpm build`     | Type-check, then build the production site into `dist/`              |
| `pnpm preview`   | Serve the production build from `dist/` on port 4173                 |
| `pnpm typecheck` | Run the TypeScript compiler without emitting files                   |
| `pnpm test`      | Build the app and run the Playwright end-to-end tests                |
| `pnpm db:seed:generate` | Regenerate `supabase/seed.sql` from `src/data.ts`             |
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

The tests build the app and serve it on ports 4310–4312, so they don't clash with `pnpm dev`
or `pnpm preview`. There are two groups:

- **`bundled`** (always runs, `tests/e2e`): builds with the Supabase variables blanked, then
  checks that every main screen renders with no console errors and no third-party requests,
  that photos and fonts load from the app itself, that the app works under a sub-path
  (`BASE_PATH=/ootded/`), and that the core flows work: browsing looks, search and filters,
  saving a look, editing the profile, starting the sell flow, and the clearly labelled
  simulated checkout.
- **`supabase`** (runs only when `.env.local` is set up, `tests/supabase`): builds against your
  project and checks:
  - the database catalog matches the bundled demo data field for field, the screens work on
    database data, and a retry screen appears if the database can't be reached;
  - anonymous visitors can read the catalog but cannot create, change or delete listings, change
    seller ratings, or read or write anyone's saves, moodboards or private details;
  - the account screens (guests being asked to log in, the sign-up and confirmation-link flows,
    with Supabase's email requests intercepted so no real emails are sent).

  Optional, skipped by default: account tests that log in with two real, confirmed test
  accounts (log-in/log-out, profile saving, and that one user can't read or change another's
  data). To run them, create two users in **Authentication → Users → Add user** with **Auto
  Confirm User** ticked, and add `E2E_USER_A_EMAIL`, `E2E_USER_B_EMAIL` and `E2E_PASSWORD` to
  `.env.local`.

## Deploying

`pnpm build` produces a static site in `dist/` that any static host can serve. Routing uses URL
hashes, so no server rewrite rules are needed.

**Netlify (used for this project's preview).** `netlify.toml` already sets the build command,
output folder and Node version. In Netlify: **Add new project → Import an existing project →
GitHub**, pick this repository and the branch to deploy, add the environment variables
`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, and deploy. Every push to that branch
redeploys automatically. Then add the site's address to Supabase under **Authentication → URL
Configuration → Redirect URLs** (`https://<your-site>.netlify.app/**`) so confirmation emails
link back to it.

**Sub-paths.** If the site is served from a sub-path rather than the domain root (for example
GitHub Pages at `https://<user>.github.io/OOTDed/`), set `BASE_PATH` when building:

```bash
BASE_PATH=/OOTDed/ pnpm build
```

## Project structure

```text
index.html            HTML shell
vite.config.ts        Vite config (React + Tailwind plugins, "@" alias for src/, BASE_PATH)
netlify.toml          Netlify build settings
playwright.config.ts  End-to-end test config
public/
  favicon.png
  assets/             Bundled outfit photos and icons
src/
  main.tsx            Entry point: loads the catalog, then renders the app
  App.tsx             Screen switcher, bottom navigation, log-in gates
  router.ts           Hash router
  auth.tsx            Accounts: Supabase Auth (or the offline demo account), log-in prompts
  store.tsx           App state; saves and moodboards sync with Supabase, the rest is per account
  data.ts             Bundled demo outfits/items (offline data + seed source), asset URL helpers
  lib/supabase.ts     Supabase client (null when not configured)
  api/catalog.ts      Loads the catalog from Supabase at startup
  api/catalogMapping.ts  Maps database rows onto the app's Outfit/Item types
  api/listings.ts     Publishes a look: photo uploads + outfit and item rows
  api/photos.ts       Uploads to the Supabase Storage "photos" bucket
  api/profile.ts      Loads and saves the signed-in user's profile and photo
  api/saves.ts        Saved looks and pieces, moodboards, seller status changes
  api/social.ts       Likes and comments
  api/requests.ts     Purchase requests (send, accept/decline, cancel)
  recommend.ts        For You ranking from likes, saves and style preferences
  board.ts            Moodboard canvas model (elements, swatches, layout helpers)
  components/BoardCanvas.tsx  The collage canvas: view, or drag/resize/rotate to edit
  pages/BoardPage.tsx One moodboard: view and edit, add sheet, background colours
  search.ts           Search, filters and sorting
  sell.ts             Listing draft, photo processing, validation
  commerce.ts         Bag, shipping and checkout helpers (simulated payments)
  sales.ts            Seller-side sales (simulated)
  pages/              One component per screen (Auth.tsx: log-in and sign-up)
  components/         Shared UI pieces
  *.css               Styles for each area of the app
supabase/
  migrations/         Schema, row-level security, sign-up trigger, photo storage
  seed.sql            Demo catalog (generated by scripts/generate-seed.ts)
scripts/generate-seed.ts
tests/e2e/            Playwright tests on bundled data
tests/supabase/       Playwright tests against the Supabase project
```

## Feature checklist

"Verified live" means a scripted browser session on a phone-sized screen exercised it on the
deployed site (https://ootded.netlify.app) with fresh accounts against the real Supabase project
(re-run for final submission on 7 Dec 2026): a 15-step single-account check, a 12-step
buyer/seller check and a 10-step moodboard creation check, all passing with the "Powered by
Netlify" badge visible, plus a crawl of every
screen (as a guest and signed in) with no console errors, failed requests or broken images.

| Feature | Status |
| --- | --- |
| **MVP:** sign-up, log-in, log-out, staying logged in across reloads | Verified live |
| **MVP:** profile editing (name, bio, ship-from), profile photo upload | Verified live |
| **MVP:** listings with photos, price, size, condition, description | Verified live (6-step Sell flow; outfit and piece photos in Storage) |
| **MVP:** outfit sharing with linked listings | Verified live (look → its pieces → product page; share link) |
| **MVP:** discovery, search, filtering | Verified live (search runs in the browser over the loaded catalog) |
| **MVP:** saved looks, pieces and moodboards, on another device | Verified live |
| Moodboard collages: create, add looks, pieces and your images; move, resize, rotate, layer, background; autosave across devices | Verified live (phone and desktop) |
| **MVP:** seller availability (Available / Reserved / Sold), seen by a guest | Verified live |
| Likes and like counts on looks | Verified live |
| Comments on looks (post, persist, delete your own) | Verified live |
| Purchase requests (send with message, status, cancel) | Verified live |
| Seller accepts (piece reserved, buyer can check out) or declines | Verified live |
| Personalized For You recommendations | Verified live (style preference → matching looks first) |
| Editing a listing (details, price, photos) and removing it | Verified live |
| Checkout, payments, orders, sales, shipping | **Simulated** and labelled "Demo" / "Simulated" |
| "AI" piece detection when selling | **Simulated**: preset tag positions + colour sampling |
| Mobile app experience | Phone layout on every screen; installable (Add to Home Screen) |

Use **Profile → Settings → Reset prototype data** to clear what is stored in your browser.

## Known limitations

This is a course project, deliberately kept simple. Known gaps:

- **Email confirmation is off** for this project, so anyone can create an account with any
  email address, unverified. Fine for a class demo, not for a real marketplace.
- **Search** and filters run in the browser over the catalog loaded at startup (fine for a
  class-sized catalog). Other people's new listings and status changes appear after a reload.
- **Simulated by design:** checkout, payments, orders, sales and shipping, and the "AI" piece
  detection. Buying a piece marks it sold only for the buyer, not in the database.
- **Requests don't notify anyone.** Sellers see new requests (with a count) in Profile →
  Requests after the app loads; there are no emails or push notifications.
- **Recommendations are a simple ranking**, not machine learning, and don't include other
  people's activity.
- **Likes and comments** load when the app opens; other people's new likes appear after a
  reload. Comments can be deleted only by their author.
- **Netlify visitor access.** If the Netlify project has visitor access protection on
  (Project configuration → Access & security → Visitor access), visitors must log in to
  Netlify first; turn it off for a public demo.
- **Testing.** The automated two-account Playwright tests are optional and skipped by default.
  Row-level security is tested automatically for anonymous visitors; the signed-in rules were
  exercised by the scripted live checks (for example, a buyer can't answer a request and a
  seller can't request their own piece), not by a full automated suite.
- **"Powered by Netlify" badge.** Netlify's free plan pins a small badge to the bottom-right
  corner of the deployed site (removing it needs a paid plan). On screens narrower than 876px
  the layout leaves a 44px strip below the bottom navigation and below the buttons of every
  sheet (filters, moodboard picker, background, add-to-moodboard) for the badge to sit in, so
  it never covers a tab or button. This only happens when the badge is on the page
  (`:root:has(#nl-badge-frame)` in `src/index.css`); locally and in the tests the layout is
  unchanged. It relies on Netlify keeping the badge's `nl-badge-frame` id, and on CSS `:has()`
  (all current browsers).
- **No account deletion in the app.** Accounts can be removed only from the Supabase dashboard
  (**Authentication → Users**). **Reset prototype data** clears only what is stored in the
  browser.
- **One JavaScript bundle.** The app is not code-split (Vite warns about the chunk size), so the
  first load is a little slower on slow connections.
- **Old browser data.** Looks published before Phase 3 lived only in the browser and are no
  longer shown.

## Roadmap

1. **Phase 0, standalone app (done):** removed Figma Make dependencies, self-hosted fonts,
   base-path-safe asset URLs, images stored directly in git, test suite.
2. **Phase 1, Supabase database (done):** tables for profiles, outfits, items, photos, saves
   and moodboards with row-level security; demo seed; catalog loaded from the database.
3. **Phase 2, authentication (done):** sign-up, log-in and log-out with Supabase Auth;
   profiles in the database; protected screens; per-account browser data.
4. **Phase 3, listings, photo uploads and OOTD sharing (done):** looks and pieces published to
   the database; outfit, piece and profile photos in Supabase Storage; share links.
5. **Phase 4, saved items, moodboards and availability (done):** saves and moodboards in the
   database; sellers set pieces to Available, Reserved or Sold.
6. **Phase 5, social and seller tools (done):** likes, comments, purchase requests with
   accept/decline, For You recommendations, editing and removing listings.
7. **Phase 6, collage moodboards and deployment (done):** canvas-first moodboard editor;
   deployed on Netlify and verified live.

Checkout, payments and order management stay simulated and clearly labelled; they are outside
the MVP scope.

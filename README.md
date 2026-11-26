# OOTDed

A secondhand fashion marketplace through outfit sharing. Sellers post a photo of a whole outfit,
tag each piece in it, and every tagged piece becomes a listing that shoppers can buy on its own.

SI 535 final project. This is a standalone React + Vite web app. It started as a Figma Make
prototype but no longer depends on Figma in any way.

> **Project status: Phase 2 (accounts).** The marketplace catalog and user profiles are stored in
> Supabase, protected by row-level security, and people sign up, log in and log out with Supabase
> Auth. Guests can browse and search; selling, saving and the profile need an account. Listings,
> saves, moodboards, the bag, orders and sales are still kept in the browser (separately for each
> account) until later phases move them to the database; see [Roadmap](#roadmap).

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
5. **Email confirmation** stays **on** (Supabase's default, under **Authentication → Sign In /
   Providers → Email → Confirm email**): new users must click the link in a confirmation email
   before they can log in. Tell Supabase where those links should send people back to, under
   **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:5173` while developing (later, the deployed site's URL).
   - **Redirect URLs**: add `http://localhost:5173/**` (and later `https://<your-site>/**`).

   Without this, confirmation links point at Supabase's default `http://localhost:3000`.
6. Copy `.env.example` to `.env.local` and fill in the values from **Project Settings → API**:

   ```bash
   cp .env.example .env.local
   ```

   ```text
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

7. Restart `pnpm dev`. The feed now loads from the database and you can create an account.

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
  A database trigger creates the public profile and the private profile row. The app then shows
  **Check your inbox** (with **Resend email**). Opening the link on the same device logs the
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
  photo is kept on the device until photo uploads arrive in Phase 3.
- Data still kept in the browser (listings, saves, moodboards, bag, orders, sales) is stored
  separately for each account, so people sharing a device never see each other's.

**Database layout.** `profiles` (public seller profile) and `profile_private` (ship-from
address), `outfits` (a shared outfit photo) and `items` (each tagged piece, with price, size,
condition, description and an `available` / `reserved` / `sold` / `hidden` status),
`item_photos`, `saved_outfits`, `saved_items`, `boards`, `board_outfits` and `board_items`.
Anyone can read the catalog; only a piece's seller can change it; saves and moodboards are
visible only to their owner. Checkout, payments, orders and sales are simulated and have no
tables.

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
  - accounts, on a phone-sized screen: guests are asked to log in for selling, saving and the
    profile; log-in, staying logged in across reloads, log-out; clear messages for invalid
    input, a taken username, an existing email and a wrong password; profile edits saved to the
    account; two accounts on one device not seeing each other's saves;
  - sign-up with email confirmation: the "Check your inbox" screen and resending, the
    confirmation link logging you in on the same device, links opened elsewhere or expired, and
    logging in before confirming. These tests intercept the email-sending Auth requests in the
    browser, so **no real accounts are created and no emails are sent**;
  - **two real accounts (A and B)**: each can read and change its own profile, private
    ship-from details, saved items, moodboards and listings, while every attempt by B to read or
    change A's data is refused or matches nothing, and A then confirms nothing changed. Nobody
    can change usernames, seller ratings or sales counts, or list under someone else's name.

  The account tests need two **confirmed** test accounts, created once by hand (the tests never
  sign up real accounts, since that would send email). In the dashboard, open **Authentication →
  Users → Add user → Create new user** twice, enter each email and the shared password, and tick
  **Auto Confirm User**. Create them after running the Phase 2 SQL, so the sign-up trigger gives
  them profiles. Then add the same details to `.env.local`:

  ```text
  E2E_USER_A_EMAIL=ootded.e2e.a@example.com
  E2E_USER_B_EMAIL=ootded.e2e.b@example.com
  E2E_PASSWORD=<the password you gave both accounts>
  ```

  Without these settings the account tests are skipped. They change only the test accounts' own
  profiles, and remove the rows they create.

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
  auth.tsx            Accounts: Supabase Auth (or the offline demo account), log-in prompts
  store.tsx           App state (saved items, bag, listings, ...), stored per account
  api/profile.ts      Loads and saves the signed-in user's profile
  data.ts             Bundled demo outfits/items (offline data + seed source), asset URL helpers
  lib/supabase.ts     Supabase client (null when not configured)
  api/catalog.ts      Loads the catalog from Supabase at startup
  api/catalogMapping.ts  Maps database rows onto the app's Outfit/Item types
  search.ts           Search, filters and sorting
  sell.ts             Listing draft, photo processing, validation
  commerce.ts         Bag, shipping and checkout helpers (simulated payments)
  sales.ts            Seller-side sales (simulated)
  pages/              One component per screen (Auth.tsx: log-in and sign-up)
  components/         Shared UI pieces
  *.css               Styles for each area of the app
supabase/
  migrations/         Schema, row-level security policies, privileges, sign-up trigger
  seed.sql            Demo catalog (generated by scripts/generate-seed.ts)
scripts/generate-seed.ts
tests/e2e/            Playwright tests on bundled data
tests/supabase/       Playwright tests against the Supabase project
```

## What is real and what is simulated

| Feature                                   | Status today                                        |
| ----------------------------------------- | --------------------------------------------------- |
| Discover feed, outfit and product pages   | Working, loaded from the Supabase database          |
| Search, filters, sorting                  | Working, in the browser over the loaded catalog     |
| Saved looks and items, moodboards         | Working, per account, stored in this browser        |
| Selling: photo upload, tagging, details   | Working, per account, stored in this browser        |
| User accounts: sign-up, log-in, log-out   | Working, Supabase Auth                               |
| Profile editing                           | Working, stored in the database (photo: on device)  |
| "AI" piece detection when selling         | **Simulated**: preset tag positions + colour sampling |
| Checkout and payments                     | **Simulated** and labelled "Demo"; no card data is collected |
| Orders, sales and shipping tracking       | **Simulated**                                       |

Use **Profile → Settings → Reset prototype data** to clear everything stored in your browser.

## Roadmap

1. **Phase 0, standalone app (done):** removed Figma Make dependencies, self-hosted fonts,
   base-path-safe asset URLs, images stored directly in git, test suite.
2. **Phase 1, Supabase database (done):** tables for profiles, outfits, items, photos, saves
   and moodboards with row-level security; demo seed; catalog loaded from the database.
3. **Phase 2, authentication (done):** sign-up, log-in and log-out with Supabase Auth;
   profiles in the database; protected screens; per-account browser data.
4. **Phase 3, listings and photo uploads:** listings and outfit photos stored in Supabase Storage.
5. **Phase 4, discovery and search** from the database.
6. **Phase 5, saved items and moodboards** per user.
7. **Phase 6, availability management:** sellers mark items available, reserved, sold or hidden.
8. **Phase 7, hardening and deployment.**

Checkout, payments and order management stay simulated and clearly labelled; they are outside
the MVP scope.

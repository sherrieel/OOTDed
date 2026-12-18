# OOTDed

Peer-to-peer fashion discovery and local resale marketplace through outfit sharing. No financial
transactions: buyers message sellers and arrange pickup/shipping themselves. Standalone React + Vite + TypeScript app
(no Figma Make dependency). See README.md for setup, scripts and roadmap.

## Commands

- `pnpm dev`: dev server on http://localhost:5173 (`PORT` overrides)
- `pnpm build`: type-check + production build into `dist/` (`BASE_PATH` sets a sub-path)
- `pnpm typecheck`: `tsc --noEmit`
- `pnpm test`: Playwright tests: `bundled` project always; `supabase` project when `.env.local`
  sets `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` (ports 4310-4312)
- `pnpm db:seed:generate`: regenerate `supabase/seed.sql` from `src/data.ts`

## Project structure

- `src/main.tsx`: entry point; imports `polish.css` and `index.css`, mounts `App`
- `src/App.tsx`: screen switcher + bottom navigation, driven by `src/router.ts` (hash routes).
  Bottom nav is five tabs (Discover, Search, Sell, Messages, Profile); Saved is only the bookmark in
  the main header (`SavedLink` in `components/ui.tsx`). Don't add a second Saved destination.
- `src/auth.tsx`: `AuthProvider` / `useAuth` (Supabase Auth, or an always-signed-in "local" demo
  account when Supabase is not configured); `requestSignIn(gate)` sends guests to log in
- `src/store.tsx`: app state in one React context; signed-in saves/moodboards come from Supabase,
  the rest is persisted to `localStorage` per account
  (`storageKeys(ns)`); remounted when the account changes
- `src/pages/Auth.tsx`: log-in / sign-up screen, also shown in place of gated screens (`GATED` in App.tsx)
- `src/data.ts`: bundled demo outfits/items (offline fallback and seed source), `replaceCatalog()`,
  `assetUrl()` / `photoUrl()` helpers
- `src/lib/supabase.ts`: Supabase client (null when env vars are unset)
- `src/api/`: data layer; `catalog.ts` loads the catalog at startup (`src/main.tsx`),
  `catalogMapping.ts` maps rows onto the existing `Outfit` / `Item` types, `listings.ts`
  publishes a Sell draft (Storage uploads + outfit/items/item_photos rows, rolled back on failure),
  `photos.ts` uploads to the public `photos` bucket under `<user id>/`, `profile.ts` profile + avatar,
  `social.ts` likes and comments, `messages.ts` conversations/messages/block/report (RPCs only),
  `saves.ts` saved looks/pieces, moodboards and seller status changes (store applies changes
  optimistically and queues these calls in order; failures show `syncError`)
- `supabase/migrations/`: schema + RLS (applied via the SQL Editor); `supabase/seed.sql` generated
- `src/search.ts`, `src/sell.ts`, `src/recommend.ts` (For You): domain logic
- `src/location.ts`: bundled US cities + ZIP prefixes, distances, geolocation snapped to a city.
  Only city-level places are stored or shown, never exact coordinates or addresses; no external
  geocoding (the bundled tests forbid third-party requests)
- `src/messaging.tsx`: `MessagingProvider` / `useMessaging` (Supabase RPCs, or `localStorage`
  offline), demo-seller auto replies; `pages/Messages.tsx` (inbox + chat), `pages/SellerProfile.tsx`
- Statuses are `available | pending | sold` (DB enum also has `hidden`); `toStatus()` maps the
  legacy `reserved`
- `src/pages/*`, `src/components/*`: screens and shared UI (`Comments.tsx`, `LikeButton` in `ui.tsx`)
- Moodboards: `src/board.ts` (element model, percent-based positions), `BoardCanvas.tsx`,
  `pages/BoardPage.tsx` (`#/board/<id>`); stored in `board_elements` + `boards.background`
  (`board_outfits` / `board_items` are legacy and no longer written)
- For You order is ranked once per visit in the store (`forYou`), never on each render, so
  saving or liking can't reorder the feed
- Mobile app: the phone layout is used at every width; on wide screens `.app-shell` is a centered
  480px column (end of `src/index.css`). Don't add desktop breakpoints.
- Anything pinned to the bottom of the screen (nav, sticky bars, sheet buttons) must leave room
  with `var(--bottom-inset)` / `var(--badge-space)` (`src/index.css`) so the deployed site's
  "Powered by Netlify" badge never covers it.
- `public/assets/`: bundled photos and icons (plain git files, not LFS)
- `tests/e2e/`: Playwright tests on bundled data; `tests/supabase/`: against the real project
  (catalog, RLS, auth UI, two-account isolation; needs `E2E_*` in `.env.local`)

## Conventions

- Preserve the existing visual design. Styling is hand-written CSS in `src/*.css`; Tailwind v4
  is imported in `src/index.css` and available for new utility classes. Put global element
  styles inside `@layer base { ... }` so utilities still apply.
- Fonts are self-hosted from `@fontsource-variable` in `src/index.css`. The family names
  (`"DM Sans:Regular"`, `"DM Sans:Medium"`, `"DM Sans:SemiBold"`, `"Bodoni Moda:Regular"`) are
  referenced throughout the CSS; keep them.
- Never hard-code `/assets/...`: use `assetUrl(file)` from `src/data.ts` (or
  `import.meta.env.BASE_URL`) so the app works under a sub-path.
- Never add a cart, checkout, payment processing, commissions, escrow, platform shipping or buyer
  protection. Every conversation shows `SAFETY_NOTICE` (`src/messaging.tsx`) verbatim.
- Keep it simple: this is a course project. Prefer finishing MVP features over new infrastructure
  or large test suites; document limitations in README "Known limitations".
- Never commit `.env.local` or any Supabase secret key / database password. Only the publishable
  key may be used in `VITE_` variables. Every new table needs RLS enabled, explicit policies and
  explicit grants (see the initial migration).

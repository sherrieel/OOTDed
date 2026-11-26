-- OOTDed initial schema: marketplace catalog, per-user saves and moodboards, row-level security.
--
-- Run once in Supabase Dashboard -> SQL Editor (or `supabase db push`). It is written to be safe
-- to re-run: objects are created "if not exists" and policies are dropped and recreated.
--
-- Security model
--   * Anyone (anon or signed in) can read public catalog data: profiles, outfits, items, photos.
--   * Only the owner of a seller profile can create or change that profile's outfits and items.
--   * Saves, moodboards and private profile details are visible only to their owner.
--   * Checkout, payments, orders and sales are simulated in the app and have no tables.

-- ---------------------------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------------------------

do $$
begin
  create type public.item_status as enum ('available', 'reserved', 'sold', 'hidden');
exception
  when duplicate_object then null;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

-- Public seller/shopper profile. user_id is null for the demo sellers that ship with the seed.
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete cascade,
  username text not null unique
    check (username ~ '^[a-z0-9._]{3,30}$'),
  display_name text not null default ''
    check (char_length(display_name) <= 30),
  bio text not null default ''
    check (char_length(bio) <= 300),
  avatar_url text,
  location text not null default '',
  -- Reputation fields are maintained by the system, never by the user (see column grants).
  rating numeric(2, 1) not null default 0 check (rating between 0 and 5),
  sales_count integer not null default 0 check (sales_count >= 0),
  reply_note text not null default 'New to OOTDed',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Private seller details (ship-from address), readable only by the owner.
create table if not exists public.profile_private (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  ship_from_city text not null default '',
  ship_from_state text not null default '',
  ship_from_zip text not null default '' check (ship_from_zip ~ '^(\d{5})?$'),
  updated_at timestamptz not null default now()
);

-- A shared outfit photo. Each tagged piece in it is a row in items.
-- ids are text so the seed keeps its readable ids (e.g. 'sofia'); new rows get a UUID.
create table if not exists public.outfits (
  id text primary key default gen_random_uuid()::text,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  -- A bundled asset file name (seed) or a Supabase Storage URL/path (uploads, Phase 3).
  image_path text not null,
  caption text not null default '' check (char_length(caption) <= 500),
  occasion text not null
    check (occasion in ('Vacation', 'Graduation', 'Birthday', 'Date Night', 'Wedding Guest', 'Everyday')),
  tags text[] not null default '{}',
  styles text[] not null default '{}',
  is_tall boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists outfits_seller_id_idx on public.outfits (seller_id);
create index if not exists outfits_created_at_idx on public.outfits (created_at desc);

-- A clothing listing, linked to the outfit it was worn in.
create table if not exists public.items (
  id text primary key default gen_random_uuid()::text,
  outfit_id text not null references public.outfits (id) on delete cascade,
  position smallint not null default 0,
  name text not null check (char_length(name) between 1 and 80),
  brand text not null check (char_length(brand) between 1 and 60),
  size text not null check (char_length(size) between 1 and 30),
  condition text not null check (condition in ('Like new', 'Excellent', 'Very good', 'Good')),
  price numeric(10, 2) not null check (price > 0 and price < 100000),
  retail numeric(10, 2) check (retail is null or retail >= 0),
  status public.item_status not null default 'available',
  times_worn integer not null default 0 check (times_worn >= 0),
  measurements text not null default '',
  flaws text not null default '',
  description text not null default '' check (char_length(description) <= 1000),
  category text not null
    check (category in ('Dresses', 'Tops', 'Bottoms', 'Outerwear', 'Bags', 'Shoes', 'Accessories')),
  color text not null default 'Neutral',
  -- Where the piece is tagged on the outfit photo (percent) and how far to zoom for close-ups.
  tag_x numeric(5, 2) not null default 50 check (tag_x between 0 and 100),
  tag_y numeric(5, 2) not null default 50 check (tag_y between 0 and 100),
  zoom numeric(4, 2) not null default 2 check (zoom between 1 and 10),
  -- True for listings made from product photos rather than a tagged outfit photo.
  untagged boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outfit_id, position)
);
create index if not exists items_outfit_id_idx on public.items (outfit_id);
create index if not exists items_status_idx on public.items (status);

-- Seller-uploaded photos of a piece as it is today (Phase 3 stores the files in Storage).
create table if not exists public.item_photos (
  id uuid primary key default gen_random_uuid(),
  item_id text not null references public.items (id) on delete cascade,
  path text not null,
  position smallint not null default 0,
  created_at timestamptz not null default now(),
  unique (item_id, position)
);

-- Saved looks and saved pieces, per signed-in user.
create table if not exists public.saved_outfits (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  outfit_id text not null references public.outfits (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, outfit_id)
);
create table if not exists public.saved_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id text not null references public.items (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

-- Moodboards group saved looks and pieces.
create table if not exists public.boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 28),
  created_at timestamptz not null default now()
);
create unique index if not exists boards_user_name_key on public.boards (user_id, lower(name));

create table if not exists public.board_outfits (
  board_id uuid not null references public.boards (id) on delete cascade,
  outfit_id text not null references public.outfits (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (board_id, outfit_id)
);
create table if not exists public.board_items (
  board_id uuid not null references public.boards (id) on delete cascade,
  item_id text not null references public.items (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (board_id, item_id)
);

-- ---------------------------------------------------------------------------------------------
-- updated_at bookkeeping
-- ---------------------------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
drop trigger if exists profile_private_updated_at on public.profile_private;
create trigger profile_private_updated_at before update on public.profile_private
  for each row execute function public.set_updated_at();
drop trigger if exists outfits_updated_at on public.outfits;
create trigger outfits_updated_at before update on public.outfits
  for each row execute function public.set_updated_at();
drop trigger if exists items_updated_at on public.items;
create trigger items_updated_at before update on public.items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------------------------
-- Ownership helpers used by the policies (security definer so they can read profiles/outfits
-- regardless of the caller's own policies; search_path pinned for safety).
-- ---------------------------------------------------------------------------------------------

create or replace function public.is_my_profile(profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = profile and p.user_id is not null and p.user_id = auth.uid()
  );
$$;

create or replace function public.owns_outfit(outfit text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.outfits o
    join public.profiles p on p.id = o.seller_id
    where o.id = outfit and p.user_id is not null and p.user_id = auth.uid()
  );
$$;

create or replace function public.owns_item(item text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.items i
    where i.id = item and public.owns_outfit(i.outfit_id)
  );
$$;

create or replace function public.owns_board(board uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.boards b where b.id = board and b.user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.outfits enable row level security;
alter table public.items enable row level security;
alter table public.item_photos enable row level security;
alter table public.saved_outfits enable row level security;
alter table public.saved_items enable row level security;
alter table public.boards enable row level security;
alter table public.board_outfits enable row level security;
alter table public.board_items enable row level security;

-- profiles: public read; a user may create and edit only their own profile.
drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles
  for select to anon, authenticated using (true);
drop policy if exists "users create their own profile" on public.profiles;
create policy "users create their own profile" on public.profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "users update their own profile" on public.profiles;
create policy "users update their own profile" on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- profile_private: owner only.
drop policy if exists "owner manages private profile" on public.profile_private;
create policy "owner manages private profile" on public.profile_private
  for all to authenticated
  using (public.is_my_profile(profile_id))
  with check (public.is_my_profile(profile_id));

-- outfits: public read; sellers manage their own.
drop policy if exists "outfits are public" on public.outfits;
create policy "outfits are public" on public.outfits
  for select to anon, authenticated using (true);
drop policy if exists "sellers insert own outfits" on public.outfits;
create policy "sellers insert own outfits" on public.outfits
  for insert to authenticated with check (public.is_my_profile(seller_id));
drop policy if exists "sellers update own outfits" on public.outfits;
create policy "sellers update own outfits" on public.outfits
  for update to authenticated
  using (public.is_my_profile(seller_id))
  with check (public.is_my_profile(seller_id));
drop policy if exists "sellers delete own outfits" on public.outfits;
create policy "sellers delete own outfits" on public.outfits
  for delete to authenticated using (public.is_my_profile(seller_id));

-- items: public read except hidden pieces (visible to their seller); sellers manage their own.
drop policy if exists "visible items are public" on public.items;
create policy "visible items are public" on public.items
  for select to anon, authenticated
  using (status <> 'hidden' or public.owns_outfit(outfit_id));
drop policy if exists "sellers insert own items" on public.items;
create policy "sellers insert own items" on public.items
  for insert to authenticated with check (public.owns_outfit(outfit_id));
drop policy if exists "sellers update own items" on public.items;
create policy "sellers update own items" on public.items
  for update to authenticated
  using (public.owns_outfit(outfit_id))
  with check (public.owns_outfit(outfit_id));
drop policy if exists "sellers delete own items" on public.items;
create policy "sellers delete own items" on public.items
  for delete to authenticated using (public.owns_outfit(outfit_id));

-- item_photos: readable when the item is; sellers manage their own.
drop policy if exists "item photos are public" on public.item_photos;
create policy "item photos are public" on public.item_photos
  for select to anon, authenticated
  using (exists (select 1 from public.items i where i.id = item_id));
drop policy if exists "sellers manage own item photos" on public.item_photos;
create policy "sellers manage own item photos" on public.item_photos
  for all to authenticated
  using (public.owns_item(item_id))
  with check (public.owns_item(item_id));

-- saves: owner only.
drop policy if exists "owner manages saved outfits" on public.saved_outfits;
create policy "owner manages saved outfits" on public.saved_outfits
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists "owner manages saved items" on public.saved_items;
create policy "owner manages saved items" on public.saved_items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- moodboards: owner only.
drop policy if exists "owner manages boards" on public.boards;
create policy "owner manages boards" on public.boards
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists "owner manages board outfits" on public.board_outfits;
create policy "owner manages board outfits" on public.board_outfits
  for all to authenticated
  using (public.owns_board(board_id))
  with check (public.owns_board(board_id));
drop policy if exists "owner manages board items" on public.board_items;
create policy "owner manages board items" on public.board_items
  for all to authenticated
  using (public.owns_board(board_id))
  with check (public.owns_board(board_id));

-- ---------------------------------------------------------------------------------------------
-- Table privileges (defence in depth on top of RLS: anon can only ever read the public catalog,
-- and users cannot write system-managed columns such as rating or sales_count).
-- ---------------------------------------------------------------------------------------------

revoke all on public.profiles, public.profile_private, public.outfits, public.items,
  public.item_photos, public.saved_outfits, public.saved_items, public.boards,
  public.board_outfits, public.board_items
  from anon, authenticated;

grant select on public.profiles, public.outfits, public.items, public.item_photos
  to anon, authenticated;

grant insert (user_id, username, display_name, bio, avatar_url, location)
  on public.profiles to authenticated;
grant update (username, display_name, bio, avatar_url, location)
  on public.profiles to authenticated;

grant select, insert, update, delete on public.profile_private to authenticated;

grant insert (id, seller_id, image_path, caption, occasion, tags, styles, is_tall)
  on public.outfits to authenticated;
grant update (image_path, caption, occasion, tags, styles, is_tall)
  on public.outfits to authenticated;
grant delete on public.outfits to authenticated;

grant insert (id, outfit_id, position, name, brand, size, condition, price, retail, status,
  times_worn, measurements, flaws, description, category, color, tag_x, tag_y, zoom, untagged)
  on public.items to authenticated;
grant update (position, name, brand, size, condition, price, retail, status, times_worn,
  measurements, flaws, description, category, color, tag_x, tag_y, zoom, untagged)
  on public.items to authenticated;
grant delete on public.items to authenticated;

grant insert, update, delete on public.item_photos to authenticated;

grant select, insert, delete on public.saved_outfits, public.saved_items to authenticated;
grant select, insert, update, delete on public.boards to authenticated;
grant select, insert, delete on public.board_outfits, public.board_items to authenticated;

grant execute on function public.is_my_profile(uuid), public.owns_outfit(text),
  public.owns_item(text), public.owns_board(uuid)
  to anon, authenticated;

-- OOTDed: moodboards become editable fashion collages.
--
-- Run after the earlier migrations in Dashboard -> SQL Editor. Safe to re-run.
--
-- Each element on a board's canvas is a row in board_elements: a saved look, a single piece
-- (both keep their link to the listing) or an uploaded inspiration image (stored in the existing
-- "photos" bucket, in the owner's folder). Position, size, rotation and layer are stored per
-- element; the board stores its background colour. Owner-only, like the boards themselves.
-- Existing moodboard contents (board_outfits / board_items) are copied onto the canvas once.

alter table public.boards
  add column if not exists background text not null default '#f4efe8';
alter table public.boards drop constraint if exists boards_background_check;
alter table public.boards
  add constraint boards_background_check check (background ~ '^#[0-9a-fA-F]{6}$');

create table if not exists public.board_elements (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards (id) on delete cascade,
  kind text not null check (kind in ('outfit', 'item', 'image')),
  outfit_id text references public.outfits (id) on delete cascade,
  item_id text references public.items (id) on delete cascade,
  image_url text check (image_url is null or char_length(image_url) <= 1000),
  -- Centre position (percent of the canvas width / height), width (percent of the canvas width),
  -- rotation in degrees and stacking order.
  x real not null default 50 check (x between -50 and 150),
  y real not null default 50 check (y between -50 and 150),
  w real not null default 36 check (w between 5 and 150),
  rotation real not null default 0 check (rotation between -360 and 360),
  z integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (kind = 'outfit' and outfit_id is not null)
    or (kind = 'item' and item_id is not null)
    or (kind = 'image' and image_url is not null)
  )
);
create index if not exists board_elements_board_idx on public.board_elements (board_id);

drop trigger if exists board_elements_updated_at on public.board_elements;
create trigger board_elements_updated_at before update on public.board_elements
  for each row execute function public.set_updated_at();

alter table public.board_elements enable row level security;
drop policy if exists "owner manages board elements" on public.board_elements;
create policy "owner manages board elements" on public.board_elements
  for all to authenticated
  using (public.owns_board(board_id))
  with check (public.owns_board(board_id));

revoke all on public.board_elements from anon, authenticated;
grant select, insert, update, delete on public.board_elements to authenticated;

-- Copy existing moodboard contents onto each board's canvas (only boards with no elements yet),
-- laid out as a loose two-column collage with slight tilts.
with src as (
  select board_id, 'outfit' as kind, outfit_id, null::text as item_id, created_at
  from public.board_outfits
  union all
  select board_id, 'item', null, item_id, created_at
  from public.board_items
),
numbered as (
  select *, (row_number() over (partition by board_id order by created_at) - 1)::int as n
  from src
)
insert into public.board_elements (board_id, kind, outfit_id, item_id, x, y, w, rotation, z)
select board_id, kind, outfit_id, item_id,
  28 + (n % 2) * 44,
  least(22 + ((n / 2) % 3) * 28 + (n / 6) * 6, 140),
  case when kind = 'outfit' then 40 else 32 end,
  ((n * 37) % 13) - 6,
  n
from numbered nb
where not exists (select 1 from public.board_elements e where e.board_id = nb.board_id);

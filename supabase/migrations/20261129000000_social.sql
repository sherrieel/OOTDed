-- OOTDed: likes and comments on outfit posts.
--
-- Run after the earlier migrations in Dashboard -> SQL Editor. Safe to re-run.
--
-- Anyone can see likes and comments. A signed-in user can like/unlike and comment as their own
-- profile only, and delete only their own comments. The demo sellers get a few likes and
-- comments so the feed doesn't start empty.

create table if not exists public.outfit_likes (
  outfit_id text not null references public.outfits (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (outfit_id, profile_id)
);
create index if not exists outfit_likes_profile_id_idx on public.outfit_likes (profile_id);

create table if not exists public.outfit_comments (
  id uuid primary key default gen_random_uuid(),
  outfit_id text not null references public.outfits (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists outfit_comments_outfit_idx on public.outfit_comments (outfit_id, created_at);

alter table public.outfit_likes enable row level security;
alter table public.outfit_comments enable row level security;

drop policy if exists "likes are public" on public.outfit_likes;
create policy "likes are public" on public.outfit_likes
  for select to anon, authenticated using (true);
drop policy if exists "users like as themselves" on public.outfit_likes;
create policy "users like as themselves" on public.outfit_likes
  for insert to authenticated with check (public.is_my_profile(profile_id));
drop policy if exists "users unlike their own likes" on public.outfit_likes;
create policy "users unlike their own likes" on public.outfit_likes
  for delete to authenticated using (public.is_my_profile(profile_id));

drop policy if exists "comments are public" on public.outfit_comments;
create policy "comments are public" on public.outfit_comments
  for select to anon, authenticated using (true);
drop policy if exists "users comment as themselves" on public.outfit_comments;
create policy "users comment as themselves" on public.outfit_comments
  for insert to authenticated with check (public.is_my_profile(profile_id));
drop policy if exists "users delete their own comments" on public.outfit_comments;
create policy "users delete their own comments" on public.outfit_comments
  for delete to authenticated using (public.is_my_profile(profile_id));

revoke all on public.outfit_likes, public.outfit_comments from anon, authenticated;
grant select on public.outfit_likes, public.outfit_comments to anon, authenticated;
grant insert, delete on public.outfit_likes to authenticated;
grant insert (outfit_id, profile_id, body), delete on public.outfit_comments to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Demo activity: each demo seller likes about two thirds of the other demo looks (a fixed,
-- repeatable pattern), plus a few comments with fixed ids so re-running adds nothing twice.
-- ---------------------------------------------------------------------------------------------

insert into public.outfit_likes (outfit_id, profile_id)
select o.id, p.id
from public.outfits o
join public.profiles s on s.id = o.seller_id and s.is_demo
join public.profiles p on p.is_demo and p.id <> o.seller_id
where abs(hashtext(o.id || p.username)) % 3 <> 0
on conflict do nothing;

insert into public.outfit_comments (id, outfit_id, profile_id, body, created_at)
select c.id::uuid, c.outfit_id, p.id, c.body, now() - c.age::interval
from (values
  ('00000000-0000-4000-9000-000000000001', 'sofia', 'nia.styles', 'That sundress is perfection. Does it run true to size?', '20 hours'),
  ('00000000-0000-4000-9000-000000000002', 'sofia', 'sofia.m', 'Yes, true to size! I''m usually an S and it fits relaxed.', '18 hours'),
  ('00000000-0000-4000-9000-000000000003', 'nia', 'chloe.archive', 'The bag with this dress, stop it.', '2 days'),
  ('00000000-0000-4000-9000-000000000004', 'emily', 'ella.rewear', 'Congrats, grad! Saving this for my sister''s ceremony.', '3 days'),
  ('00000000-0000-4000-9000-000000000005', 'isabel', 'amara.edit', 'The blazer is such a good everyday layer.', '1 day'),
  ('00000000-0000-4000-9000-000000000006', 'aisha', 'zara.studio', 'Sage satin is so pretty for a garden wedding.', '4 days'),
  ('00000000-0000-4000-9000-000000000007', 'lucia', 'priya.s', 'That red skirt! Is the satin heavy or light?', '6 hours'),
  ('00000000-0000-4000-9000-000000000008', 'lucia', 'lucia.loves', 'Midweight, it drapes and doesn''t wrinkle much.', '5 hours')
) as c (id, outfit_id, username, body, age)
join public.profiles p on p.username = c.username
on conflict (id) do nothing;

-- OOTDed: local peer-to-peer marketplace. Run once in Dashboard -> SQL Editor, after the earlier
-- migrations. Safe to re-run.
--
-- OOTDed no longer processes purchases: buyers message sellers and arrange pickup, shipping and
-- payment between themselves. This script
--   1. adds an approximate listing location (a city centre, rounded to 0.01 degrees), local
--      pickup / shipping and "price negotiable" to listings, and renames the "reserved" status to
--      "pending" (Available / Pending / Sold, set by the seller by hand);
--   2. retires the purchase-request functions (the purchase_requests table and its rows are kept,
--      read-only, like board_outfits / board_items);
--   3. adds private messaging: conversations, messages, blocks and reports. Only the two people in
--      a conversation can read it; everything is written through checked functions;
--   4. updates the demo sellers (locations near Ann Arbor for some, pickup/shipping, negotiable
--      prices). Demo sellers answer messages automatically, so the chat can be tried out.

-- ---------------------------------------------------------------------------------------------
-- 1. Listings: location, pickup / shipping, negotiable, Pending
-- ---------------------------------------------------------------------------------------------

alter table public.outfits
  add column if not exists area_label text not null default '' check (char_length(area_label) <= 60),
  -- numeric(5,2)/(6,2): two decimals (about 1 km), so an exact position can't be stored.
  add column if not exists area_lat numeric(5, 2) check (area_lat between -90 and 90),
  add column if not exists area_lng numeric(6, 2) check (area_lng between -180 and 180),
  add column if not exists pickup boolean not null default true,
  add column if not exists shipping boolean not null default true;

alter table public.items
  add column if not exists negotiable boolean not null default false;

do $$
begin
  alter type public.item_status rename value 'reserved' to 'pending';
exception
  when invalid_parameter_value then null; -- already renamed
end
$$;

grant insert (area_label, area_lat, area_lng, pickup, shipping),
  update (area_label, area_lat, area_lng, pickup, shipping)
  on public.outfits to authenticated;
grant insert (negotiable), update (negotiable) on public.items to authenticated;

-- Purchase requests were part of the simulated checkout. Their functions go; the table stays.
drop function if exists public.request_to_buy(text, text);
drop function if exists public.respond_to_request(uuid, boolean);
drop function if exists public.cancel_purchase_request(uuid);

-- ---------------------------------------------------------------------------------------------
-- 2. Messaging tables
-- ---------------------------------------------------------------------------------------------

-- A private conversation between two profiles, optionally about one listing. item_snapshot keeps
-- the piece's name, price, photo and status from when the conversation started, so the preview
-- still shows if the listing is later removed (item_id is therefore not a foreign key).
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  starter_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  item_id text,
  item_snapshot jsonb,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  starter_read_at timestamptz not null default now(),
  recipient_read_at timestamptz not null default '-infinity',
  check (starter_id <> recipient_id)
);
-- One conversation per pair of people per listing (or one without a listing).
create unique index if not exists conversations_pair_item_idx on public.conversations
  (least(starter_id, recipient_id), greatest(starter_id, recipient_id), coalesce(item_id, ''));
create index if not exists conversations_starter_idx on public.conversations (starter_id);
create index if not exists conversations_recipient_idx on public.conversations (recipient_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- Reports are only written (through report_user) and reviewed in the dashboard.
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete set null,
  reason text not null check (reason in ('scam', 'harassment', 'not_as_described', 'spam', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- 3. Row-level security: read your own conversations; no direct writes
-- ---------------------------------------------------------------------------------------------

alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;

create or replace function public.in_conversation(p_conversation uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conversation
      and public.my_profile_id() in (c.starter_id, c.recipient_id)
  );
$$;

drop policy if exists "participants read conversations" on public.conversations;
create policy "participants read conversations" on public.conversations
  for select to authenticated
  using (public.is_my_profile(starter_id) or public.is_my_profile(recipient_id));

drop policy if exists "participants read messages" on public.messages;
create policy "participants read messages" on public.messages
  for select to authenticated using (public.in_conversation(conversation_id));

drop policy if exists "users read their own blocks" on public.blocks;
create policy "users read their own blocks" on public.blocks
  for select to authenticated using (public.is_my_profile(blocker_id));

revoke all on public.conversations, public.messages, public.blocks, public.reports
  from anon, authenticated;
grant select on public.conversations, public.messages, public.blocks to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 4. Messaging functions (each checks who is calling)
-- ---------------------------------------------------------------------------------------------

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

-- Finds or starts the conversation with another person, optionally about one of their listings.
create or replace function public.start_conversation(p_recipient uuid, p_item text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.my_profile_id();
  v_id uuid;
  v_seller uuid;
  v_snapshot jsonb;
begin
  if me is null then
    raise exception 'Log in to send messages.';
  end if;
  if p_recipient is null or p_recipient = me then
    raise exception 'You can''t message yourself.';
  end if;
  if not exists (select 1 from public.profiles where id = p_recipient) then
    raise exception 'This account no longer exists.';
  end if;
  if public.is_blocked_between(me, p_recipient) then
    raise exception 'You can''t message this user.';
  end if;
  if p_item is not null then
    select o.seller_id,
      jsonb_build_object(
        'name', i.name, 'brand', i.brand, 'price', i.price, 'status', i.status,
        'image', o.image_path, 'outfit_id', o.id, 'area', o.area_label,
        'tag_x', i.tag_x, 'tag_y', i.tag_y, 'zoom', i.zoom,
        'photo', (select p.path from public.item_photos p where p.item_id = i.id
                  order by p.position limit 1))
      into v_seller, v_snapshot
    from public.items i join public.outfits o on o.id = i.outfit_id
    where i.id = p_item;
    if not found then
      raise exception 'This piece is no longer listed.';
    end if;
    if v_seller <> p_recipient then
      raise exception 'That piece belongs to another seller.';
    end if;
  end if;

  select c.id into v_id from public.conversations c
  where least(c.starter_id, c.recipient_id) = least(me, p_recipient)
    and greatest(c.starter_id, c.recipient_id) = greatest(me, p_recipient)
    and coalesce(c.item_id, '') = coalesce(p_item, '');
  if v_id is null then
    insert into public.conversations (starter_id, recipient_id, item_id, item_snapshot)
    values (me, p_recipient, p_item, v_snapshot)
    on conflict do nothing
    returning id into v_id;
    if v_id is null then -- started at the same moment from another tab
      select c.id into v_id from public.conversations c
      where least(c.starter_id, c.recipient_id) = least(me, p_recipient)
        and greatest(c.starter_id, c.recipient_id) = greatest(me, p_recipient)
        and coalesce(c.item_id, '') = coalesce(p_item, '');
    end if;
  end if;
  return v_id;
end;
$$;

-- What a demo seller answers (they are not real people; the app says so in the chat).
create or replace function public.demo_reply(p_body text, p_status text, p_location text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_body ~* '(negotia|lower|offer|deal|discount|best price|\$)'
      then 'I’m open to reasonable offers. What price did you have in mind?'
    when p_body ~* '(pick ?up|meet)'
      then 'Local pickup works for me. A busy public spot like a coffee shop is easiest. When suits you?'
    when p_body ~* '(where|locat|area|city|live)'
      then 'I’m in ' || coalesce(nullif(p_location, ''), 'the area')
        || '. Happy to meet somewhere public nearby, or to ship if that’s easier.'
    when p_body ~* '(ship|mail|post)'
      then 'I can ship it once we’ve agreed on the details. We can sort out cost and payment here.'
    when p_body ~* '(available|still have|still for sale|sold)'
      then case coalesce(p_status, 'available')
        when 'sold' then 'Sorry, this one has already sold.'
        when 'pending' then 'Someone’s interested, but nothing’s final yet. I’ll let you know if it falls through.'
        else 'Yes, it’s still available!'
      end
    else 'Thanks for your message! I’ll get back to you soon.'
  end;
$$;

create or replace function public.send_message(p_conversation uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.my_profile_id();
  c public.conversations%rowtype;
  v_other uuid;
  v_body text := btrim(coalesce(p_body, ''));
  v_id uuid;
  v_demo boolean;
  v_location text;
  v_status text;
begin
  if me is null then
    raise exception 'Log in to send messages.';
  end if;
  select * into c from public.conversations where id = p_conversation;
  if not found or me not in (c.starter_id, c.recipient_id) then
    raise exception 'This conversation doesn''t exist.';
  end if;
  v_other := case when c.starter_id = me then c.recipient_id else c.starter_id end;
  if exists (select 1 from public.blocks where blocker_id = me and blocked_id = v_other) then
    raise exception 'You blocked this user. Unblock them to send messages.';
  end if;
  if exists (select 1 from public.blocks where blocker_id = v_other and blocked_id = me) then
    raise exception 'You can''t reply to this conversation.';
  end if;
  if char_length(v_body) = 0 then
    raise exception 'Write a message first.';
  end if;
  if char_length(v_body) > 1000 then
    raise exception 'Messages can be up to 1,000 characters.';
  end if;

  insert into public.messages (conversation_id, sender_id, body)
  values (c.id, me, v_body)
  returning id into v_id;
  update public.conversations set
    last_message_at = now(),
    starter_read_at = case when starter_id = me then now() else starter_read_at end,
    recipient_read_at = case when recipient_id = me then now() else recipient_read_at end
  where id = c.id;

  select is_demo, location into v_demo, v_location from public.profiles where id = v_other;
  if v_demo then
    select status::text into v_status from public.items where id = c.item_id;
    insert into public.messages (conversation_id, sender_id, body, created_at)
    values (c.id, v_other, public.demo_reply(v_body, v_status, v_location), clock_timestamp());
    update public.conversations set last_message_at = clock_timestamp() where id = c.id;
  end if;
  return v_id;
end;
$$;

create or replace function public.mark_conversation_read(p_conversation uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.conversations set
    starter_read_at = case when starter_id = public.my_profile_id()
      then greatest(starter_read_at, clock_timestamp()) else starter_read_at end,
    recipient_read_at = case when recipient_id = public.my_profile_id()
      then greatest(recipient_read_at, clock_timestamp()) else recipient_read_at end
  where id = p_conversation
    and public.my_profile_id() in (starter_id, recipient_id);
$$;

-- The signed-in person's conversations, newest first, with the other person, the last message,
-- the unread count and whether either side has blocked the other.
create or replace function public.my_conversations()
returns table (
  id uuid,
  item_id text,
  item_snapshot jsonb,
  created_at timestamptz,
  last_message_at timestamptz,
  other_id uuid,
  other_username text,
  other_display_name text,
  other_avatar text,
  other_location text,
  other_is_demo boolean,
  last_body text,
  last_mine boolean,
  unread integer,
  blocked_by_me boolean,
  blocked_me boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select public.my_profile_id() as pid)
  select
    c.id, c.item_id, c.item_snapshot, c.created_at, c.last_message_at,
    o.id, o.username, o.display_name, o.avatar_url, o.location, o.is_demo,
    lm.body, lm.sender_id = me.pid,
    (select count(*)::integer from public.messages m
      where m.conversation_id = c.id and m.sender_id <> me.pid
        and m.created_at > case when c.starter_id = me.pid
          then c.starter_read_at else c.recipient_read_at end),
    exists (select 1 from public.blocks b where b.blocker_id = me.pid and b.blocked_id = o.id),
    exists (select 1 from public.blocks b where b.blocker_id = o.id and b.blocked_id = me.pid)
  from me
  join public.conversations c on me.pid in (c.starter_id, c.recipient_id)
  join public.profiles o
    on o.id = case when c.starter_id = me.pid then c.recipient_id else c.starter_id end
  left join lateral (
    select m.body, m.sender_id from public.messages m
    where m.conversation_id = c.id
    order by m.created_at desc
    limit 1
  ) lm on true
  order by c.last_message_at desc;
$$;

create or replace function public.block_user(p_profile uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.my_profile_id();
begin
  if me is null then
    raise exception 'Log in to block users.';
  end if;
  if p_profile is null or p_profile = me then
    raise exception 'You can''t block yourself.';
  end if;
  insert into public.blocks (blocker_id, blocked_id) values (me, p_profile)
  on conflict do nothing;
end;
$$;

create or replace function public.unblock_user(p_profile uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.blocks where blocker_id = public.my_profile_id() and blocked_id = p_profile;
$$;

create or replace function public.report_user(
  p_profile uuid,
  p_conversation uuid,
  p_reason text,
  p_details text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.my_profile_id();
begin
  if me is null then
    raise exception 'Log in to report a user.';
  end if;
  if p_profile is null or p_profile = me then
    raise exception 'You can''t report yourself.';
  end if;
  if p_conversation is not null and not public.in_conversation(p_conversation) then
    raise exception 'This conversation doesn''t exist.';
  end if;
  insert into public.reports (reporter_id, reported_id, conversation_id, reason, details)
  values (me, p_profile, p_conversation, p_reason, left(btrim(coalesce(p_details, '')), 500));
end;
$$;

revoke execute on function
  public.in_conversation(uuid),
  public.is_blocked_between(uuid, uuid),
  public.start_conversation(uuid, text),
  public.demo_reply(text, text, text),
  public.send_message(uuid, text),
  public.mark_conversation_read(uuid),
  public.my_conversations(),
  public.block_user(uuid),
  public.unblock_user(uuid),
  public.report_user(uuid, uuid, text, text)
  from public, anon;
grant execute on function
  public.in_conversation(uuid),
  public.start_conversation(uuid, text),
  public.send_message(uuid, text),
  public.mark_conversation_read(uuid),
  public.my_conversations(),
  public.block_user(uuid),
  public.unblock_user(uuid),
  public.report_user(uuid, uuid, text, text)
  to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 5. Demo data (generated from src/data.ts; supabase/seed.sql contains the same values)
-- ---------------------------------------------------------------------------------------------

update public.profiles p set location = v.location
from (values
  ('00000000-0000-4000-8000-000000000001'::uuid, 'Brooklyn, NY'),
  ('00000000-0000-4000-8000-000000000002'::uuid, 'Atlanta, GA'),
  ('00000000-0000-4000-8000-000000000003'::uuid, 'Austin, TX'),
  ('00000000-0000-4000-8000-000000000004'::uuid, 'Chicago, IL'),
  ('00000000-0000-4000-8000-000000000005'::uuid, 'San Francisco, CA'),
  ('00000000-0000-4000-8000-000000000006'::uuid, 'Detroit, MI'),
  ('00000000-0000-4000-8000-000000000007'::uuid, 'Los Angeles, CA'),
  ('00000000-0000-4000-8000-000000000008'::uuid, 'Ann Arbor, MI'),
  ('00000000-0000-4000-8000-000000000009'::uuid, 'New York, NY'),
  ('00000000-0000-4000-8000-00000000000a'::uuid, 'Seattle, WA'),
  ('00000000-0000-4000-8000-00000000000b'::uuid, 'Ypsilanti, MI'),
  ('00000000-0000-4000-8000-00000000000c'::uuid, 'Royal Oak, MI')
) as v (id, location)
where p.id = v.id and p.is_demo;

update public.outfits o set area_label = v.label, area_lat = v.lat, area_lng = v.lng,
  pickup = v.pickup, shipping = v.shipping
from (values
  ('sofia', 'Brooklyn, NY', 40.68, -73.94, true, true),
  ('nia', 'Atlanta, GA', 33.75, -84.39, false, true),
  ('emily', 'Austin, TX', 30.27, -97.74, true, true),
  ('isabel', 'Chicago, IL', 41.88, -87.63, true, true),
  ('aisha', 'San Francisco, CA', 37.77, -122.42, false, true),
  ('chloe', 'Detroit, MI', 42.33, -83.05, true, false),
  ('mei', 'Los Angeles, CA', 34.05, -118.24, true, true),
  ('amara', 'Ann Arbor, MI', 42.28, -83.74, true, true),
  ('lucia', 'New York, NY', 40.78, -73.97, true, false),
  ('zara', 'Seattle, WA', 47.61, -122.33, false, true),
  ('ella', 'Ypsilanti, MI', 42.24, -83.61, true, false),
  ('priya', 'Royal Oak, MI', 42.49, -83.14, true, true)
) as v (id, label, lat, lng, pickup, shipping)
where o.id = v.id;

update public.items set negotiable = true
where id in ('sofia-1', 'nia-1', 'isabel-2', 'chloe-1', 'mei-2', 'amara-1', 'amara-3', 'zara-1', 'ella-1', 'priya-1');

-- OOTDed: purchase requests (buyer asks, seller accepts or declines) and style preferences.
--
-- Run after the earlier migrations in Dashboard -> SQL Editor. Safe to re-run.
--
-- Requests are read by their buyer and seller only. All changes go through three functions that
-- check who is calling: request_to_buy (buyer), respond_to_request (seller: accepting reserves the
-- piece and declines other pending requests for it) and cancel_purchase_request (buyer).
-- No payment happens: checkout in the app stays simulated.

create table if not exists public.purchase_requests (
  id uuid primary key default gen_random_uuid(),
  item_id text not null references public.items (id) on delete cascade,
  buyer_id uuid not null references public.profiles (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  message text not null default '' check (char_length(message) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists purchase_requests_one_pending
  on public.purchase_requests (item_id, buyer_id) where status = 'pending';
create index if not exists purchase_requests_seller_idx on public.purchase_requests (seller_id);
create index if not exists purchase_requests_buyer_idx on public.purchase_requests (buyer_id);

drop trigger if exists purchase_requests_updated_at on public.purchase_requests;
create trigger purchase_requests_updated_at before update on public.purchase_requests
  for each row execute function public.set_updated_at();

alter table public.purchase_requests enable row level security;
drop policy if exists "buyer and seller read requests" on public.purchase_requests;
create policy "buyer and seller read requests" on public.purchase_requests
  for select to authenticated
  using (public.is_my_profile(buyer_id) or public.is_my_profile(seller_id));

revoke all on public.purchase_requests from anon, authenticated;
grant select on public.purchase_requests to authenticated;

-- The signed-in person's profile id (null if not signed in).
create or replace function public.my_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.profiles where user_id = auth.uid();
$$;

create or replace function public.request_to_buy(p_item text, p_message text default '')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.my_profile_id();
  v_seller uuid;
  v_status public.item_status;
  v_id uuid;
begin
  if me is null then
    raise exception 'Log in to send a purchase request.';
  end if;
  select o.seller_id, i.status into v_seller, v_status
  from public.items i join public.outfits o on o.id = i.outfit_id
  where i.id = p_item;
  if not found then
    raise exception 'This piece is no longer listed.';
  end if;
  if v_seller = me then
    raise exception 'You can''t request your own piece.';
  end if;
  if v_status <> 'available' then
    raise exception 'This piece isn''t available right now.';
  end if;
  insert into public.purchase_requests (item_id, buyer_id, seller_id, message)
  values (p_item, me, v_seller, left(btrim(coalesce(p_message, '')), 300))
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'You already have a pending request for this piece.';
end;
$$;

create or replace function public.respond_to_request(p_request uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.my_profile_id();
  r public.purchase_requests%rowtype;
begin
  select * into r from public.purchase_requests where id = p_request for update;
  if not found or me is null or r.seller_id <> me then
    raise exception 'Only the seller can answer this request.';
  end if;
  if r.status <> 'pending' then
    raise exception 'This request was already %.', r.status;
  end if;
  if not p_accept then
    update public.purchase_requests set status = 'declined' where id = r.id;
    return;
  end if;
  if (select status from public.items where id = r.item_id) <> 'available' then
    raise exception 'This piece isn''t available any more, so the request can''t be accepted.';
  end if;
  update public.purchase_requests set status = 'accepted' where id = r.id;
  update public.items set status = 'reserved' where id = r.item_id;
  update public.purchase_requests set status = 'declined'
  where item_id = r.item_id and status = 'pending' and id <> r.id;
end;
$$;

create or replace function public.cancel_purchase_request(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.my_profile_id();
begin
  update public.purchase_requests set status = 'cancelled'
  where id = p_request and buyer_id = me and status = 'pending';
  if not found then
    raise exception 'Only a pending request you sent can be cancelled.';
  end if;
end;
$$;

revoke execute on function public.request_to_buy(text, text),
  public.respond_to_request(uuid, boolean), public.cancel_purchase_request(uuid),
  public.my_profile_id()
  from public, anon;
grant execute on function public.request_to_buy(text, text),
  public.respond_to_request(uuid, boolean), public.cancel_purchase_request(uuid),
  public.my_profile_id()
  to authenticated;

-- Style preferences for the For You feed, private to their owner.
alter table public.profile_private
  add column if not exists style_prefs text[] not null default '{}';

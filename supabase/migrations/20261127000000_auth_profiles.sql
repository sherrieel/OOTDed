-- OOTDed Phase 2: accounts. Every new Supabase Auth user gets a public profile and a private
-- profile row, created by a trigger from the username/display name sent at sign-up.
--
-- Run after 20261126000000_initial_schema.sql in Dashboard -> SQL Editor. Safe to re-run.

-- ---------------------------------------------------------------------------------------------
-- Is a username free? Lets the sign-up form give a clear message before creating the account.
-- ---------------------------------------------------------------------------------------------

create or replace function public.username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select lower(candidate) ~ '^[a-z0-9._]{3,30}$'
    and not exists (select 1 from public.profiles p where p.username = lower(candidate));
$$;

grant execute on function public.username_available(text) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Create the profile rows when a user signs up.
-- If the username is taken the insert fails, and so does the sign-up (the account is not created).
-- ---------------------------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uname text := lower(btrim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  dname text := btrim(coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  pid uuid;
begin
  if uname !~ '^[a-z0-9._]{3,30}$' then
    uname := 'user' || substr(replace(new.id::text, '-', ''), 1, 10);
  end if;
  if dname = '' then
    dname := uname;
  end if;

  insert into public.profiles (user_id, username, display_name, reply_note)
  values (new.id, uname, left(dname, 30), 'New to OOTDed')
  returning id into pid;

  insert into public.profile_private (profile_id) values (pid);
  return new;
end;
$$;

-- Only the auth system calls this.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------------------------
-- Profiles are now created only by the trigger, and usernames are permanent.
-- ---------------------------------------------------------------------------------------------

drop policy if exists "users create their own profile" on public.profiles;
revoke insert on public.profiles from authenticated;
revoke update on public.profiles from authenticated;
grant update (display_name, bio, avatar_url, location) on public.profiles to authenticated;

-- Bio limit matches the app's form (160 characters).
alter table public.profiles drop constraint if exists profiles_bio_check;
alter table public.profiles add constraint profiles_bio_check check (char_length(bio) <= 160);

-- Ship-from state is a 2-letter code (or empty).
alter table public.profile_private drop constraint if exists profile_private_state_check;
alter table public.profile_private
  add constraint profile_private_state_check check (ship_from_state ~ '^([A-Z]{2})?$');

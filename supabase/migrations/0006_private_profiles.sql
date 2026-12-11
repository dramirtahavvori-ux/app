-- 0006: Keep member names and emails private
-- 1. Someone who has signed up but is not approved yet sees only their own profile.
--    Approved members (and admins) see the member list as before.
-- 2. Signing in with a username no longer reveals that person's email to anyone
--    who knows the username: the email is returned only with the right password.
-- Safe to run more than once in the Supabase SQL editor.

create extension if not exists pgcrypto;

-- 1. Profiles: own profile always, everyone else only for approved members
drop policy if exists "profiles are readable for sign in and directory" on public.profiles;
drop policy if exists "profiles readable by self or approved members" on public.profiles;
create policy "profiles readable by self or approved members"
on public.profiles for select to authenticated
using (auth.uid() = id or public.is_approved());

-- 2. Username sign-in: email only with the correct password, with a limit on wrong guesses
create table if not exists public.login_lookup_attempts (
  username text not null,
  attempted_at timestamptz not null default now()
);
create index if not exists idx_login_lookup_attempts on public.login_lookup_attempts(username, attempted_at);
alter table public.login_lookup_attempts enable row level security;
-- No policies: only the function below can read or write this table.

create or replace function public.email_for_login(lookup text, pass text)
returns text
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  name text := lower(trim(coalesce(lookup, '')));
  found_email text;
  hash text;
begin
  if name = '' or coalesce(pass, '') = '' then
    return null;
  end if;

  delete from public.login_lookup_attempts where attempted_at < now() - interval '1 day';

  -- At most 10 wrong passwords per username in 15 minutes
  if (select count(*) from public.login_lookup_attempts
      where username = name and attempted_at > now() - interval '15 minutes') >= 10 then
    return null;
  end if;

  select p.email, u.encrypted_password into found_email, hash
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(p.username) = name
  limit 1;

  if found_email is not null and hash is not null and hash <> '' and crypt(pass, hash) = hash then
    delete from public.login_lookup_attempts where username = name;
    return found_email;
  end if;

  insert into public.login_lookup_attempts (username) values (name);
  return null;
end;
$$;

revoke all on function public.email_for_login(text, text) from public;
grant execute on function public.email_for_login(text, text) to anon, authenticated;

-- Sign-up only needs to know whether a username is free, not whose it is
create or replace function public.username_taken(lookup text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where lower(username) = lower(trim(coalesce(lookup, ''))))
$$;

grant execute on function public.username_taken(text) to anon, authenticated;

-- The old lookup handed out any member's email for a username. Remove it.
drop function if exists public.email_for_username(text);

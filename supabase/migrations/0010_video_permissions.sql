-- 0010: Who may speak and show video in the in-app video room (Daily)
-- Each signed-in member gets a personal Daily meeting token from the database:
-- * Admins and presenters join as hosts: they can talk, show video, share their screen
--   (slides), and allow or stop other people's voice and video during the session.
-- * Attendees join with voice and video off until a host allows them (or until an
--   admin sets "everyone may talk" in the app).
-- Setup (once): add two secrets in Supabase → Project Settings → Vault:
--   daily_api_key    your Daily API key (Daily dashboard → Developers)
--   daily_domain_id  your Daily domain id
-- Without them the app keeps working and simply joins without a token.
-- Safe to run more than once in the Supabase SQL editor.

create extension if not exists pgcrypto;

create or replace function public.base64url(data bytea)
returns text
language sql
immutable
as $$
  select replace(replace(rtrim(replace(encode(data, 'base64'), E'\n', ''), '='), '+', '-'), '/', '_')
$$;

create or replace function public.daily_meeting_token(room text)
returns text
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  api_key text;
  domain_id text;
  me public.profiles;
  host boolean;
  everyone_talks boolean;
  now_s bigint := extract(epoch from now())::bigint;
  header text;
  payload text;
  signature text;
begin
  if not public.is_approved() then
    raise exception 'Only approved members can join the video.';
  end if;
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'daily_api_key' limit 1;
  select decrypted_secret into domain_id from vault.decrypted_secrets where name = 'daily_domain_id' limit 1;
  if coalesce(api_key, '') = '' or coalesce(domain_id, '') = '' or coalesce(room, '') = '' then
    return null;
  end if;

  select * into me from public.profiles where id = auth.uid();
  host := public.is_staff();
  select coalesce((s.access->'video'->>'everyoneCanTalk')::boolean, false) into everyone_talks
    from public.app_settings s where s.id = true;

  header := public.base64url(convert_to('{"alg":"HS256","typ":"JWT"}', 'utf8'));
  payload := public.base64url(convert_to(jsonb_build_object(
    'r', room,
    'd', domain_id,
    'iat', now_s,
    'nbf', now_s - 60,
    'exp', now_s + 6 * 3600,
    'u', coalesce(nullif(me.full_name, ''), me.username),
    'ud', me.id::text,
    'o', host,
    'p', case
      when host then jsonb_build_object('cs', true, 'ca', 'p')
      when everyone_talks then jsonb_build_object('cs', 'v,a')
      else jsonb_build_object('cs', false)
    end
  )::text, 'utf8'));
  signature := public.base64url(hmac(convert_to(header || '.' || payload, 'utf8'), convert_to(api_key, 'utf8'), 'sha256'));
  return header || '.' || payload || '.' || signature;
end;
$$;

revoke all on function public.daily_meeting_token(text) from public, anon;
grant execute on function public.daily_meeting_token(text) to authenticated;

-- Tells the app whether the video setup is complete (never reveals the secrets)
create or replace function public.daily_tokens_ready()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'daily_api_key' and decrypted_secret <> '')
     and exists (select 1 from vault.decrypted_secrets where name = 'daily_domain_id' and decrypted_secret <> '')
$$;

grant execute on function public.daily_tokens_ready() to authenticated;

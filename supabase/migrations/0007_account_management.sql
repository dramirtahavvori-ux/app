-- 0007: Account management by admins, with the owner above all admins
-- * Nobody can see anyone's password (passwords are stored only as one-way hashes).
-- * Admins can manage attendees and presenters: change name, username and login email,
--   set a new password, block, unblock or delete the account.
-- * Admins cannot touch other admins or the owner. Only the owner can manage admins,
--   make someone an admin, or set an admin's password.
-- * Blocked accounts cannot sign in and are signed out at once.
-- * New sign-ups that are not auto-approved (for example not @llu.edu) wait for approval,
--   and the admins get an email about each one.
-- Safe to run more than once in the Supabase SQL editor.

create extension if not exists pgcrypto;

-- 1. Who may manage whom
create or replace function public.can_manage_user(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when auth.uid() is null or target is null or target = auth.uid() then false
    when public.is_owner() then true
    when public.is_admin() then exists (
      select 1 from public.profiles p
      where p.id = target and p.role <> 'admin' and not p.is_owner
    )
    else false
  end
$$;

grant execute on function public.can_manage_user(uuid) to authenticated;

-- 2. Replace the old "admins can change every profile" rule
drop policy if exists "admins manage profiles" on public.profiles;
drop policy if exists "managers update profiles" on public.profiles;
create policy "managers update profiles"
on public.profiles for update to authenticated
using (public.can_manage_user(id))
with check (public.can_manage_user(id) and (role <> 'admin' or public.is_owner()));

-- 3. Keep the login email and blocking in step with the profile
create or replace function public.sync_profile_to_login()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Login email follows the profile email when an admin or the owner changes it
  if new.email is distinct from old.email and coalesce(new.email, '') like '%_@_%' and public.can_manage_user(new.id) then
    update auth.users
      set email = lower(trim(new.email)), email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
      where id = new.id;
  end if;

  -- Blocked (rejected) accounts cannot sign in; unblocking lets them back in
  if new.status is distinct from old.status then
    if new.status = 'rejected' then
      update auth.users set banned_until = 'infinity'::timestamptz, updated_at = now() where id = new.id;
      if to_regclass('auth.sessions') is not null then
        execute 'delete from auth.sessions where user_id = $1' using new.id;
      end if;
    elsif old.status = 'rejected' then
      update auth.users set banned_until = null, updated_at = now() where id = new.id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists sync_profile_to_login on public.profiles;
create trigger sync_profile_to_login after update on public.profiles
for each row execute function public.sync_profile_to_login();

-- 4. Set a new password for someone (the password itself is never visible to anyone)
create or replace function public.admin_set_password(target uuid, new_password text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.can_manage_user(target) then
    raise exception 'You do not have permission to do that.';
  end if;
  if length(coalesce(new_password, '')) < 8 then
    raise exception 'The new password must be at least 8 characters.';
  end if;
  update auth.users
    set encrypted_password = crypt(new_password, gen_salt('bf')), updated_at = now()
    where id = target;
  if to_regclass('auth.sessions') is not null then
    execute 'delete from auth.sessions where user_id = $1' using target;
  end if;
end;
$$;

revoke all on function public.admin_set_password(uuid, text) from public, anon;
grant execute on function public.admin_set_password(uuid, text) to authenticated;

-- 5. Delete an account completely (login and profile)
create or replace function public.admin_delete_user(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_user(target) then
    raise exception 'You do not have permission to do that.';
  end if;
  delete from auth.users where id = target;
  delete from public.profiles where id = target;
end;
$$;

revoke all on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;

-- 6. Email the admins when someone new is waiting for approval
create or replace function public.notify_admins_of_signup()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  cfg jsonb;
  api_key text;
  admin_list jsonb;
  brand text;
  html text;
begin
  if new.status <> 'pending' then
    return new;
  end if;
  begin
    cfg := public.reminder_settings();
    select decrypted_secret into api_key from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
    select jsonb_agg(jsonb_build_object('email', email, 'name', coalesce(nullif(full_name, ''), email)))
      into admin_list
      from public.profiles
      where role = 'admin' and status = 'approved' and email like '%_@_%';
    if api_key is null or api_key = '' or admin_list is null then
      return new;
    end if;
    brand := coalesce(nullif(cfg->>'senderName', ''), 'NephroRounds Studio');
    html := format(
      '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1d2b2a">'
      '<p>A new account is waiting for your approval.</p>'
      '<p><strong>%s</strong><br>Email: %s<br>Username: %s<br>%s %s</p>'
      '<p>Open the app, go to <em>Admin console → Users and access</em>, and approve or reject the request: <a href="%s">%s</a></p></div>',
      public.html_escape(coalesce(nullif(new.full_name, ''), '(no name)')),
      public.html_escape(new.email), public.html_escape(new.username),
      public.html_escape(new.discipline), public.html_escape(new.university),
      public.html_escape(cfg->>'appUrl'), public.html_escape(cfg->>'appUrl'));
    perform net.http_post(
      url := 'https://api.brevo.com/v3/smtp/email',
      body := jsonb_build_object(
        'sender', jsonb_build_object('name', brand, 'email', cfg->>'senderEmail'),
        'to', admin_list,
        'subject', 'New account waiting for approval: ' || coalesce(nullif(new.full_name, ''), new.email),
        'htmlContent', html,
        'tags', jsonb_build_array('signup-approval')),
      headers := jsonb_build_object('api-key', api_key, 'Content-Type', 'application/json', 'accept', 'application/json')
    );
  exception when others then
    -- A problem with email must never stop someone from signing up.
    null;
  end;
  return new;
end;
$$;

drop trigger if exists notify_admins_of_signup on public.profiles;
create trigger notify_admins_of_signup after insert on public.profiles
for each row execute function public.notify_admins_of_signup();

-- 7. Make sure @llu.edu accounts are approved automatically (everyone else waits for approval)
update public.app_settings
set access = jsonb_set(
  coalesce(access, '{}'::jsonb),
  '{autoApproveDomains}',
  coalesce(access->'autoApproveDomains', '[]'::jsonb) || '["llu.edu"]'::jsonb
)
where id = true
  and not (coalesce(access->'autoApproveDomains', '[]'::jsonb) ? 'llu.edu');

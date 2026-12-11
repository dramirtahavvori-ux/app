-- 0011: Live slides
-- An admin or presenter presents a session's PDF slides; everyone's Morning report shows
-- the same slide at the same time, and only the presenter moves to the next slide.
-- Safe to run more than once in the Supabase SQL editor.

create table if not exists public.live_presentation (
  id boolean primary key default true check (id),
  schedule_id uuid references public.schedules(id) on delete set null,
  page integer not null default 1 check (page >= 1),
  active boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.live_presentation (id) values (true) on conflict (id) do nothing;

alter table public.live_presentation enable row level security;

drop policy if exists "members read live presentation" on public.live_presentation;
create policy "members read live presentation" on public.live_presentation for select to authenticated
using (public.is_approved());

drop policy if exists "staff run live presentation" on public.live_presentation;
create policy "staff run live presentation" on public.live_presentation for update to authenticated
using (public.is_staff())
with check (public.is_staff() and updated_by = auth.uid());

-- Send slide changes to everyone right away
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'live_presentation') then
    alter publication supabase_realtime add table public.live_presentation;
  end if;
end $$;

-- Presenters can also answer raised hands during the session
drop policy if exists "admins update hand raises" on public.hand_raises;
create policy "admins update hand raises" on public.hand_raises for update to authenticated
using (public.is_staff()) with check (public.is_staff());
drop policy if exists "admins delete hand raises" on public.hand_raises;
create policy "admins delete hand raises" on public.hand_raises for delete to authenticated
using (public.is_staff());

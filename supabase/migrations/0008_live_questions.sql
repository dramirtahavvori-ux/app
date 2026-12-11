-- 0008: Live questions
-- An admin or presenter opens one question at a time during the session. It appears on
-- everyone's screen at once. Each answer is saved with the server's time and can never
-- be changed. Closing a question stops new answers. Admins and presenters see the results,
-- and may mark a correct answer that only they can see.
-- Safe to run more than once in the Supabase SQL editor.

-- 1. Admins and presenters run the questions
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_app_role() in ('admin'::public.app_role, 'presenter'::public.app_role), false)
$$;

grant execute on function public.is_staff() to authenticated;

-- 2. State of each question: draft (hidden), open (taking answers), closed (answers locked)
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'questions' and column_name = 'live_state'
  ) then
    alter table public.questions
      add column live_state text not null default 'draft'
      check (live_state in ('draft', 'open', 'closed'));
    -- Questions from earlier rounds already have answers: show them as closed.
    update public.questions q set live_state = 'closed'
      where exists (select 1 from public.answers a where a.question_id = q.id);
  end if;
end $$;

alter table public.questions add column if not exists opened_at timestamptz;
alter table public.questions add column if not exists closed_at timestamptz;

drop policy if exists "authenticated read questions" on public.questions;
create policy "authenticated read questions" on public.questions for select to authenticated
using ((active and live_state in ('open', 'closed') and public.is_approved()) or public.is_staff());

create or replace function public.set_question_live_state(qid uuid, new_state text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'Only admins and presenters can open or close questions.';
  end if;
  if new_state not in ('draft', 'open', 'closed') then
    raise exception 'Unknown question state: %', new_state;
  end if;
  update public.questions
  set live_state = new_state,
      opened_at = case
        when new_state = 'open' then coalesce(opened_at, now())
        when new_state = 'draft' then null
        else opened_at end,
      closed_at = case when new_state = 'closed' then now() else null end,
      active = true
  where id = qid;
end;
$$;

revoke all on function public.set_question_live_state(uuid, text) from public, anon;
grant execute on function public.set_question_live_state(uuid, text) to authenticated;

-- 3. Correct answers: visible only to admins and presenters
create table if not exists public.question_keys (
  question_id uuid primary key references public.questions(id) on delete cascade,
  correct_option text not null default ''
);
alter table public.question_keys enable row level security;
drop policy if exists "staff manage question keys" on public.question_keys;
create policy "staff manage question keys" on public.question_keys for all to authenticated
using (public.is_staff()) with check (public.is_admin());

-- 4. Answers: only while the question is open, once per person, never editable
drop policy if exists "users submit own answers once" on public.answers;
create policy "users submit own answers once" on public.answers for insert to authenticated
with check (
  user_id = auth.uid()
  and public.is_approved()
  and exists (select 1 from public.questions q where q.id = question_id and q.live_state = 'open')
);

drop policy if exists "users read own answers admins read all" on public.answers;
create policy "users read own answers admins read all" on public.answers for select to authenticated
using (user_id = auth.uid() or public.is_staff());

-- The answer time always comes from the server, so nobody can backdate an answer.
create or replace function public.stamp_answer_time()
returns trigger
language plpgsql
as $$
begin
  new.submitted_at := now();
  return new;
end;
$$;

drop trigger if exists stamp_answer_time on public.answers;
create trigger stamp_answer_time before insert on public.answers
for each row execute function public.stamp_answer_time();

-- 5. Realtime: send question and answer changes to everyone's screen right away
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'questions') then
      alter publication supabase_realtime add table public.questions;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'answers') then
      alter publication supabase_realtime add table public.answers;
    end if;
  end if;
end $$;

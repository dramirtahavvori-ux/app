-- 0009: Presenters write their own questions
-- Presenters can add questions, set the correct answer, and edit or delete the questions
-- they wrote. Admins can still manage every question. Presenters can open and close any
-- question during the session (from update 0008).
-- Safe to run more than once in the Supabase SQL editor.

create or replace function public.is_presenter()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_app_role() = 'presenter'::public.app_role, false)
$$;

grant execute on function public.is_presenter() to authenticated;

drop policy if exists "presenters add questions" on public.questions;
create policy "presenters add questions" on public.questions for insert to authenticated
with check (public.is_presenter() and created_by = auth.uid());

drop policy if exists "presenters edit own questions" on public.questions;
create policy "presenters edit own questions" on public.questions for update to authenticated
using (public.is_presenter() and created_by = auth.uid())
with check (public.is_presenter() and created_by = auth.uid());

drop policy if exists "presenters delete own questions" on public.questions;
create policy "presenters delete own questions" on public.questions for delete to authenticated
using (public.is_presenter() and created_by = auth.uid());

-- Correct answers: admins for every question, presenters for their own questions
drop policy if exists "staff manage question keys" on public.question_keys;
create policy "staff manage question keys" on public.question_keys for all to authenticated
using (public.is_staff())
with check (
  public.is_admin()
  or (public.is_presenter() and exists (
    select 1 from public.questions q where q.id = question_id and q.created_by = auth.uid()
  ))
);

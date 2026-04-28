-- Revert shared calendar to public-read but restricted write:
-- only event creator OR admin can update/delete.

drop policy if exists "calendar_events_insert_all_authenticated" on public.calendar_events;
drop policy if exists "calendar_events_update_all_authenticated" on public.calendar_events;
drop policy if exists "calendar_events_delete_all_authenticated" on public.calendar_events;

drop policy if exists "calendar_events_insert_own_or_admin" on public.calendar_events;
drop policy if exists "calendar_events_update_own_or_admin" on public.calendar_events;
drop policy if exists "calendar_events_delete_own_or_admin" on public.calendar_events;

create policy "calendar_events_insert_own_or_admin"
  on public.calendar_events
  for insert
  to authenticated
  with check (created_by = auth.uid () or public.is_admin ());

create policy "calendar_events_update_own_or_admin"
  on public.calendar_events
  for update
  to authenticated
  using (created_by = auth.uid () or public.is_admin ())
  with check (created_by = auth.uid () or public.is_admin ());

create policy "calendar_events_delete_own_or_admin"
  on public.calendar_events
  for delete
  to authenticated
  using (created_by = auth.uid () or public.is_admin ());


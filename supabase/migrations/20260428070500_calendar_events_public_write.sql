-- Make shared calendar fully collaborative:
-- any authenticated user can insert/update/delete any meeting.

drop policy if exists "calendar_events_insert_own_or_admin" on public.calendar_events;
drop policy if exists "calendar_events_update_own_or_admin" on public.calendar_events;
drop policy if exists "calendar_events_delete_own_or_admin" on public.calendar_events;

create policy "calendar_events_insert_all_authenticated"
  on public.calendar_events
  for insert
  to authenticated
  with check (true);

create policy "calendar_events_update_all_authenticated"
  on public.calendar_events
  for update
  to authenticated
  using (true)
  with check (true);

create policy "calendar_events_delete_all_authenticated"
  on public.calendar_events
  for delete
  to authenticated
  using (true);


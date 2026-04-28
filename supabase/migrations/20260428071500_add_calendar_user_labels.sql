-- Shared calendar user labels (global colors per user).
-- If a user sets their label color, everyone sees it.

create table if not exists public.calendar_user_labels (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  color text not null,
  updated_at timestamptz not null default now()
);

alter table public.calendar_user_labels enable row level security;

create policy "calendar_user_labels_select_all_authenticated"
  on public.calendar_user_labels
  for select
  to authenticated
  using (true);

-- Users can set their own label color; admins can set any.
create policy "calendar_user_labels_upsert_own_or_admin"
  on public.calendar_user_labels
  for insert
  to authenticated
  with check (user_id = auth.uid () or public.is_admin ());

create policy "calendar_user_labels_update_own_or_admin"
  on public.calendar_user_labels
  for update
  to authenticated
  using (user_id = auth.uid () or public.is_admin ())
  with check (user_id = auth.uid () or public.is_admin ());


-- Shared calendar events (all authenticated users can view to avoid overlaps).
-- NOTE: Uses SECURITY DEFINER trigger to snapshot creator display name so we don't need
-- cross-user reads from `profiles` in the client.

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_by_name text not null default '',
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists calendar_events_starts_at_idx on public.calendar_events (starts_at);
create index if not exists calendar_events_created_by_idx on public.calendar_events (created_by);

alter table public.calendar_events enable row level security;

-- Anyone signed in can see all events (to prevent overlaps).
create policy "calendar_events_select_all_authenticated"
  on public.calendar_events
  for select
  to authenticated
  using (true);

-- Only creators (or admins) can write.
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

-- Snapshot creator name at insert time (so clients don't need cross-user `profiles` reads).
create or replace function public.calendar_events_set_creator_name ()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fname text;
  lname text;
  mail text;
begin
  select p.first_name, p.last_name, p.email into fname, lname, mail
  from public.profiles p
  where p.id = new.created_by;

  new.created_by_name := btrim(concat_ws(' ', nullif(fname, ''), nullif(lname, '')));
  if new.created_by_name is null or new.created_by_name = '' then
    new.created_by_name := coalesce(mail, 'User');
  end if;
  return new;
end;
$$;

revoke all on function public.calendar_events_set_creator_name () from public;
grant execute on function public.calendar_events_set_creator_name () to authenticated, anon;

drop trigger if exists calendar_events_set_creator_name on public.calendar_events;
create trigger calendar_events_set_creator_name
before insert on public.calendar_events
for each row
execute procedure public.calendar_events_set_creator_name ();


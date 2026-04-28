-- Calendar directory RPC: return basic user list to authenticated users
-- without granting broad SELECT on `profiles`.

create or replace function public.calendar_directory ()
returns table (
  id uuid,
  display_name text,
  email text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    coalesce(nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''), p.email) as display_name,
    p.email
  from public.profiles p
  order by lower(coalesce(nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''), p.email));
$$;

revoke all on function public.calendar_directory () from public;
grant execute on function public.calendar_directory () to authenticated;


-- Only show approved users (or admins) in the shared calendar directory.
-- Disapproved users should not appear in the People list.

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
  where p.approved_status = true or p.role = 'admin'
  order by lower(coalesce(nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''), p.email));
$$;


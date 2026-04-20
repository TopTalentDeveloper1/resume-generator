-- Resume generator schema (see README "Database expectations")
-- Run with Supabase CLI: supabase db push / migration up against your project.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.user_role as enum ('user', 'admin');

create type public.work_mode as enum ('remote', 'hybrid', 'onsite');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text,
  middle_name text,
  last_name text,
  role_title text,
  location text,
  email text not null,
  linkedin_url text,
  phone_number text,
  approved_status boolean not null default false,
  role public.user_role not null default 'user'
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  company_name text not null,
  start_date date,
  end_date date,
  title text,
  is_current boolean not null default false,
  work_mode public.work_mode not null,
  location text
);

create table public.educations (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  school_name text not null,
  degree text,
  field_of_study text,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  location text
);

create table public.applied_jobs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  company_name text,
  job_title text,
  job_description text not null,
  resume_name text not null,
  cover_letter_name text not null,
  skills text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index companies_profile_id_idx on public.companies (profile_id);
create index educations_profile_id_idx on public.educations (profile_id);
create index applied_jobs_profile_id_idx on public.applied_jobs (profile_id);
create index applied_jobs_created_at_idx on public.applied_jobs (created_at desc);

-- ---------------------------------------------------------------------------
-- Auth: create profile row when a user signs up (works with email confirmation)
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user ()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    email,
    first_name,
    middle_name,
    last_name,
    role_title,
    location,
    linkedin_url,
    phone_number,
    approved_status,
    role
  )
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'first_name', '')), ''),
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'middle_name', '')), ''),
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'last_name', '')), ''),
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'role_title', '')), ''),
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'location', '')), ''),
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'linkedin_url', '')), ''),
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'phone_number', '')), ''),
    false,
    'user'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute procedure public.handle_new_user ();

-- ---------------------------------------------------------------------------
-- RLS helpers
-- ---------------------------------------------------------------------------

create or replace function public.is_admin ()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select p.role = 'admin'::public.user_role
      from public.profiles p
      where p.id = auth.uid()
    ),
    false
  );
$$;

revoke all on function public.is_admin () from public;
grant execute on function public.is_admin () to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.educations enable row level security;
alter table public.applied_jobs enable row level security;

-- profiles
create policy "profiles_select_own_or_admin"
  on public.profiles
  for select
  to authenticated
  using (auth.uid () = id or public.is_admin ());

create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid () = id);

create policy "profiles_update_own_or_admin"
  on public.profiles
  for update
  to authenticated
  using (auth.uid () = id or public.is_admin ())
  with check (auth.uid () = id or public.is_admin ());

create policy "profiles_delete_admin_not_self"
  on public.profiles
  for delete
  to authenticated
  using (public.is_admin () and auth.uid () is distinct from id);

-- companies
create policy "companies_select_own_or_admin"
  on public.companies
  for select
  to authenticated
  using (profile_id = auth.uid () or public.is_admin ());

create policy "companies_insert_own_or_admin"
  on public.companies
  for insert
  to authenticated
  with check (profile_id = auth.uid () or public.is_admin ());

create policy "companies_update_own_or_admin"
  on public.companies
  for update
  to authenticated
  using (profile_id = auth.uid () or public.is_admin ())
  with check (profile_id = auth.uid () or public.is_admin ());

create policy "companies_delete_own_or_admin"
  on public.companies
  for delete
  to authenticated
  using (profile_id = auth.uid () or public.is_admin ());

-- educations (same pattern)
create policy "educations_select_own_or_admin"
  on public.educations
  for select
  to authenticated
  using (profile_id = auth.uid () or public.is_admin ());

create policy "educations_insert_own_or_admin"
  on public.educations
  for insert
  to authenticated
  with check (profile_id = auth.uid () or public.is_admin ());

create policy "educations_update_own_or_admin"
  on public.educations
  for update
  to authenticated
  using (profile_id = auth.uid () or public.is_admin ())
  with check (profile_id = auth.uid () or public.is_admin ());

create policy "educations_delete_own_or_admin"
  on public.educations
  for delete
  to authenticated
  using (profile_id = auth.uid () or public.is_admin ());

-- applied_jobs
create policy "applied_jobs_select_own_or_admin"
  on public.applied_jobs
  for select
  to authenticated
  using (profile_id = auth.uid () or public.is_admin ());

create policy "applied_jobs_insert_own"
  on public.applied_jobs
  for insert
  to authenticated
  with check (profile_id = auth.uid ());

create policy "applied_jobs_update_own_or_admin"
  on public.applied_jobs
  for update
  to authenticated
  using (profile_id = auth.uid () or public.is_admin ())
  with check (profile_id = auth.uid () or public.is_admin ());

create policy "applied_jobs_delete_own_or_admin"
  on public.applied_jobs
  for delete
  to authenticated
  using (profile_id = auth.uid () or public.is_admin ());

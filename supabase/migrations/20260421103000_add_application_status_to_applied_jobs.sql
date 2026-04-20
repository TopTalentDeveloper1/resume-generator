-- Pipeline status for each saved application (default: applied).
-- Full enum in one place: screening, interview-style stages, offer, rejected vs failed, withdrawn.

do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace where t.typname = 'application_status' and n.nspname = 'public') then
    create type public.application_status as enum (
      'applied',
      'screening',
      'intro_call',
      'take_home',
      'assessment',
      'technical',
      'behavioral',
      'final_round',
      'offer',
      'rejected',
      'failed',
      'withdrawn'
    );
  end if;
end$$;

alter table public.applied_jobs
  add column if not exists status public.application_status not null default 'applied';

create index if not exists applied_jobs_status_idx on public.applied_jobs (status);

-- ---------------------------------------------------------------------------
-- Already-applied databases: the enum was created once with fewer labels.
-- Add missing values (idempotent). You cannot UPDATE rows to a label that
-- was just added in this same transaction (Postgres 55P04); map legacy
-- `interviewing` only when that label exists, and only to `screening` which
-- was always on the old enum — users can set Technical (etc.) in the app.
-- ---------------------------------------------------------------------------

alter type public.application_status add value if not exists 'intro_call';
alter type public.application_status add value if not exists 'take_home';
alter type public.application_status add value if not exists 'assessment';
alter type public.application_status add value if not exists 'technical';
alter type public.application_status add value if not exists 'behavioral';
alter type public.application_status add value if not exists 'final_round';
alter type public.application_status add value if not exists 'failed';

do $$
begin
  if exists (
    select 1
    from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public'
      and t.typname = 'application_status'
      and e.enumlabel = 'interviewing'
  ) then
    execute
      $migrate$
      update public.applied_jobs
      set status = 'screening'::public.application_status
      where status = 'interviewing'::public.application_status
      $migrate$;
  end if;
end$$;

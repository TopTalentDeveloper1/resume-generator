-- Store generated resume / cover letter structure when saving from Resume builder.
alter table public.applied_jobs
  add column if not exists resume_snapshot jsonb;

comment on column public.applied_jobs.resume_snapshot is
  'Structured resume content at save time: summary, skills, work history, education, cover letter (JSON).';

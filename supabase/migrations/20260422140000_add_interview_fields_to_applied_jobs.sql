-- Optional interview metadata for applied jobs (meeting link + interviewer details).
alter table public.applied_jobs
  add column if not exists interview_meeting_link text,
  add column if not exists interviewer_name text,
  add column if not exists interviewer_country text,
  add column if not exists interviewer_linkedin_url text,
  add column if not exists interview_notes text;

comment on column public.applied_jobs.interview_meeting_link is 'Optional interview meeting URL (Zoom/Teams/Meet).';
comment on column public.applied_jobs.interviewer_name is 'Optional interviewer name for the saved interview.';
comment on column public.applied_jobs.interviewer_country is 'Optional interviewer location/country.';
comment on column public.applied_jobs.interviewer_linkedin_url is 'Optional LinkedIn profile URL of interviewer.';
comment on column public.applied_jobs.interview_notes is 'Optional freeform interview notes.';


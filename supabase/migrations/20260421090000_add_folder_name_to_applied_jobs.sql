-- Add folder_name to applied_jobs and backfill from existing filenames.
-- Folder name corresponds to the subfolder created on download (resume.docx/resume.pdf/coverletter.txt).

alter table public.applied_jobs
  add column if not exists folder_name text;

-- Backfill: ResumeBuilder historically saved `${baseName}_resume.docx`
update public.applied_jobs
set folder_name = nullif(regexp_replace(resume_name, '_resume\.docx$', '', 'i'), '')
where (folder_name is null or btrim(folder_name) = '')
  and resume_name is not null
  and btrim(resume_name) <> '';

-- Fallback: cover letter saved `${baseName}_cover-letter.txt`
update public.applied_jobs
set folder_name = nullif(regexp_replace(cover_letter_name, '_cover-letter\.txt$', '', 'i'), '')
where (folder_name is null or btrim(folder_name) = '')
  and cover_letter_name is not null
  and btrim(cover_letter_name) <> '';

-- Ensure non-null going forward.
update public.applied_jobs
set folder_name = ''
where folder_name is null;

alter table public.applied_jobs
  alter column folder_name set not null;

create index if not exists applied_jobs_folder_name_idx on public.applied_jobs (folder_name);


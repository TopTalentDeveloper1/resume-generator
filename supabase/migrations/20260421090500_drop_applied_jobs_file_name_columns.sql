-- Drop redundant file name columns. Files are stored as:
--   <folder_name>/resume.docx
--   <folder_name>/resume.pdf
--   <folder_name>/coverletter.txt

alter table public.applied_jobs
  drop column if exists resume_name;

alter table public.applied_jobs
  drop column if exists cover_letter_name;


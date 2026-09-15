-- Adds a postal code to the candidate profile.
--
-- Many ATS products key candidate location matching off a postal code rather than a free-text
-- city string, so the resume header now renders "New York, NY 10001" when this is present.
-- Nullable so existing rows stay valid; the Profile form enforces it for new and edited profiles.

alter table public.profiles
  add column if not exists zip_code text;

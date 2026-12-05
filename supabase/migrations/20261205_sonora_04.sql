-- SONORA DIGITAL 0.4
-- Run this once in Supabase SQL Editor before deploying the matching frontend changes.

alter table public.artist_profiles
  add column if not exists avatar_url text,
  add column if not exists instagram_url text,
  add column if not exists spotify_url text,
  add column if not exists youtube_url text;

alter table public.release_submissions
  add column if not exists upc text,
  add column if not exists upc_verified boolean not null default false;

create index if not exists release_submissions_status_idx
  on public.release_submissions(status);

-- UPC/GTIN verification in the app checks the numeric length and check digit.
-- It does not replace verification against GS1 or a distributor's catalog.

-- Enable realtime status notifications for artist release cards.
do $$
begin
  alter publication supabase_realtime add table public.release_submissions;
exception
  when duplicate_object then null;
end $$;

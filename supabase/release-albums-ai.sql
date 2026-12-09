-- SONORA DIGITAL: multi-track releases and AI disclosure
-- Run once in Supabase SQL Editor after releases.sql.

alter table public.release_submissions
  add column if not exists tracklist jsonb not null default '[]'::jsonb,
  add column if not exists ai_used boolean not null default false,
  add column if not exists ai_components text[] not null default '{}';

alter table public.release_submissions
  drop constraint if exists release_submissions_ai_components_check;

alter table public.release_submissions
  add constraint release_submissions_ai_components_check
  check (
    ai_components <@ array['vocal','music','lyrics','cover','other']::text[]
  );

-- Keep legacy single-track rows valid; new multi-track submissions store
-- each track's title, track_number, featuring, ISRC and private audio_path
-- in tracklist. Existing audio_path remains populated for singles.

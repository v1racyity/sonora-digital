alter table public.release_submissions
  add column if not exists original_release_date date,
  add column if not exists release_year integer,
  add column if not exists moderator_comment text,
  add column if not exists cover_ai_used boolean not null default false;

alter table public.release_submissions
  drop constraint if exists release_submissions_status_check;

alter table public.release_submissions
  add constraint release_submissions_status_check
  check (status in ('draft','submitted','in_review','needs_changes','approved','delivered','rejected'));

drop policy if exists "Artists update own draft release submissions" on public.release_submissions;
create policy "Artists update own draft release submissions"
on public.release_submissions for update to authenticated
using (user_id = (select auth.uid()) and status in ('draft','needs_changes'))
with check (user_id = (select auth.uid()) and status in ('draft','submitted','needs_changes'));

comment on column public.release_submissions.tracklist is 'JSONB array of track metadata and private Supabase Storage audio paths for multi-track releases.';
comment on column public.release_submissions.original_release_date is 'Original release date when reissuing previously released music.';
comment on column public.release_submissions.moderator_comment is 'Artist-provided note for SonoraLab moderation.';

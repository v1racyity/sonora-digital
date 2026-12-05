-- SONORA DIGITAL: artist release submissions
-- Run once in Supabase SQL Editor.

create table if not exists public.release_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  artist_name text not null,
  track_title text not null,
  version text,
  primary_artist text not null,
  featuring text,
  genre text not null,
  language text,
  release_type text not null default 'single' check (release_type in ('single','ep','album')),
  release_date date,
  label_name text not null default 'SONORA DIGITAL',
  upc text,
  isrc text,
  cover_path text,
  audio_path text,
  notes text,
  status text not null default 'submitted' check (status in ('submitted','in_review','needs_changes','approved','delivered','rejected')),
  admin_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists release_submissions_user_created_idx
  on public.release_submissions(user_id, created_at desc);

alter table public.release_submissions enable row level security;
grant select, insert, update on public.release_submissions to authenticated;

drop policy if exists "Artists view own release submissions" on public.release_submissions;
create policy "Artists view own release submissions"
on public.release_submissions for select to authenticated
using (user_id = auth.uid() or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Artists create own release submissions" on public.release_submissions;
create policy "Artists create own release submissions"
on public.release_submissions for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "Artists update own draft release submissions" on public.release_submissions;
create policy "Artists update own draft release submissions"
on public.release_submissions for update to authenticated
using (user_id = auth.uid() and status = 'needs_changes')
with check (user_id = auth.uid());

drop policy if exists "Admins update release submissions" on public.release_submissions;
create policy "Admins update release submissions"
on public.release_submissions for update to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sonora-releases',
  'sonora-releases',
  false,
  104857600,
  array['image/jpeg','image/png','image/webp','audio/wav','audio/x-wav','audio/mpeg','audio/flac','audio/mp4']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 104857600,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Artists upload own release assets" on storage.objects;
create policy "Artists upload own release assets"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'sonora-releases'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Artists read own release assets" on storage.objects;
create policy "Artists read own release assets"
on storage.objects for select to authenticated
using (
  bucket_id = 'sonora-releases'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
);

drop policy if exists "Artists update own release assets" on storage.objects;
create policy "Artists update own release assets"
on storage.objects for update to authenticated
using (bucket_id = 'sonora-releases' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'sonora-releases' and (storage.foldername(name))[1] = auth.uid()::text);


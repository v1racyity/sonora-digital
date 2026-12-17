-- SonoraLab curated playlists
create table if not exists public.sonora_playlists (
 id uuid primary key default gen_random_uuid(), name text not null, description text,
 is_published boolean not null default true, created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create table if not exists public.sonora_playlist_tracks (
 id uuid primary key default gen_random_uuid(), playlist_id uuid not null references public.sonora_playlists(id) on delete cascade,
 release_id uuid references public.release_submissions(id) on delete set null, track_title text not null, artist_name text not null,
 cover_path text, position integer not null default 0, created_at timestamptz not null default now(),
 unique(playlist_id,release_id)
);
create index if not exists sonora_playlist_tracks_playlist_idx on public.sonora_playlist_tracks(playlist_id,position,created_at);
alter table public.sonora_playlists enable row level security;
alter table public.sonora_playlist_tracks enable row level security;
grant select,insert,update,delete on public.sonora_playlists to authenticated;
grant select,insert,update,delete on public.sonora_playlist_tracks to authenticated;
drop policy if exists "Artists view published Sonora playlists" on public.sonora_playlists;
create policy "Artists view published Sonora playlists" on public.sonora_playlists for select to authenticated using(is_published=true or (auth.jwt()->'app_metadata'->>'role')='admin');
drop policy if exists "Admins manage Sonora playlists" on public.sonora_playlists;
create policy "Admins manage Sonora playlists" on public.sonora_playlists for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
drop policy if exists "Artists view tracks in published playlists" on public.sonora_playlist_tracks;
create policy "Artists view tracks in published playlists" on public.sonora_playlist_tracks for select to authenticated using(exists(select 1 from public.sonora_playlists p where p.id=playlist_id and p.is_published=true));
drop policy if exists "Admins manage playlist tracks" on public.sonora_playlist_tracks;
create policy "Admins manage playlist tracks" on public.sonora_playlist_tracks for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');

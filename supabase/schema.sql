-- SONORA DIGITAL: public artist application intake
create table if not exists public.artist_applications (
  id uuid primary key default gen_random_uuid(),
  artist_name text not null,
  email text not null,
  country text,
  genre text not null,
  music_links text not null,
  about text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.artist_applications enable row level security;

-- Anyone may submit an application, but cannot choose its initial status.
grant insert on table public.artist_applications to anon, authenticated;

drop policy if exists "Anyone can submit pending artist applications" on public.artist_applications;
create policy "Anyone can submit pending artist applications"
on public.artist_applications
for insert
to anon, authenticated
with check (status = 'pending');

-- Only authenticated users whose Supabase Auth app_metadata role is admin
-- may read applications or update their review status.
grant select, update on table public.artist_applications to authenticated;

drop policy if exists "Admins can view artist applications" on public.artist_applications;
create policy "Admins can view artist applications"
on public.artist_applications
for select
to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update artist applications" on public.artist_applications;
create policy "Admins can update artist applications"
on public.artist_applications
for update
to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

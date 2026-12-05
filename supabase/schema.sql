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

grant insert on table public.artist_applications to anon, authenticated;

drop policy if exists "Anyone can submit pending artist applications" on public.artist_applications;
create policy "Anyone can submit pending artist applications"
on public.artist_applications
for insert
to anon, authenticated
with check (status = 'pending');

-- No public SELECT, UPDATE, or DELETE policies are created.
-- Review applications later through a protected admin workflow.

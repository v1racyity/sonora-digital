-- SONORA DIGITAL: user ban history
create table if not exists public.user_bans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  artist_name text,
  reason text not null,
  duration text not null check (duration in ('1d','7d','30d','permanent')),
  banned_by uuid not null,
  banned_at timestamptz not null default now(),
  expires_at timestamptz,
  lifted_at timestamptz,
  lifted_by uuid
);
alter table public.user_bans enable row level security;
drop policy if exists "Admins manage user bans" on public.user_bans;
create policy "Admins manage user bans" on public.user_bans
for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- SONORA DIGITAL 0.5 — SONORA VERIFIED
-- Run once in the Supabase SQL Editor.

alter table public.artist_profiles
  add column if not exists is_verified boolean not null default false;

grant select, update on public.artist_profiles to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'artist_profiles'
      and policyname = 'Admins read artist profiles for verification'
  ) then
    create policy "Admins read artist profiles for verification"
      on public.artist_profiles
      for select
      to authenticated
      using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'artist_profiles'
      and policyname = 'Admins update artist verification'
  ) then
    create policy "Admins update artist verification"
      on public.artist_profiles
      for update
      to authenticated
      using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
      with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
  end if;
end $$;

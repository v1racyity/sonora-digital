-- SONORA DIGITAL: artist applications, admin review and artist accounts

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
on public.artist_applications for insert to anon, authenticated
with check (status = 'pending');

grant select, update on table public.artist_applications to authenticated;

drop policy if exists "Admins can view artist applications" on public.artist_applications;
create policy "Admins can view artist applications"
on public.artist_applications for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update artist applications" on public.artist_applications;
create policy "Admins can update artist applications"
on public.artist_applications for update to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- A profile is created automatically only when an approved application matches
-- the email used for Supabase Auth sign-up.
create table if not exists public.artist_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  application_id uuid not null unique references public.artist_applications(id) on delete cascade,
  artist_name text not null,
  country text,
  genre text,
  music_links text,
  about text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.artist_profiles enable row level security;
grant select, update on public.artist_profiles to authenticated;

drop policy if exists "Artists can view their own profile" on public.artist_profiles;
create policy "Artists can view their own profile"
on public.artist_profiles for select to authenticated
using (user_id = auth.uid());

drop policy if exists "Artists can update their own profile" on public.artist_profiles;
create policy "Artists can update their own profile"
on public.artist_profiles for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "Admins can view artist profiles" on public.artist_profiles;
create policy "Admins can view artist profiles"
on public.artist_profiles for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create or replace function public.create_sonora_artist_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  approved_application public.artist_applications%rowtype;
begin
  if coalesce(new.raw_app_meta_data ->> 'role', '') = 'admin' then
    return new;
  end if;

  select *
    into approved_application
    from public.artist_applications
   where lower(trim(email)) = lower(trim(new.email))
     and status = 'approved'
     and not exists (
       select 1 from public.artist_profiles p
        where p.application_id = artist_applications.id
     )
   order by created_at desc
   limit 1;

  if approved_application.id is null then
    raise exception 'SONORA_APPLICATION_NOT_APPROVED';
  end if;

  insert into public.artist_profiles (
    user_id, application_id, artist_name, country, genre, music_links, about
  ) values (
    new.id,
    approved_application.id,
    approved_application.artist_name,
    approved_application.country,
    approved_application.genre,
    approved_application.music_links,
    approved_application.about
  );

  return new;
end;
$$;

drop trigger if exists on_sonora_artist_signup on auth.users;
create trigger on_sonora_artist_signup
after insert on auth.users
for each row execute procedure public.create_sonora_artist_profile();


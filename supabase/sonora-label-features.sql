-- SONORA DIGITAL: label features (Charts, Premiere, Radar, Timeline, Showcase, Certificates)
-- Run once in Supabase SQL Editor after release-albums-ai.sql and artist experience migrations.

alter table public.release_submissions
  add column if not exists showcase_featured boolean not null default false;

create table if not exists public.release_status_events (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.release_submissions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now()
);
create index if not exists release_status_events_user_idx
  on public.release_status_events(user_id, changed_at desc);
alter table public.release_status_events enable row level security;
grant select on public.release_status_events to authenticated;

drop policy if exists "Artists and admins read release timeline" on public.release_status_events;
create policy "Artists and admins read release timeline"
on public.release_status_events for select to authenticated
using (user_id = auth.uid() or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create or replace function public.sonora_log_release_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status is distinct from new.status then
    insert into public.release_status_events(release_id,user_id,old_status,new_status,changed_by)
    values(new.id,new.user_id,old.status,new.status,auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists sonora_release_status_log on public.release_submissions;
create trigger sonora_release_status_log
after update of status on public.release_submissions
for each row execute function public.sonora_log_release_status();

-- Seed one baseline event for existing releases so their current status is visible.
insert into public.release_status_events(release_id,user_id,old_status,new_status,changed_by,changed_at)
select r.id,r.user_id,null,r.status,null,coalesce(r.updated_at,r.created_at)
from public.release_submissions r
where not exists (
  select 1 from public.release_status_events e where e.release_id=r.id
);

create table if not exists public.artist_certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  artist_name text not null,
  title text not null,
  description text,
  issued_by uuid references auth.users(id) on delete set null,
  issued_at timestamptz not null default now()
);
create index if not exists artist_certificates_user_idx
  on public.artist_certificates(user_id, issued_at desc);
alter table public.artist_certificates enable row level security;
grant select, insert on public.artist_certificates to authenticated;

drop policy if exists "Artists and admins read certificates" on public.artist_certificates;
create policy "Artists and admins read certificates"
on public.artist_certificates for select to authenticated
using (user_id=auth.uid() or (auth.jwt() -> 'app_metadata' ->> 'role')='admin');

drop policy if exists "Only admins issue certificates" on public.artist_certificates;
create policy "Only admins issue certificates"
on public.artist_certificates for insert to authenticated
with check ((auth.jwt() -> 'app_metadata' ->> 'role')='admin' and issued_by=auth.uid());

create or replace function public.sonora_get_charts()
returns table(artist_name text, delivered_count bigint, latest_release text)
language sql stable security definer set search_path=public as $$
  select r.artist_name, count(*)::bigint,
    (select latest.track_title from public.release_submissions latest
     where latest.artist_name=r.artist_name and latest.status='delivered'
     order by latest.created_at desc limit 1)
  from public.release_submissions r
  where r.status='delivered'
  group by r.artist_name
  order by count(*) desc, r.artist_name asc
  limit 50;
$$;

create or replace function public.sonora_get_premieres()
returns table(id uuid, artist_name text, track_title text, release_type text, release_date date, genre text, status text)
language sql stable security definer set search_path=public as $$
  select r.id,r.artist_name,r.track_title,r.release_type,r.release_date,r.genre,r.status
  from public.release_submissions r
  where r.release_date >= current_date and r.status in ('approved','delivered')
  order by r.release_date asc
  limit 100;
$$;

create or replace function public.sonora_get_radar()
returns table(artist_name text, country text, genre text, avatar_url text, is_verified boolean, delivered_count bigint)
language sql stable security definer set search_path=public as $$
  select p.artist_name,p.country,p.genre,p.avatar_url,p.is_verified,
    count(r.id) filter (where r.status='delivered')::bigint
  from public.artist_profiles p
  left join public.release_submissions r on r.user_id=p.user_id
  group by p.user_id,p.artist_name,p.country,p.genre,p.avatar_url,p.is_verified
  order by count(r.id) filter (where r.status='delivered') desc, p.artist_name asc
  limit 100;
$$;

create or replace function public.sonora_get_showcase()
returns table(id uuid, artist_name text, track_title text, release_type text, genre text)
language sql stable security definer set search_path=public as $$
  select r.id,r.artist_name,r.track_title,r.release_type,r.genre
  from public.release_submissions r
  where r.status='delivered' and r.showcase_featured=true
  order by r.updated_at desc
  limit 100;
$$;

create or replace function public.sonora_get_timeline(target_user uuid default null)
returns table(id uuid, release_id uuid, artist_name text, track_title text, old_status text, new_status text, changed_at timestamptz)
language sql stable security definer set search_path=public as $$
  select e.id,e.release_id,r.artist_name,r.track_title,e.old_status,e.new_status,e.changed_at
  from public.release_status_events e
  join public.release_submissions r on r.id=e.release_id
  where (
    (coalesce(target_user,auth.uid())=auth.uid() and e.user_id=auth.uid())
    or (auth.jwt() -> 'app_metadata' ->> 'role')='admin'
  )
  order by e.changed_at desc
  limit 200;
$$;

revoke all on function public.sonora_get_charts() from public;
revoke all on function public.sonora_get_premieres() from public;
revoke all on function public.sonora_get_radar() from public;
revoke all on function public.sonora_get_showcase() from public;
revoke all on function public.sonora_get_timeline(uuid) from public;
grant execute on function public.sonora_get_charts() to authenticated;
grant execute on function public.sonora_get_premieres() to authenticated;
grant execute on function public.sonora_get_radar() to authenticated;
grant execute on function public.sonora_get_showcase() to authenticated;
grant execute on function public.sonora_get_timeline(uuid) to authenticated;

-- SONORA DIGITAL 0.5 — ARTIST EXPERIENCE
-- Run once in Supabase SQL Editor after the 0.5 verified migration.

create table if not exists public.artist_lyrics (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null unique references public.release_submissions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  lyrics text not null default '',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists artist_lyrics_user_idx on public.artist_lyrics(user_id);
alter table public.artist_lyrics enable row level security;
grant select, insert, update, delete on public.artist_lyrics to authenticated;

drop policy if exists "Artists and admins read lyrics" on public.artist_lyrics;
create policy "Artists and admins read lyrics" on public.artist_lyrics for select to authenticated
using (user_id = auth.uid() or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Artists and admins insert lyrics" on public.artist_lyrics;
create policy "Artists and admins insert lyrics" on public.artist_lyrics for insert to authenticated
with check (
  ((user_id = auth.uid()) and exists (
    select 1 from public.release_submissions r where r.id = release_id and r.user_id = auth.uid()
  )) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

drop policy if exists "Artists and admins update lyrics" on public.artist_lyrics;
create policy "Artists and admins update lyrics" on public.artist_lyrics for update to authenticated
using (user_id = auth.uid() or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check (
  ((user_id = auth.uid()) and exists (
    select 1 from public.release_submissions r where r.id = release_id and r.user_id = auth.uid()
  )) or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

drop policy if exists "Artists and admins delete lyrics" on public.artist_lyrics;
create policy "Artists and admins delete lyrics" on public.artist_lyrics for delete to authenticated
using (user_id = auth.uid() or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create table if not exists public.artist_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text,
  notification_type text not null default 'general',
  related_release_id uuid references public.release_submissions(id) on delete set null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists artist_notifications_user_idx on public.artist_notifications(user_id, created_at desc);
alter table public.artist_notifications enable row level security;
grant select, insert on public.artist_notifications to authenticated;
grant update (is_read) on public.artist_notifications to authenticated;

drop policy if exists "Artists and admins read notifications" on public.artist_notifications;
create policy "Artists and admins read notifications" on public.artist_notifications for select to authenticated
using (user_id = auth.uid() or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins send notifications" on public.artist_notifications;
create policy "Admins send notifications" on public.artist_notifications for insert to authenticated
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Artists mark own notifications read" on public.artist_notifications;
create policy "Artists mark own notifications read" on public.artist_notifications for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.achievement_definitions (
  achievement_key text primary key,
  title text not null,
  description text not null,
  icon text not null default 'star',
  created_at timestamptz not null default now()
);
create table if not exists public.artist_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_key text not null references public.achievement_definitions(achievement_key) on delete cascade,
  awarded_at timestamptz not null default now(),
  unique(user_id, achievement_key)
);
create index if not exists artist_achievements_user_idx on public.artist_achievements(user_id);
alter table public.achievement_definitions enable row level security;
alter table public.artist_achievements enable row level security;
grant select on public.achievement_definitions to authenticated;
grant select, insert, delete on public.artist_achievements to authenticated;

drop policy if exists "Authenticated read achievement definitions" on public.achievement_definitions;
create policy "Authenticated read achievement definitions" on public.achievement_definitions for select to authenticated using (true);
drop policy if exists "Artists and admins read achievements" on public.artist_achievements;
create policy "Artists and admins read achievements" on public.artist_achievements for select to authenticated
using (user_id = auth.uid() or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admins manage artist achievements" on public.artist_achievements;
create policy "Admins manage artist achievements" on public.artist_achievements for insert to authenticated
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admins delete artist achievements" on public.artist_achievements;
create policy "Admins delete artist achievements" on public.artist_achievements for delete to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

insert into public.achievement_definitions (achievement_key,title,description,icon) values
('first_release','Первый релиз','Ты отправил свой первый релиз в SONORA DIGITAL.','disc'),
('five_releases','Пять релизов','В твоём каталоге уже пять релизов.','award'),
('complete_profile','Открытая история','Ты заполнил информацию о себе.','user-check')
on conflict (achievement_key) do update set title=excluded.title,description=excluded.description,icon=excluded.icon;

create or replace function public.sonora_refresh_achievements(target_user uuid)
returns void language plpgsql security definer set search_path=public as $$
declare release_count integer; profile_row public.artist_profiles%rowtype;
begin
  select count(*) into release_count from public.release_submissions where user_id=target_user;
  insert into public.artist_achievements(user_id,achievement_key) select target_user,'first_release'
    where release_count>=1 on conflict(user_id,achievement_key) do nothing;
  insert into public.artist_achievements(user_id,achievement_key) select target_user,'five_releases'
    where release_count>=5 on conflict(user_id,achievement_key) do nothing;
  select * into profile_row from public.artist_profiles where user_id=target_user;
  if found and coalesce(trim(profile_row.artist_name),'')<>'' and coalesce(trim(profile_row.genre),'')<>'' and coalesce(trim(profile_row.about),'')<>'' then
    insert into public.artist_achievements(user_id,achievement_key) values(target_user,'complete_profile')
    on conflict(user_id,achievement_key) do nothing;
  end if;
end; $$;

revoke all on function public.sonora_refresh_achievements(uuid) from public, anon, authenticated;

create or replace function public.sonora_award_release_achievements()
returns trigger language plpgsql security definer set search_path=public as $$
begin perform public.sonora_refresh_achievements(new.user_id); return new; end; $$;
drop trigger if exists sonora_release_achievements on public.release_submissions;
create trigger sonora_release_achievements after insert on public.release_submissions
for each row execute function public.sonora_award_release_achievements();

create or replace function public.sonora_award_profile_achievements()
returns trigger language plpgsql security definer set search_path=public as $$
begin perform public.sonora_refresh_achievements(new.user_id); return new; end; $$;
drop trigger if exists sonora_profile_achievements on public.artist_profiles;
create trigger sonora_profile_achievements after insert or update on public.artist_profiles
for each row execute function public.sonora_award_profile_achievements();

do $$ declare artist record; begin
  for artist in select user_id from public.artist_profiles loop
    perform public.sonora_refresh_achievements(artist.user_id);
  end loop;
end; $$;

create or replace view public.artist_release_stats with (security_invoker=true) as
select user_id,count(*)::integer as total_releases,
count(*) filter(where status='submitted')::integer as submitted,
count(*) filter(where status='in_review')::integer as in_review,
count(*) filter(where status='needs_changes')::integer as needs_changes,
count(*) filter(where status='approved')::integer as approved,
count(*) filter(where status='delivered')::integer as delivered,
count(*) filter(where status='rejected')::integer as rejected,
max(created_at) as last_release_at
from public.release_submissions group by user_id;
grant select on public.artist_release_stats to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.artist_notifications;
exception when duplicate_object then null;
end; $$;

-- Keep the achievement helper callable only by its trusted triggers.

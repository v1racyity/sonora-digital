-- SONORA DIGITAL · SMART LINKS
-- Run once in Supabase SQL Editor.

create table if not exists public.smart_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique,
  release_title text not null,
  upc text,
  artist_name text not null,
  cover_url text,
  platform_links jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.smart_links add column if not exists upc text;

create table if not exists public.smart_link_clicks (
  id uuid primary key default gen_random_uuid(),
  smart_link_id uuid not null references public.smart_links(id) on delete cascade,
  platform text not null default 'page',
  clicked_at timestamptz not null default now()
);

create index if not exists smart_links_user_id_idx on public.smart_links(user_id);
create index if not exists smart_links_slug_idx on public.smart_links(slug);
create index if not exists smart_link_clicks_link_id_idx on public.smart_link_clicks(smart_link_id);

alter table public.smart_links enable row level security;
alter table public.smart_link_clicks enable row level security;

drop policy if exists "Artists manage own smart links" on public.smart_links;
create policy "Artists manage own smart links"
on public.smart_links for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Public can view active smart links" on public.smart_links;
create policy "Public can view active smart links"
on public.smart_links for select to anon, authenticated
using (is_active = true);

drop policy if exists "Public can record smart link clicks" on public.smart_link_clicks;
create policy "Public can record smart link clicks"
on public.smart_link_clicks for insert to anon, authenticated
with check (
  exists (
    select 1 from public.smart_links
    where smart_links.id = smart_link_id and smart_links.is_active = true
  )
);

drop policy if exists "Artists can view clicks for own smart links" on public.smart_link_clicks;
create policy "Artists can view clicks for own smart links"
on public.smart_link_clicks for select to authenticated
using (
  exists (
    select 1 from public.smart_links
    where smart_links.id = smart_link_id and smart_links.user_id = auth.uid()
  )
);

grant select, insert, update, delete on public.smart_links to authenticated;
grant select on public.smart_links to anon;
grant select on public.smart_link_clicks to authenticated;
grant insert on public.smart_link_clicks to anon, authenticated;


-- Cover artwork uploads for Smart Links
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('smart-link-covers', 'smart-link-covers', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Artists upload own smart link covers" on storage.objects;
create policy "Artists upload own smart link covers"
on storage.objects for insert to authenticated
with check (bucket_id = 'smart-link-covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Artists update own smart link covers" on storage.objects;
create policy "Artists update own smart link covers"
on storage.objects for update to authenticated
using (bucket_id = 'smart-link-covers' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'smart-link-covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Artists delete own smart link covers" on storage.objects;
create policy "Artists delete own smart link covers"
on storage.objects for delete to authenticated
using (bucket_id = 'smart-link-covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Public can view smart link covers" on storage.objects;
create policy "Public can view smart link covers"
on storage.objects for select to anon, authenticated
using (bucket_id = 'smart-link-covers');

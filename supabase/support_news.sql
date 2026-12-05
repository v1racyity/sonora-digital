-- SONORA DIGITAL: support chat and news
-- Run once in Supabase SQL Editor.

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  category text not null default 'other',
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists support_tickets_user_created_idx
  on public.support_tickets(user_id, created_at desc);

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint support_message_body_not_empty check (length(trim(body)) > 0)
);

create index if not exists support_messages_ticket_created_idx
  on public.support_messages(ticket_id, created_at asc);

create table if not exists public.news_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  image_url text,
  published boolean not null default false,
  author_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists news_posts_published_created_idx
  on public.news_posts(published, created_at desc);

alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
alter table public.news_posts enable row level security;

grant select, insert, update on public.support_tickets to authenticated;
grant select, insert on public.support_messages to authenticated;
grant select, insert, update, delete on public.news_posts to authenticated;

drop policy if exists "Artists and admins can view support tickets" on public.support_tickets;
create policy "Artists and admins can view support tickets"
on public.support_tickets for select to authenticated
using (
  user_id = auth.uid()
  or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

drop policy if exists "Artists can create own support tickets" on public.support_tickets;
create policy "Artists can create own support tickets"
on public.support_tickets for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists "Admins can update support tickets" on public.support_tickets;
create policy "Admins can update support tickets"
on public.support_tickets for update to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Ticket participants can view messages" on public.support_messages;
create policy "Ticket participants can view messages"
on public.support_messages for select to authenticated
using (
  exists (
    select 1 from public.support_tickets t
    where t.id = ticket_id
      and (
        t.user_id = auth.uid()
        or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
      )
  )
);

drop policy if exists "Ticket participants can send messages" on public.support_messages;
create policy "Ticket participants can send messages"
on public.support_messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and exists (
    select 1 from public.support_tickets t
    where t.id = ticket_id
      and (
        t.user_id = auth.uid()
        or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
      )
      and t.status <> 'resolved'
  )
);

drop policy if exists "Everyone can read published news" on public.news_posts;
create policy "Everyone can read published news"
on public.news_posts for select to authenticated
using (
  published = true
  or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

drop policy if exists "Admins can create news" on public.news_posts;
create policy "Admins can create news"
on public.news_posts for insert to authenticated
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update news" on public.news_posts;
create policy "Admins can update news"
on public.news_posts for update to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can delete news" on public.news_posts;
create policy "Admins can delete news"
on public.news_posts for delete to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Enable Supabase Realtime for live support conversations.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'support_messages'
  ) then
    alter publication supabase_realtime add table public.support_messages;
  end if;
end $$;

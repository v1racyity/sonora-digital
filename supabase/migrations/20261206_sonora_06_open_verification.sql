-- SONORA DIGITAL 0.6 — OPEN VERIFICATION
-- Run once in Supabase SQL Editor. Keeps the existing artist_profiles.is_verified badge.

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  review_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists verification_requests_user_created_idx
  on public.verification_requests(user_id, created_at desc);
create index if not exists verification_requests_pending_idx
  on public.verification_requests(created_at desc) where status = 'pending';
create unique index if not exists verification_requests_one_pending_per_artist
  on public.verification_requests(user_id) where status = 'pending';

alter table public.verification_requests enable row level security;
grant select, insert on public.verification_requests to authenticated;

drop policy if exists "Artists read own verification requests" on public.verification_requests;
create policy "Artists read own verification requests"
  on public.verification_requests for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Admins read verification requests" on public.verification_requests;
create policy "Admins read verification requests"
  on public.verification_requests for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Eligible artists submit verification requests" on public.verification_requests;
create policy "Eligible artists submit verification requests"
  on public.verification_requests for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.artist_profiles p
      where p.user_id = auth.uid()
        and coalesce(trim(p.artist_name), '') <> ''
        and coalesce(trim(p.genre), '') <> ''
        and coalesce(trim(p.about), '') <> ''
        and coalesce(trim(p.avatar_url), '') <> ''
    )
    and exists (
      select 1 from public.release_submissions r
      where r.user_id = auth.uid() and r.status = 'delivered'
    )
  );

create or replace function public.sonora_review_verification(
  p_request_id uuid,
  p_decision text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  request_row public.verification_requests%rowtype;
  artist_label text;
begin
  if (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'SONORA_ADMIN_ONLY';
  end if;

  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'SONORA_INVALID_VERIFICATION_DECISION';
  end if;

  select * into request_row
    from public.verification_requests
    where id = p_request_id
    for update;

  if request_row.id is null then
    raise exception 'SONORA_VERIFICATION_REQUEST_NOT_FOUND';
  end if;
  if request_row.status <> 'pending' then
    raise exception 'SONORA_VERIFICATION_ALREADY_REVIEWED';
  end if;

  update public.verification_requests
    set status = p_decision,
        review_note = nullif(trim(p_note), ''),
        reviewed_by = auth.uid(),
        reviewed_at = now()
    where id = p_request_id;

  select artist_name into artist_label
    from public.artist_profiles where user_id = request_row.user_id;

  if p_decision = 'approved' then
    update public.artist_profiles set is_verified = true, updated_at = now()
      where user_id = request_row.user_id;
    insert into public.artist_notifications(user_id, title, body, notification_type)
      values (request_row.user_id, 'SONORA VERIFIED', 'Твоя заявка одобрена. Профиль получил официальную галочку VERIFIED.', 'verification');
  else
    insert into public.artist_notifications(user_id, title, body, notification_type)
      values (
        request_row.user_id,
        'Результат проверки SONORA VERIFIED',
        coalesce(nullif(trim(p_note), ''), 'Заявка пока не одобрена. Ты можешь исправить профиль и подать её повторно.'),
        'verification'
      );
  end if;
end;
$$;

revoke all on function public.sonora_review_verification(uuid, text, text) from public, anon;
grant execute on function public.sonora_review_verification(uuid, text, text) to authenticated;

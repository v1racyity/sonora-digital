-- SonoraLab Distribution System: operational data layer
create table if not exists public.release_platform_deliveries (
 id uuid primary key default gen_random_uuid(), release_id uuid not null references public.release_submissions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, platform text not null,
 status text not null default 'pending' check(status in ('pending','sent','processing','accepted','live','rejected','failed','takedown')),
 external_release_id text, store_url text, sent_at timestamptz, live_at timestamptz, last_checked_at timestamptz,
 notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(release_id,platform)
);
create table if not exists public.royalty_statements (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 release_id uuid references public.release_submissions(id) on delete set null, period_start date not null, period_end date not null,
 source text not null, currency char(3) not null default 'RUB', gross_amount numeric(14,2) not null default 0,
 deductions numeric(14,2) not null default 0, net_amount numeric(14,2) not null default 0,
 report_reference text, notes text, imported_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(), check(period_end>=period_start)
);
create table if not exists public.artist_payouts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 amount numeric(14,2) not null check(amount>0), currency char(3) not null default 'RUB',
 status text not null default 'pending' check(status in ('pending','approved','processing','paid','rejected')),
 payment_reference text, requested_at timestamptz not null default now(), processed_at timestamptz,
 processed_by uuid references auth.users(id) on delete set null, admin_note text, created_at timestamptz not null default now()
);
create table if not exists public.artist_contracts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 title text not null, contract_type text not null default 'distribution', version integer not null default 1,
 storage_path text, status text not null default 'draft' check(status in ('draft','sent','viewed','signed','declined','expired')),
 sent_at timestamptz, signed_at timestamptz, external_signature_id text, notes text,
 created_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.ar_candidates (
 id uuid primary key default gen_random_uuid(), application_id uuid references public.artist_applications(id) on delete set null,
 artist_name text not null, contact_email text, source text,
 stage text not null default 'new' check(stage in ('new','listening','shortlisted','contacted','negotiation','signed','declined')),
 rating smallint check(rating between 1 and 5), assigned_to uuid references auth.users(id) on delete set null,
 notes text, next_action_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.release_validation_checks (
 id uuid primary key default gen_random_uuid(), release_id uuid not null references public.release_submissions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade, check_key text not null,
 status text not null check(status in ('passed','warning','failed','manual_review')), message text not null,
 details jsonb not null default '{}'::jsonb, checked_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now()
);
create index if not exists release_platform_deliveries_user_idx on public.release_platform_deliveries(user_id,created_at desc);
create index if not exists royalty_statements_user_period_idx on public.royalty_statements(user_id,period_end desc);
create index if not exists artist_payouts_user_idx on public.artist_payouts(user_id,requested_at desc);
create index if not exists artist_contracts_user_idx on public.artist_contracts(user_id,created_at desc);
create index if not exists ar_candidates_stage_idx on public.ar_candidates(stage,updated_at desc);
create index if not exists release_validation_checks_release_idx on public.release_validation_checks(release_id,created_at desc);
do $$ declare t text; begin
 foreach t in array array['release_platform_deliveries','royalty_statements','artist_payouts','artist_contracts','ar_candidates','release_validation_checks'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 end loop;
end $$;
create policy "delivery owner read" on public.release_platform_deliveries for select to authenticated using(user_id=auth.uid() or (auth.jwt()->'app_metadata'->>'role')='admin');
create policy "delivery admin manage" on public.release_platform_deliveries for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "royalty owner read" on public.royalty_statements for select to authenticated using(user_id=auth.uid() or (auth.jwt()->'app_metadata'->>'role')='admin');
create policy "royalty admin manage" on public.royalty_statements for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "payout owner read" on public.artist_payouts for select to authenticated using(user_id=auth.uid() or (auth.jwt()->'app_metadata'->>'role')='admin');
create policy "payout owner request" on public.artist_payouts for insert to authenticated with check(user_id=auth.uid() and status='pending');
create policy "payout admin manage" on public.artist_payouts for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "contract owner read" on public.artist_contracts for select to authenticated using(user_id=auth.uid() or (auth.jwt()->'app_metadata'->>'role')='admin');
create policy "contract admin manage" on public.artist_contracts for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "ar admin only" on public.ar_candidates for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "validation owner read" on public.release_validation_checks for select to authenticated using(user_id=auth.uid() or (auth.jwt()->'app_metadata'->>'role')='admin');
create policy "validation admin manage" on public.release_validation_checks for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');

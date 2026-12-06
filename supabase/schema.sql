-- SaiU Return — schema. Runs on Supabase Postgres and on embedded PGlite.
-- RLS is enabled with no policies on every table: the app talks to Postgres
-- directly with the service connection, while Supabase's public REST API sees
-- nothing. Do not add a permissive policy without reading docs/DECISIONS.md.

create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  name          text not null default '',
  role          text not null default 'student' check (role in ('student','staff','admin')),
  verified_at   timestamptz,
  suspended_at  timestamptz,
  created_at    timestamptz not null default now()
);

create table if not exists otp_codes (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  code_hash   text not null,
  expires_at  timestamptz not null,
  consumed_at timestamptz,
  attempts    integer not null default 0,
  ip          text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_otp_email on otp_codes (email, created_at desc);

create table if not exists sessions (
  id         uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  user_id    uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists items (
  id                     uuid primary key default gen_random_uuid(),
  ref_code               text not null unique,
  type                   text not null check (type in ('lost','found')),
  status                 text not null default 'available' check (status in
                           ('pending_moderation','available','claim_pending','claim_approved',
                            'recovered','expired','quarantined')),
  title                  text not null,
  category               text not null,
  zone                   text not null,
  spot                   text,
  event_date             date not null,
  public_description     text not null,
  verification_question  text,
  verification_answer    text,          -- private: staff and admin only
  private_notes          text,          -- private
  sensitive_hidden_photo boolean not null default false,
  custody_label          text not null,
  reporter_id            uuid references users(id) on delete set null,
  reporter_contact       text,          -- private
  alerts_opt_in          boolean not null default false,
  created_at             timestamptz not null default now(),
  expires_at             timestamptz not null default now() + interval '60 days',
  recovered_at           timestamptz
);
create index if not exists idx_items_browse on items (status, created_at desc);
create index if not exists idx_items_type on items (type, created_at desc);
create index if not exists idx_items_zone on items (zone);

create table if not exists item_photos (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null references items(id) on delete cascade,
  file_name    text not null,
  mime         text not null default 'image/jpeg',
  alt_text     text not null default '',
  -- A photo lives in Supabase Storage (storage_path) or, when the bucket is not
  -- configured, inline in Postgres (data). Exactly one of the two is set.
  storage_path text,
  data         bytea,
  created_at   timestamptz not null default now(),
  constraint photo_has_a_source check (storage_path is not null or data is not null)
);
create index if not exists idx_photos_item on item_photos (item_id);

create table if not exists claims (
  id                    uuid primary key default gen_random_uuid(),
  ref_code              text not null unique,
  item_id               uuid not null references items(id) on delete cascade,
  claimant_id           uuid not null references users(id) on delete cascade,
  answer                text not null,
  extra_proof           text,
  status                text not null default 'submitted' check (status in
                          ('submitted','under_review','approved','rejected',
                           'handover_confirmed','withdrawn')),
  reason_code           text,
  handover_code         text,
  handover_code_seen_at timestamptz,
  created_at            timestamptz not null default now(),
  decided_at            timestamptz,
  decided_by            uuid references users(id) on delete set null,
  recovered_at          timestamptz
);
create index if not exists idx_claims_item on claims (item_id, status);
create index if not exists idx_claims_claimant on claims (claimant_id, created_at desc);

create table if not exists events (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  item_id    uuid,
  claim_id   uuid,
  actor_id   uuid,
  props      jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_events_name on events (name, created_at desc);

create table if not exists audit_log (
  id         uuid primary key default gen_random_uuid(),
  actor_id   uuid,
  actor_email text,
  action     text not null,
  target     text not null,
  detail     text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_created on audit_log (created_at desc);

create table if not exists settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

alter table users enable row level security;
alter table otp_codes enable row level security;
alter table sessions enable row level security;
alter table items enable row level security;
alter table item_photos enable row level security;
alter table claims enable row level security;
alter table events enable row level security;
alter table audit_log enable row level security;
alter table settings enable row level security;

-- Readable reference codes: LF-2026-0001, CLM-0001.
create sequence if not exists item_ref_seq start 1;
create sequence if not exists claim_ref_seq start 1;

-- ---------------------------------------------------------------------------
-- Upgrades. `create table if not exists` above does nothing on a database that
-- an earlier version already created, so every later shape change is repeated
-- here as an idempotent alter. Re-running this file is always safe.
-- ---------------------------------------------------------------------------
alter table item_photos add column if not exists storage_path text;
alter table item_photos alter column data drop not null;
alter table item_photos drop constraint if exists photo_has_a_source;
alter table item_photos add constraint photo_has_a_source
  check (num_nonnulls(storage_path, data) = 1);

-- An admin's explicit role change; null means "follow ADMIN_EMAILS/STAFF_EMAILS".
alter table users add column if not exists role_override text;
alter table users drop constraint if exists users_role_override_check;
alter table users add constraint users_role_override_check
  check (role_override is null or role_override in ('student','staff','admin'));

create index if not exists idx_otp_ip on otp_codes (ip, created_at desc);

-- One item can never have two live approvals.
create unique index if not exists uq_claim_live_approval
  on claims (item_id) where status in ('approved','handover_confirmed');

-- Private bucket for listing photos. Nothing is served from it directly; the
-- app streams objects through /api/media/[id] after its own access check.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('item-photos', 'item-photos', false, 4194304,
            array['image/jpeg','image/png','image/webp'])
    on conflict (id) do update
      set public = false,
          file_size_limit = 4194304,
          allowed_mime_types = excluded.allowed_mime_types;
  end if;
end $$;

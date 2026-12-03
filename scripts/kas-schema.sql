-- pantau's own database (PANTAU_DATABASE_URL, a separate Neon project on the main account).
-- Idempotent: safe to run again. Apply with: psql "$PANTAU_DATABASE_URL" -f scripts/kas-schema.sql

create table if not exists cash_checks (
  id bigint generated always as identity primary key,
  checked_at timestamptz not null default now(),
  -- What the bank account actually held, typed in by the owner.
  actual bigint not null check (actual >= 0),
  -- posisi's cash estimate at the moment of the check, recomputed on the server, with the two figures behind it.
  expected bigint not null,
  liabilities bigint not null,
  providers_idr bigint not null,
  note text check (note is null or char_length(note) <= 200)
);

create index if not exists cash_checks_checked_at_idx on cash_checks (checked_at desc);

-- Every settings change /atur sends to ping or nokosly. The row is written as `pending` before the app is called, then
-- set to `ok` or `gagal`; `request_id` is the idempotency key passed on to the app.
create table if not exists setting_changes (
  id bigint generated always as identity primary key,
  changed_at timestamptz not null default now(),
  app text not null check (app in ('ping', 'nokosly')),
  grp text not null check (char_length(grp) between 1 and 128),
  before jsonb,
  after jsonb,
  reason text check (reason is null or char_length(reason) <= 240),
  request_id uuid not null unique,
  result text not null default 'pending' check (result in ('pending', 'ok', 'gagal')),
  error text check (error is null or char_length(error) <= 300)
);

create index if not exists setting_changes_changed_at_idx on setting_changes (changed_at desc);

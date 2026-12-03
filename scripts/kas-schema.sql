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

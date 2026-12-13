-- One row per account email sent (trial ending, trial ended, 80% and 100% of minutes), so the daily
-- job sends each notice once per trial or billing period. Service role only.
create table if not exists account_notices (
  organization_id uuid not null references organizations(id) on delete cascade,
  kind text not null check (kind in ('trial_ending', 'trial_ended', 'minutes_80', 'minutes_100')),
  period_key text not null,
  sent_at timestamptz not null default now(),
  primary key (organization_id, kind, period_key)
);
alter table account_notices enable row level security;
revoke all on account_notices from anon, authenticated;

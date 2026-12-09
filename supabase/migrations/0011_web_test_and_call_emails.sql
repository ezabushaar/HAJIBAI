-- Test calls from the dashboard, and an email to the owner after each real call.

-- 1. Each dashboard test call is counted so one organization cannot run up voice costs.
--    Only the website's server writes and reads these.
create table if not exists web_test_calls (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null,
  room text not null check (char_length(room) <= 120),
  created_at timestamptz not null default now()
);
create index if not exists web_test_calls_org_time on web_test_calls (organization_id, created_at desc);
alter table web_test_calls enable row level security;
revoke all on web_test_calls from anon, authenticated;
grant select, insert on web_test_calls to service_role;

-- 2. When the owner was emailed about a call. Set once, by the website's server, so each call is
--    emailed at most once however often the voice agent asks.
alter table calls add column if not exists notified_at timestamptz;

-- 3. The owner can switch the email off.
alter table receptionist_configs add column if not exists email_alerts boolean not null default true;

-- Truthful status for the dashboard (design v6). Nothing here is shown as "Live" unless the
-- voice agent itself wrote it recently.
--
-- agent_heartbeats: each running voice worker writes its last_seen_at every 60 seconds.
-- receptionist_status: written by the agent when a real carrier call reaches a business
-- (proof that routing works) and records which published config version that call used
-- (proof that a saved change is applied).

create table if not exists agent_heartbeats (
  worker_id text primary key,
  last_seen_at timestamptz not null default now(),
  agent_version text not null default ''
);

create table if not exists receptionist_status (
  organization_id uuid primary key references organizations (id) on delete cascade,
  last_routed_call_at timestamptz,
  last_routed_number text,
  applied_config_version integer,
  applied_at timestamptz
);

alter table agent_heartbeats enable row level security;
alter table receptionist_status enable row level security;

-- Signed-in members read their own business's status. Only the service key writes.
drop policy if exists receptionist_status_read on receptionist_status;
create policy receptionist_status_read on receptionist_status for select
  using (organization_id in (select organization_id from memberships where user_id = auth.uid()));

-- Any signed-in user may see when the agent last checked in (no business data in it).
drop policy if exists agent_heartbeats_read on agent_heartbeats;
create policy agent_heartbeats_read on agent_heartbeats for select using (auth.uid() is not null);

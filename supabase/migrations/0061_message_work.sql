-- Inbox v6: who is handling a request, and what happened to it.
-- messages.assigned_to: the team member handling it (null = anyone).
-- message_events: an append-only history (assigned, done, reopened, seen, called_back) with who
-- and when, so "Done" can be undone and a reopened request shows its trail.

alter table messages add column if not exists assigned_to uuid references auth.users (id) on delete set null;

create table if not exists message_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  message_id uuid not null references messages (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('assigned', 'unassigned', 'done', 'reopened', 'seen', 'called_back')),
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists message_events_message on message_events (message_id, created_at);

alter table message_events enable row level security;

-- Members read their location's history and add to it as themselves; nobody edits or deletes it.
drop policy if exists message_events_read on message_events;
create policy message_events_read on message_events for select to authenticated
  using (organization_id in (select private.member_org_ids()));
drop policy if exists message_events_add on message_events;
create policy message_events_add on message_events for insert to authenticated
  with check (organization_id in (select private.member_org_ids()) and actor_id = auth.uid());

-- Since 0004, new tables get no privileges by default.
grant select, insert on message_events to authenticated;
grant select, insert on message_events to service_role;

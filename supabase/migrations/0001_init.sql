-- HAJIB AI initial schema. Every business table carries organization_id and has
-- row level security. Written for Supabase Postgres (uses auth.uid()).
-- Voice agent and server code use the service role and must pass organization_id
-- explicitly; the browser dashboard uses the authenticated role and RLS.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  status text not null default 'active' check (status in ('active','disabled')),
  created_at timestamptz not null default now()
);

create table memberships (
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('owner','admin','member')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

-- Which organizations the signed-in user belongs to. Security definer so the
-- policies on memberships itself do not recurse.
create function private.member_org_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select organization_id from memberships where user_id = auth.uid()
$$;

create function private.admin_org_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select organization_id from memberships
  where user_id = auth.uid() and role in ('owner','admin')
$$;
grant execute on function private.member_org_ids() to authenticated;
grant execute on function private.admin_org_ids() to authenticated;

-- The dialed number decides the organization. Never caller ID.
create table phone_numbers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  e164 text not null unique check (e164 ~ '^\+[1-9][0-9]{6,14}$'),
  label text,
  created_at timestamptz not null default now()
);

create table receptionist_configs (
  organization_id uuid primary key references organizations(id) on delete cascade,
  display_name text not null,
  timezone text not null,
  greeting text not null default '',
  languages text[] not null default array['en','ar'],
  recording_enabled boolean not null default false,
  published boolean not null default false,
  approved_by uuid,
  approved_at timestamptz,
  updated_at timestamptz not null default now()
);

create table hours_windows (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  label text not null,
  weekday smallint not null check (weekday between 0 and 6),
  opens time not null,
  closes time not null,
  check (opens < closes)
);

create table schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  on_date date not null,
  closed boolean not null default true,
  opens time,
  closes time,
  note text not null default ''
);

create table knowledge_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  question text not null,
  answer text not null,
  approved boolean not null default false,
  approved_by uuid,
  updated_at timestamptz not null default now()
);

create table contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  display_name text not null,
  role_label text not null default '',
  phone_e164 text check (phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  active boolean not null default true
);

create table routing_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  topic text not null,
  contact_id uuid not null references contacts(id) on delete cascade,
  priority smallint not null default 1,
  urgent_only boolean not null default false
);

create table calls (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  room_name text,
  dialed_e164 text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  language text,
  outcome text
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  call_id uuid references calls(id) on delete set null,
  caller_name text,
  callback_phone text,
  callback_email text,
  body text not null,
  urgency text not null default 'normal' check (urgency in ('normal','urgent')),
  status text not null default 'new' check (status in ('new','seen','done')),
  created_at timestamptz not null default now()
);

create table transfer_attempts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  call_id uuid references calls(id) on delete set null,
  contact_id uuid references contacts(id) on delete set null,
  status text not null check (status in ('not_attempted','connected','no_answer','failed')),
  created_at timestamptz not null default now()
);

-- Indexes the policies and common queries lean on.
create index on memberships (user_id);
create index on hours_windows (organization_id);
create index on schedule_exceptions (organization_id, on_date);
create index on knowledge_items (organization_id);
create index on contacts (organization_id);
create index on routing_rules (organization_id);
create index on calls (organization_id, started_at desc);
create index on messages (organization_id, created_at desc);
create index on transfer_attempts (organization_id);

-- Row level security -------------------------------------------------------
alter table organizations enable row level security;
alter table memberships enable row level security;
alter table phone_numbers enable row level security;
alter table receptionist_configs enable row level security;
alter table hours_windows enable row level security;
alter table schedule_exceptions enable row level security;
alter table knowledge_items enable row level security;
alter table contacts enable row level security;
alter table routing_rules enable row level security;
alter table calls enable row level security;
alter table messages enable row level security;
alter table transfer_attempts enable row level security;

revoke all on all tables in schema public from anon, authenticated;

-- Members read their own organization and membership rows. No client writes.
grant select on organizations, memberships, phone_numbers, calls, transfer_attempts to authenticated;
create policy org_read on organizations for select to authenticated
  using (id in (select private.member_org_ids()));
create policy membership_read on memberships for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy phone_read on phone_numbers for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy calls_read on calls for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy transfers_read on transfer_attempts for select to authenticated
  using (organization_id in (select private.member_org_ids()));

-- Settings tables: members read, owners and admins write.
do $$
declare t text;
begin
  foreach t in array array['receptionist_configs','hours_windows','schedule_exceptions',
                           'knowledge_items','contacts','routing_rules']
  loop
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('create policy %I on %I for select to authenticated using (organization_id in (select private.member_org_ids()))', t || '_read', t);
    execute format('create policy %I on %I for insert to authenticated with check (organization_id in (select private.admin_org_ids()))', t || '_insert', t);
    execute format('create policy %I on %I for update to authenticated using (organization_id in (select private.admin_org_ids())) with check (organization_id in (select private.admin_org_ids()))', t || '_update', t);
    execute format('create policy %I on %I for delete to authenticated using (organization_id in (select private.admin_org_ids()))', t || '_delete', t);
  end loop;
end $$;

-- Messages: members read and may update status. Inserts come from the agent
-- (service role), not from browsers.
grant select, update (status) on messages to authenticated;
create policy messages_read on messages for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy messages_update on messages for update to authenticated
  using (organization_id in (select private.member_org_ids()))
  with check (organization_id in (select private.member_org_ids()));

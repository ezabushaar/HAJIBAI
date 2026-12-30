-- Support sessions (design v6): a HAJIB platform admin opens one business's dashboard to help.
-- Started only by the site after it checks the person is a platform admin, with a reason, for at
-- most 60 minutes. The business's owners are emailed and can see every session and every page
-- viewed. Support gets what a staff member gets (see calls, messages, contacts; mark a message
-- handled), never owner or admin powers: settings, billing, number, team stay closed because
-- private.admin_org_ids() is unchanged.
create table if not exists support_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  staff_user_id uuid not null,
  staff_email text not null check (length(staff_email) between 3 and 254),
  reason text not null check (length(reason) between 3 and 300),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz,
  check (expires_at > started_at and expires_at <= started_at + interval '61 minutes')
);
create index if not exists support_sessions_org on support_sessions (organization_id, started_at desc);
create index if not exists support_sessions_staff on support_sessions (staff_user_id) where ended_at is null;

create table if not exists support_views (
  id bigint generated always as identity primary key,
  session_id uuid not null references support_sessions(id) on delete cascade,
  path text not null check (length(path) <= 300),
  at timestamptz not null default now()
);
create index if not exists support_views_session on support_views (session_id, at);

alter table support_sessions enable row level security;
alter table support_views enable row level security;

-- Owners and admins of the business see every session and view. Nobody writes from the browser.
drop policy if exists support_sessions_read on support_sessions;
create policy support_sessions_read on support_sessions for select to authenticated
  using (organization_id in (select private.admin_org_ids()));
drop policy if exists support_views_read on support_views;
create policy support_views_read on support_views for select to authenticated
  using (session_id in (select id from support_sessions where organization_id in (select private.admin_org_ids())));

grant select on support_sessions, support_views to authenticated;
grant select, insert, update on support_sessions to service_role;
grant select, insert on support_views to service_role;

-- Membership now includes an open support session for this person (staff-level access only).
-- Still narrowed to the location the site names in x-hajib-org, exactly as before.
create or replace function private.member_org_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select organization_id from memberships
  where user_id = auth.uid() and (private.active_org() is null or organization_id = private.active_org())
  union
  select organization_id from support_sessions
  where staff_user_id = auth.uid() and ended_at is null and expires_at > now()
    and (private.active_org() is null or organization_id = private.active_org())
$$;

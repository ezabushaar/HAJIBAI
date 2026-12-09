-- Staff invitations. An owner invites people by email and they join that one organization as staff.
--
-- Roles after this migration:
--   owner   everything, and the only role that invites, resends or revokes invites and removes people.
--   admin   older role, kept as it was: settings, billing and numbers, but no team changes.
--   staff   reads the organization's calls, messages and settings and marks messages handled.
--           No settings changes, no billing, no numbers, no deletes, no invites.
--   member  older name with the same rights as staff.
-- Staff rights need no new policies: every write policy already asks for owner or admin
-- (private.admin_org_ids), and messages status is the one thing any member may change.
--
-- Browsers still cannot write memberships. Team changes go through the functions below, which
-- check the caller is an owner of that organization. Joining goes through accept_invitation, which
-- only the server role may run, after the server has checked who is signed in.

alter table memberships drop constraint memberships_role_check;
alter table memberships add constraint memberships_role_check
  check (role in ('owner','admin','staff','member'));

create function private.owner_org_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select organization_id from memberships where user_id = auth.uid() and role = 'owner'
$$;
grant execute on function private.owner_org_ids() to authenticated;

-- One row per invitation. Only a hash of the link's token is stored, so a database read does not
-- hand out working links. An invitation is open until it is accepted, revoked or expires.
create table org_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  email text not null check (
    email = lower(btrim(email)) and char_length(email) <= 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  role text not null default 'staff' check (role in ('staff')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  invited_by uuid,
  created_at timestamptz not null default now(),
  sent_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid,
  revoked_at timestamptz,
  check (accepted_at is null or revoked_at is null)
);
-- At most one open invitation per address per organization.
create unique index org_invitations_one_open on org_invitations (organization_id, email)
  where accepted_at is null and revoked_at is null;
create index on org_invitations (email) where accepted_at is null and revoked_at is null;

alter table org_invitations enable row level security;
revoke all on org_invitations from anon, authenticated, service_role;
-- Owners see their own organization's invitations, every column except the token hash.
grant select (id, organization_id, email, role, invited_by, created_at, sent_at, expires_at,
              accepted_at, accepted_by, revoked_at)
  on org_invitations to authenticated;
create policy invitations_owner_read on org_invitations for select to authenticated
  using (organization_id in (select private.owner_org_ids()));
-- The server reads invitations by token or by the signed-in person's email.
grant select on org_invitations to service_role;

-- Raises unless the signed-in user owns this organization. Another organization's id and a missing
-- id get the same answer, so the error does not say whether it exists.
create function private.require_owner(p_org uuid) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if p_org is null or not exists (
    select 1 from memberships where organization_id = p_org and user_id = v_uid and role = 'owner') then
    raise exception 'only an owner of this organization can do that' using errcode = '42501';
  end if;
  return v_uid;
end $$;

-- An owner invites one email address. Any open invitation to the same address is replaced, so
-- only the newest link works. A team holds at most 25 people, open invitations included.
create function public.create_invitation(p_org uuid, p_email text, p_token_hash text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := private.require_owner(p_org);
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('team:' || p_org::text));
  if char_length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'not an email address' using errcode = '22023';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'bad token hash' using errcode = '22023';
  end if;
  update org_invitations set revoked_at = now()
    where organization_id = p_org and email = v_email and accepted_at is null and revoked_at is null;
  if (select count(*) from memberships where organization_id = p_org)
     + (select count(*) from org_invitations where organization_id = p_org
          and accepted_at is null and revoked_at is null and expires_at > now()) >= 25 then
    raise exception 'the team is full' using errcode = '54000';
  end if;
  insert into org_invitations (organization_id, email, token_hash, invited_by, expires_at)
    values (p_org, v_email, p_token_hash, v_uid, now() + interval '7 days')
    returning id into v_id;
  insert into audit_events (organization_id, actor_user_id, action, detail)
    values (p_org, v_uid, 'invitation.created', jsonb_build_object('invitation_id', v_id));
  return v_id;
end $$;

-- Resend: a new link and a fresh seven days. The old link stops working. At most once a minute.
create function public.renew_invitation(p_invite uuid, p_token_hash text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_inv org_invitations;
  v_uid uuid;
begin
  select * into v_inv from org_invitations where id = p_invite for update;
  v_uid := private.require_owner(v_inv.organization_id);
  if v_inv.accepted_at is not null or v_inv.revoked_at is not null then
    raise exception 'this invitation is no longer open' using errcode = '55000';
  end if;
  if v_inv.sent_at > now() - interval '1 minute' then
    raise exception 'sent less than a minute ago' using errcode = 'HJ429';
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'bad token hash' using errcode = '22023';
  end if;
  update org_invitations
    set token_hash = p_token_hash, sent_at = now(), expires_at = now() + interval '7 days'
    where id = p_invite;
  insert into audit_events (organization_id, actor_user_id, action, detail)
    values (v_inv.organization_id, v_uid, 'invitation.resent', jsonb_build_object('invitation_id', p_invite));
end $$;

create function public.revoke_invitation(p_invite uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_inv org_invitations;
  v_uid uuid;
begin
  select * into v_inv from org_invitations where id = p_invite for update;
  v_uid := private.require_owner(v_inv.organization_id);
  if v_inv.accepted_at is not null or v_inv.revoked_at is not null then
    raise exception 'this invitation is no longer open' using errcode = '55000';
  end if;
  update org_invitations set revoked_at = now() where id = p_invite;
  insert into audit_events (organization_id, actor_user_id, action, detail)
    values (v_inv.organization_id, v_uid, 'invitation.revoked', jsonb_build_object('invitation_id', p_invite));
end $$;

-- An owner removes someone from their organization. The last owner always stays.
create function public.remove_member(p_org uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := private.require_owner(p_org);
  v_role text;
begin
  perform pg_advisory_xact_lock(hashtext('team:' || p_org::text));
  select role into v_role from memberships where organization_id = p_org and user_id = p_user for update;
  if v_role is null then
    raise exception 'not a member of this organization' using errcode = 'P0002';
  end if;
  if v_role = 'owner' and (select count(*) from memberships where organization_id = p_org and role = 'owner') <= 1 then
    raise exception 'the last owner cannot be removed' using errcode = '55000';
  end if;
  delete from memberships where organization_id = p_org and user_id = p_user;
  insert into audit_events (organization_id, actor_user_id, action, detail)
    values (p_org, v_uid, 'member.removed', jsonb_build_object('user_id', p_user, 'role', v_role));
end $$;

-- The invitee joins. Server only: the server passes the signed-in user's id and confirmed email,
-- read from the auth service, never from the browser. The organization always comes from the
-- invitation row, so an invitation cannot grant any other organization. Single use.
create function public.accept_invitation(p_user uuid, p_email text, p_token_hash text, p_invite uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_inv org_invitations;
begin
  if p_user is null or (p_token_hash is null) = (p_invite is null) then
    raise exception 'give a user and exactly one of token or invitation' using errcode = '22023';
  end if;
  select * into v_inv from org_invitations
    where (p_token_hash is not null and token_hash = p_token_hash) or (p_invite is not null and id = p_invite)
    for update;
  if v_inv.id is null or v_inv.accepted_at is not null or v_inv.revoked_at is not null
     or v_inv.expires_at <= now()
     or not exists (select 1 from organizations where id = v_inv.organization_id and status = 'active') then
    raise exception 'this invitation is not valid' using errcode = 'P0002';
  end if;
  if v_inv.email <> lower(btrim(coalesce(p_email, ''))) then
    raise exception 'this invitation is for another email address' using errcode = '42501';
  end if;
  -- Same lock as create_organization, so a person cannot sign up and join at the same moment.
  perform pg_advisory_xact_lock(hashtext(p_user::text));
  if exists (select 1 from memberships where user_id = p_user) then
    raise exception 'this account already belongs to an organization' using errcode = '23505';
  end if;
  insert into memberships (organization_id, user_id, role) values (v_inv.organization_id, p_user, v_inv.role);
  update org_invitations set accepted_at = now(), accepted_by = p_user where id = v_inv.id;
  insert into audit_events (organization_id, actor_user_id, action, detail)
    values (v_inv.organization_id, p_user, 'member.joined', jsonb_build_object('invitation_id', v_inv.id, 'role', v_inv.role));
  return v_inv.organization_id;
end $$;

-- Functions are callable by everyone unless told otherwise. Owners' functions for signed-in
-- users only; accepting for the server only.
revoke execute on function private.require_owner(uuid) from public, anon, authenticated;
revoke execute on function public.create_invitation(uuid, text, text) from public, anon;
revoke execute on function public.renew_invitation(uuid, text) from public, anon;
revoke execute on function public.revoke_invitation(uuid) from public, anon;
revoke execute on function public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.create_invitation(uuid, text, text) to authenticated;
grant execute on function public.renew_invitation(uuid, text) to authenticated;
grant execute on function public.revoke_invitation(uuid) to authenticated;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
revoke execute on function public.accept_invitation(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.accept_invitation(uuid, text, text, uuid) to service_role;

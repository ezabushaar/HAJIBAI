-- Roles for the team: invite someone as Staff or Admin, and let an owner change anyone's role.
-- Owner: everything, including billing and the team. Admin: runs the receptionist and settings.
-- Staff: sees calls and messages and works them.
alter table org_invitations drop constraint if exists org_invitations_role_check;
alter table org_invitations add constraint org_invitations_role_check check (role in ('staff', 'admin'));

-- An invitation with a chosen role. The plain create_invitation keeps working and means Staff.
create or replace function public.create_invitation_as(p_org uuid, p_email text, p_token_hash text, p_role text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if p_role not in ('staff', 'admin') then
    raise exception 'role must be staff or admin' using errcode = '22023';
  end if;
  v_id := public.create_invitation(p_org, p_email, p_token_hash);
  update org_invitations set role = p_role where id = v_id;
  return v_id;
end $$;
revoke execute on function public.create_invitation_as(uuid, text, text, text) from public, anon;
grant execute on function public.create_invitation_as(uuid, text, text, text) to authenticated;

-- An owner changes a member's role. Every organization keeps at least one owner.
create or replace function public.change_member_role(p_org uuid, p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := private.require_owner(p_org);
  v_old text;
begin
  if p_role not in ('owner', 'admin', 'staff') then
    raise exception 'role must be owner, admin or staff' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('team:' || p_org::text));
  select role into v_old from memberships where organization_id = p_org and user_id = p_user for update;
  if v_old is null then
    raise exception 'not a member of this organization' using errcode = 'P0002';
  end if;
  if v_old = 'owner' and p_role <> 'owner'
     and (select count(*) from memberships where organization_id = p_org and role = 'owner') <= 1 then
    raise exception 'the last owner cannot be changed' using errcode = '55000';
  end if;
  update memberships set role = p_role where organization_id = p_org and user_id = p_user;
  insert into audit_events (organization_id, actor_user_id, action, detail)
    values (p_org, v_uid, 'member.role_changed', jsonb_build_object('user_id', p_user, 'from', v_old, 'to', p_role));
end $$;
revoke execute on function public.change_member_role(uuid, uuid, text) from public, anon;
grant execute on function public.change_member_role(uuid, uuid, text) to authenticated;

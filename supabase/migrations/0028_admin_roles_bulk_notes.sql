-- Staff roles, bulk CRM edits, internal notes on users, and logging of admin CSV downloads.

-- Staff roles. Owners come from PLATFORM_ADMIN_EMAILS and are not stored here.
--   staff     everything except adding or removing admins
--   support   CRM, user sign-in help; no billing, account or platform changes
--   readonly  sees the panel, changes nothing
alter table platform_admins add column if not exists role text not null default 'staff';
alter table platform_admins drop constraint if exists platform_admins_role_check;
alter table platform_admins add constraint platform_admins_role_check check (role in ('staff', 'support', 'readonly'));

create or replace function public.admin_set_admin_role(p_email text, p_role text, p_actor uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_email text := private.admin_email(p_email);
  v_note text := private.admin_reason(p_note);
  v_before text;
begin
  if p_role is null or p_role not in ('staff', 'support', 'readonly') then
    raise exception 'unknown role' using errcode = '22023';
  end if;
  select role into v_before from platform_admins where email = v_email for update;
  if not found then raise exception 'not an admin' using errcode = 'P0002'; end if;
  update platform_admins set role = p_role where email = v_email;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (null, p_actor, 'admin.admin_role_changed',
          jsonb_build_object('by', 'platform_admin', 'email', v_email, 'before', v_before, 'after', p_role, 'note', v_note));
end $$;

-- Changes the stage, the sales owner, or both, on up to 200 organizations at once. Everything else
-- on each CRM card stays as it is. Returns how many organizations changed.
create or replace function public.admin_crm_bulk(p_orgs uuid[], p_stage text, p_owner_email text, p_clear_owner boolean, p_actor uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_owner text := nullif(lower(btrim(coalesce(p_owner_email, ''))), '');
  v_org uuid;
  v_before crm_accounts%rowtype;
  v_had boolean;
  v_count integer := 0;
begin
  if cardinality(coalesce(p_orgs, '{}')) not between 1 and 200 then
    raise exception 'pick 1 to 200 organizations' using errcode = '22023';
  end if;
  if p_stage is not null and p_stage not in ('lead', 'onboarding', 'active', 'at_risk', 'lost') then
    raise exception 'unknown stage' using errcode = '22023';
  end if;
  if v_owner is not null then v_owner := private.admin_email(v_owner); end if;
  if p_stage is null and v_owner is null and not coalesce(p_clear_owner, false) then
    raise exception 'nothing to change' using errcode = '22023';
  end if;
  for v_org in select distinct o.id from organizations o where o.id = any(p_orgs) loop
    select * into v_before from crm_accounts where organization_id = v_org for update;
    v_had := found;
    insert into crm_accounts as c (organization_id, stage, owner_email, updated_at)
    values (v_org, coalesce(p_stage, 'lead'), case when coalesce(p_clear_owner, false) then null else v_owner end, now())
    on conflict (organization_id) do update set
      stage = coalesce(p_stage, c.stage),
      owner_email = case when coalesce(p_clear_owner, false) then null else coalesce(v_owner, c.owner_email) end,
      updated_at = now();
    insert into audit_events (organization_id, actor_user_id, action, detail)
    values (v_org, p_actor, 'admin.crm_bulk_updated', jsonb_build_object(
      'by', 'platform_admin',
      'before', case when v_had then jsonb_build_object('stage', v_before.stage, 'owner', v_before.owner_email) else jsonb_build_object('stage', null) end,
      'after', (select jsonb_build_object('stage', stage, 'owner', owner_email) from crm_accounts where organization_id = v_org)));
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Notes staff keep about a person (a signed-in user), visible to every platform admin.
create table if not exists admin_user_notes (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  author_email text not null check (char_length(author_email) between 3 and 254),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists admin_user_notes_user on admin_user_notes (user_id, created_at desc);
alter table admin_user_notes enable row level security;
revoke all on admin_user_notes from anon, authenticated;
grant select on admin_user_notes to service_role;

create or replace function public.admin_user_note_add(p_user uuid, p_body text, p_author_email text, p_actor uuid)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if p_user is null then raise exception 'no user' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then
    raise exception 'a note of 1 to 2000 characters is required' using errcode = '22023';
  end if;
  insert into admin_user_notes (user_id, author_email, body)
  values (p_user, private.admin_email(p_author_email), btrim(p_body)) returning id into v_id;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (null, p_actor, 'admin.user_note_added', jsonb_build_object('by', 'platform_admin', 'user', p_user, 'note_id', v_id));
  return v_id;
end $$;

-- Staff actions that only need a log line. CSV downloads are logged so they can be counted and limited.
create or replace function public.admin_log(p_org uuid, p_action text, p_detail jsonb, p_actor uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_note text := private.admin_reason(p_note);
begin
  if p_action is null or p_action not in (
    'admin.user_disabled', 'admin.user_enabled', 'admin.recovery_link_created',
    'admin.orgs_exported', 'admin.usage_exported'
  ) then
    raise exception 'unknown action' using errcode = '22023';
  end if;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, p_actor, p_action, coalesce(p_detail, '{}'::jsonb) || jsonb_build_object('by', 'platform_admin', 'note', v_note));
end $$;

-- Rate limits count a staff member's recent actions.
create index if not exists audit_events_actor_time on audit_events (actor_user_id, created_at desc) where actor_user_id is not null;

revoke execute on function public.admin_set_admin_role(text, text, uuid, text) from public, anon, authenticated;
revoke execute on function public.admin_crm_bulk(uuid[], text, text, boolean, uuid) from public, anon, authenticated;
revoke execute on function public.admin_user_note_add(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.admin_set_admin_role(text, text, uuid, text) to service_role;
grant execute on function public.admin_crm_bulk(uuid[], text, text, boolean, uuid) to service_role;
grant execute on function public.admin_user_note_add(uuid, text, text, uuid) to service_role;

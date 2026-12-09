-- Customer data controls: an activity log owners can read, a retention setting, and deleting an
-- organization with a 7 day undo window.

-- ---- Activity ------------------------------------------------------------------------------------

-- Customers read their activity through org_activity() only. The raw table also holds staff CRM
-- events and internal reasons, which customers must not see.
revoke select on audit_events from authenticated;

-- Records a change a signed-in person made. Going live and offline already have their own events. Changes the server makes (calls, the agent, Stripe)
-- have no signed-in person and are not recorded here.
create or replace function private.record_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
  v_action text;
  v_detail jsonb := '{}'::jsonb;
  v_fields text[];
begin
  if v_uid is null then return coalesce(new, old); end if;
  v_org := coalesce(new.organization_id, old.organization_id);
  if tg_table_name = 'receptionist_configs' then
    select coalesce(array_agg(n.key order by n.key), '{}') into v_fields
      from jsonb_each(to_jsonb(new)) n join jsonb_each(to_jsonb(old)) o using (key)
      where n.value is distinct from o.value and n.key not in ('updated_at', 'version', 'organization_id', 'published');
    if cardinality(v_fields) = 0 then return new; end if;
    v_action := 'settings.changed';
    v_detail := jsonb_build_object('fields', to_jsonb(v_fields));
  elsif tg_table_name = 'hours_windows' then
    v_action := 'hours.changed';
  elsif tg_table_name = 'knowledge_items' then
    v_action := case tg_op when 'INSERT' then 'knowledge.added' when 'DELETE' then 'knowledge.removed'
                  else case when new.approved and not old.approved then 'knowledge.approved' else 'knowledge.edited' end end;
  elsif tg_table_name = 'callers' then
    v_action := case tg_op when 'DELETE' then 'contact.removed' else 'contact.edited' end;
  else
    return coalesce(new, old);
  end if;
  insert into audit_events (organization_id, actor_user_id, action, detail) values (v_org, v_uid, v_action, v_detail);
  return coalesce(new, old);
end $$;
revoke execute on function private.record_change() from public, anon, authenticated;

drop trigger if exists record_settings_change on receptionist_configs;
create trigger record_settings_change after update on receptionist_configs for each row execute function private.record_change();
drop trigger if exists record_hours_change on hours_windows;
create trigger record_hours_change after insert or update or delete on hours_windows for each row execute function private.record_change();
drop trigger if exists record_knowledge_change on knowledge_items;
create trigger record_knowledge_change after insert or update or delete on knowledge_items for each row execute function private.record_change();
drop trigger if exists record_contact_change on callers;
create trigger record_contact_change after update or delete on callers for each row execute function private.record_change();

-- What an owner or admin sees. Staff changes to the account are shown as "staff" without their
-- internal reason; CRM work, notes on people and downloads are not shown at all.
create or replace function public.org_activity(p_org uuid, p_before bigint, p_limit integer)
returns table (id bigint, created_at timestamptz, action text, who text, actor_user_id uuid, detail jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_org is null or p_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select e.id, e.created_at, e.action,
           case when e.detail->>'by' = 'platform_admin' then 'staff' else 'member' end,
           case when e.detail->>'by' = 'platform_admin' then null else e.actor_user_id end,
           case when e.action like 'admin.%' then e.detail - 'note' - 'by' else e.detail end
    from audit_events e
    where e.organization_id = p_org
      and (p_before is null or e.id < p_before)
      and (e.action not like 'admin.%' or e.action in (
        'admin.trial_extended', 'admin.plan_changed', 'admin.organization_suspended',
        'admin.organization_reactivated', 'admin.features_changed'))
    order by e.id desc
    limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
revoke execute on function public.org_activity(uuid, bigint, integer) from public, anon;
grant execute on function public.org_activity(uuid, bigint, integer) to authenticated;

-- ---- Retention and deletion ----------------------------------------------------------------------

create table if not exists org_data_settings (
  organization_id uuid primary key references organizations(id) on delete cascade,
  retention_days integer check (retention_days is null or retention_days between 30 and 3650),
  deletion_requested_at timestamptz,
  deletion_requested_by uuid,
  updated_at timestamptz not null default now()
);
alter table org_data_settings enable row level security;
revoke all on org_data_settings from anon, authenticated;
grant select on org_data_settings to authenticated, service_role;
create policy org_data_settings_read on org_data_settings for select to authenticated
  using (organization_id in (select private.member_org_ids()));

-- Owners and admins: delete calls and messages older than this many days. Null keeps everything.
create or replace function public.set_retention(p_org uuid, p_days integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_org is null or p_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_days is not null and p_days not between 30 and 3650 then
    raise exception 'keep data for 30 to 3650 days, or keep everything' using errcode = '22023';
  end if;
  insert into org_data_settings as s (organization_id, retention_days, updated_at) values (p_org, p_days, now())
  on conflict (organization_id) do update set retention_days = excluded.retention_days, updated_at = now();
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, auth.uid(), 'data.retention_changed', jsonb_build_object('days', p_days));
end $$;

-- Only the owner asks to delete the organization. Nothing is deleted for 7 days, and the owner can
-- undo it until then. A paid plan or an attached phone number must be dealt with first, because
-- deleting the data does not cancel the subscription or release the number.
create or replace function public.request_org_deletion(p_org uuid)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_when timestamptz := now();
begin
  if not exists (select 1 from memberships where organization_id = p_org and user_id = auth.uid() and role = 'owner') then
    raise exception 'only the owner can delete the organization' using errcode = '42501';
  end if;
  if exists (select 1 from billing_accounts where organization_id = p_org and status in ('active', 'trialing', 'past_due')) then
    raise exception 'cancel the plan first' using errcode = '55000';
  end if;
  if exists (select 1 from phone_numbers where organization_id = p_org) then
    raise exception 'the phone number must be released first' using errcode = '55000';
  end if;
  insert into org_data_settings as s (organization_id, deletion_requested_at, deletion_requested_by, updated_at)
  values (p_org, v_when, auth.uid(), now())
  on conflict (organization_id) do update set deletion_requested_at = v_when, deletion_requested_by = auth.uid(), updated_at = now();
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, auth.uid(), 'organization.deletion_requested', jsonb_build_object('delete_after', v_when + interval '7 days'));
  return v_when + interval '7 days';
end $$;

create or replace function public.cancel_org_deletion(p_org uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from memberships where organization_id = p_org and user_id = auth.uid() and role = 'owner') then
    raise exception 'only the owner can do this' using errcode = '42501';
  end if;
  update org_data_settings set deletion_requested_at = null, deletion_requested_by = null, updated_at = now()
  where organization_id = p_org and deletion_requested_at is not null;
  if found then
    insert into audit_events (organization_id, actor_user_id, action, detail)
    values (p_org, auth.uid(), 'organization.deletion_canceled', '{}'::jsonb);
  end if;
end $$;

-- The daily job (server only): old calls and messages past each organization's setting, then
-- organizations whose deletion was asked for more than 7 days ago. The same checks as the request
-- run again, so a plan or number added since then stops the deletion.
create or replace function public.purge_old_data()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_calls integer := 0;
  v_messages integer := 0;
  v_orgs integer := 0;
  v_n integer;
  r record;
begin
  for r in select organization_id, retention_days from org_data_settings where retention_days is not null loop
    delete from messages where organization_id = r.organization_id and created_at < now() - make_interval(days => r.retention_days);
    get diagnostics v_n = row_count; v_messages := v_messages + v_n;
    delete from calls where organization_id = r.organization_id and started_at < now() - make_interval(days => r.retention_days);
    get diagnostics v_n = row_count; v_calls := v_calls + v_n;
  end loop;
  for r in
    select s.organization_id, s.deletion_requested_by from org_data_settings s
    where s.deletion_requested_at < now() - interval '7 days'
      and not exists (select 1 from billing_accounts b where b.organization_id = s.organization_id and b.status in ('active', 'trialing', 'past_due'))
      and not exists (select 1 from phone_numbers p where p.organization_id = s.organization_id)
  loop
    -- Kept after the organization is gone: only its id and that it was deleted.
    insert into audit_events (organization_id, actor_user_id, action, detail)
    values (null, r.deletion_requested_by, 'organization.deleted', jsonb_build_object('organization', r.organization_id));
    delete from organizations where id = r.organization_id;
    v_orgs := v_orgs + 1;
  end loop;
  return jsonb_build_object('calls', v_calls, 'messages', v_messages, 'organizations', v_orgs);
end $$;

revoke execute on function public.set_retention(uuid, integer) from public, anon;
revoke execute on function public.request_org_deletion(uuid) from public, anon;
revoke execute on function public.cancel_org_deletion(uuid) from public, anon;
revoke execute on function public.purge_old_data() from public, anon, authenticated;
grant execute on function public.set_retention(uuid, integer) to authenticated;
grant execute on function public.request_org_deletion(uuid) to authenticated;
grant execute on function public.cancel_org_deletion(uuid) to authenticated;
grant execute on function public.purge_old_data() to service_role;

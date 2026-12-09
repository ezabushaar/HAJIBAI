-- Appointment requests and orders taken on a call, and a service menu with prices the
-- receptionist can quote. All three belong to one organization and follow its usual access rules.

-- 1. A message can be a plain message, an appointment request or an order. The details hold what
--    the caller asked for (preferred time, or items and a pickup time), as the agent wrote them.
--    Migration 0013 added kind for orders; appointments are added to what it allows.
alter table messages add column if not exists kind text not null default 'message';
alter table messages drop constraint if exists messages_kind_check;
alter table messages add constraint messages_kind_check check (kind in ('message', 'appointment', 'order'));
alter table messages add column if not exists details jsonb not null default '{}'::jsonb
  check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 4000);

-- 2. Services and prices, written by the owner. The price is the owner's own words ("$25",
--    "from $40", "call for a quote"), so the receptionist never works one out.
create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  price text not null default '' check (char_length(price) <= 60),
  description text not null default '' check (char_length(description) <= 300),
  position integer not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create index if not exists services_org_position on services (organization_id, position);
alter table services enable row level security;
grant select, insert, update, delete on services to authenticated;
grant select on services to service_role;
create policy services_read on services for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy services_insert on services for insert to authenticated
  with check (organization_id in (select private.admin_org_ids()));
create policy services_update on services for update to authenticated
  using (organization_id in (select private.admin_org_ids()))
  with check (organization_id in (select private.admin_org_ids()));
create policy services_delete on services for delete to authenticated
  using (organization_id in (select private.admin_org_ids()));

-- At most 200 services per organization.
create or replace function private.services_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from services where organization_id = new.organization_id) >= 200 then
    raise exception 'too many services' using errcode = '22023';
  end if;
  return new;
end $$;
revoke execute on function private.services_limit() from public, anon, authenticated;
drop trigger if exists services_limit on services;
create trigger services_limit before insert on services for each row execute function private.services_limit();

-- 3. Changes to the menu show in the organization's activity log.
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
  elsif tg_table_name = 'services' then
    v_action := 'menu.changed';
  else
    return coalesce(new, old);
  end if;
  insert into audit_events (organization_id, actor_user_id, action, detail) values (v_org, v_uid, v_action, v_detail);
  return coalesce(new, old);
end $$;
revoke execute on function private.record_change() from public, anon, authenticated;
drop trigger if exists record_menu_change on services;
create trigger record_menu_change after insert or update or delete on services for each row execute function private.record_change();

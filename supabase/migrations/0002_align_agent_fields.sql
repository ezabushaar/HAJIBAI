-- Align the schema with the fields the voice agent reads and writes.
-- Additive, except routing_rules which is rebuilt (it holds no data yet).

alter table receptionist_configs add column version integer not null default 1;

alter table knowledge_items
  add column category text not null default 'faq',
  add column source text not null default '',
  add column valid_from date,
  add column valid_to date,
  add column event_type text;

alter table contacts
  add column approved boolean not null default false;

alter table schedule_exceptions add column label text not null default '';

drop table routing_rules;
create table routing_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  intent text not null,
  priority smallint not null default 1,
  contact_ids uuid[] not null default '{}',
  hours_label text,
  fallback text not null default 'take_message' check (fallback in ('take_message','voicemail','none'))
);
create index on routing_rules (organization_id);
alter table routing_rules enable row level security;
grant select, insert, update, delete on routing_rules to authenticated;
create policy routing_rules_read on routing_rules for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy routing_rules_insert on routing_rules for insert to authenticated
  with check (organization_id in (select private.admin_org_ids()));
create policy routing_rules_update on routing_rules for update to authenticated
  using (organization_id in (select private.admin_org_ids()))
  with check (organization_id in (select private.admin_org_ids()));
create policy routing_rules_delete on routing_rules for delete to authenticated
  using (organization_id in (select private.admin_org_ids()));

-- A contact id listed in a rule must belong to the same organization.
create function private.rule_contacts_in_org() returns trigger language plpgsql as $$
begin
  if exists (
    select 1 from unnest(new.contact_ids) as cid
    where not exists (
      select 1 from contacts c where c.id = cid and c.organization_id = new.organization_id)
  ) then
    raise exception 'routing rule references a contact from another organization';
  end if;
  return new;
end $$;
create trigger routing_rules_contacts_check before insert or update on routing_rules
  for each row execute function private.rule_contacts_in_org();

-- Match the outcomes the dialer can report.
alter table transfer_attempts drop constraint transfer_attempts_status_check;
alter table transfer_attempts add constraint transfer_attempts_status_check
  check (status in ('connected','busy','no_answer','rejected','failed','not_attempted'));

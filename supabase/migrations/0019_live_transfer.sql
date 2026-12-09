-- Live transfer to a person.
-- The owner chooses in the dashboard which contacts may receive a transferred call, and during
-- which opening-hours schedule. The voice agent reads that as routing rules under the intent
-- "general" and only ever dials a contact it found there. Dialing itself stays behind
-- ALLOW_REAL_OUTBOUND in the voice agent; nothing here places a call.

-- A short reason next to each outcome, such as "486 Busy Here". Never a phone number.
alter table transfer_attempts
  add column detail text check (detail is null or char_length(detail) <= 80);

-- A contact that may receive transfers needs a number to ring. Checked for new and changed rows.
alter table contacts
  add constraint contacts_transfer_needs_phone check (not approved or phone_e164 is not null) not valid;

-- Allow or stop transfers to one contact, in one step. With p_allowed, the contact is approved and
-- gets one general routing rule, limited to the named schedule (empty means any time). Without it,
-- the approval and the rule are removed. Runs as the signed-in user, so row level security applies.
create function public.set_contact_transfer(p_contact uuid, p_allowed boolean, p_hours_label text)
returns void language plpgsql security invoker set search_path = public as $$
declare
  v_org uuid;
  v_label text := nullif(btrim(coalesce(p_hours_label, '')), '');
  v_next integer;
begin
  select organization_id into v_org from contacts where id = p_contact;
  if v_org is null or v_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_label is not null and char_length(v_label) > 40 then
    raise exception 'schedule name too long' using errcode = '22023';
  end if;
  update contacts set approved = coalesce(p_allowed, false) where id = p_contact;
  delete from routing_rules
    where organization_id = v_org and intent = 'general' and contact_ids = array[p_contact];
  if coalesce(p_allowed, false) then
    select coalesce(max(priority), 0) + 1 into v_next
      from routing_rules where organization_id = v_org and intent = 'general';
    insert into routing_rules (organization_id, intent, priority, contact_ids, hours_label)
      values (v_org, 'general', least(v_next, 32767), array[p_contact], v_label);
  end if;
end $$;
revoke all on function public.set_contact_transfer(uuid, boolean, text) from public, anon;
grant execute on function public.set_contact_transfer(uuid, boolean, text) to authenticated;

-- A deleted contact leaves no id behind in any routing rule, and a rule left with nobody goes.
-- Runs as the table owner so it also works when a whole organization is deleted by the server.
create function private.forget_deleted_contact() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update routing_rules set contact_ids = array_remove(contact_ids, old.id)
    where organization_id = old.organization_id and old.id = any(contact_ids);
  delete from routing_rules
    where organization_id = old.organization_id and cardinality(contact_ids) = 0;
  return old;
end $$;
revoke all on function private.forget_deleted_contact() from public, anon, authenticated;
create trigger contacts_forget_in_rules after delete on contacts
  for each row execute function private.forget_deleted_contact();

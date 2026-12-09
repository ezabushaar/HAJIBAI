-- CRM: every caller becomes a contact with a stage, an email, a company, labels and a next
-- follow-up date. Owners and admins edit them; the team sees them. Hand-added contacts are allowed.
alter table callers
  add column if not exists stage text not null default 'new' check (stage in ('new', 'lead', 'customer', 'vip', 'lost')),
  add column if not exists email text not null default '' check (char_length(email) <= 254),
  add column if not exists company text not null default '' check (char_length(company) <= 120),
  add column if not exists labels text[] not null default '{}' check (cardinality(labels) <= 10),
  add column if not exists follow_up_on date,
  add column if not exists updated_at timestamptz;
grant update (name, notes, stage, email, company, labels, follow_up_on, updated_at) on callers to authenticated;
create index if not exists callers_follow_up on callers (organization_id, follow_up_on) where follow_up_on is not null;

-- Notes on a contact over time (a call back, a visit, an order), newest first.
create table if not exists contact_notes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  caller_id uuid not null references callers(id) on delete cascade,
  author_id uuid,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists contact_notes_caller on contact_notes (caller_id, created_at desc);
alter table contact_notes enable row level security;
revoke all on contact_notes from anon, authenticated;
grant select, insert, delete on contact_notes to authenticated;
grant select on contact_notes to service_role;
create policy contact_notes_read on contact_notes for select to authenticated
  using (organization_id in (select private.member_org_ids()));
-- Anyone on the team can add a note, as themselves, to a contact of their own organization.
create policy contact_notes_add on contact_notes for insert to authenticated
  with check (
    organization_id in (select private.member_org_ids())
    and author_id = auth.uid()
    and exists (select 1 from callers c where c.id = caller_id and c.organization_id = contact_notes.organization_id)
  );
create policy contact_notes_delete on contact_notes for delete to authenticated
  using (author_id = auth.uid() or organization_id in (select private.admin_org_ids()));

-- Add a contact by hand (someone who has not called yet).
create or replace function public.add_contact(p_org uuid, p_e164 text, p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_e164 is null or p_e164 !~ '^\+[1-9][0-9]{6,14}$' then
    raise exception 'not a phone number' using errcode = '22023';
  end if;
  insert into callers (organization_id, e164, name, call_count)
    values (p_org, p_e164, left(coalesce(p_name, ''), 120), 0)
    on conflict (organization_id, e164) do update set name = case when callers.name = '' then excluded.name else callers.name end
    returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.add_contact(uuid, text, text) from public, anon;
grant execute on function public.add_contact(uuid, text, text) to authenticated;

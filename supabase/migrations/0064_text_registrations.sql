-- Texting registration (10DLC), one per business, filed under that business's own name.
-- The business fills in its legal details. A HAJIB platform admin approves each request (filing
-- costs money), then the site files the brand and campaign with the carrier and attaches the
-- business's own number. Texting turns on for that business only when the carrier approves.
create table if not exists text_registrations (
  organization_id uuid primary key references organizations(id) on delete cascade,
  carrier text not null default 'telnyx' check (carrier in ('telnyx', 'twilio')),
  status text not null default 'draft' check (status in (
    'draft',            -- being filled in by the business
    'requested',        -- sent to HAJIB for approval
    'filing',           -- HAJIB approved; the site is filing with the carrier
    'carrier_review',   -- filed; waiting for the carrier
    'approved',         -- carrier approved: texting can be used
    'rejected',         -- carrier or HAJIB rejected; see reason
    'failed'            -- filing hit an error; see reason
  )),
  entity_type text not null default 'PRIVATE_PROFIT' check (entity_type in ('PRIVATE_PROFIT', 'PUBLIC_PROFIT', 'NON_PROFIT', 'GOVERNMENT')),
  legal_name text not null default '' check (length(legal_name) <= 120),
  display_name text not null default '' check (length(display_name) <= 60),
  ein text not null default '' check (ein = '' or ein ~ '^[0-9]{9}$'),
  street text not null default '' check (length(street) <= 120),
  city text not null default '' check (length(city) <= 60),
  state text not null default '' check (state = '' or state ~ '^[A-Z]{2}$'),
  postal text not null default '' check (postal = '' or postal ~ '^[0-9]{5}$'),
  website text not null default '' check (length(website) <= 200),
  contact_email text not null default '' check (length(contact_email) <= 254),
  contact_phone text not null default '' check (contact_phone = '' or contact_phone ~ '^\+1[0-9]{10}$'),
  vertical text not null default 'PROFESSIONAL' check (length(vertical) <= 40),
  -- Carrier ids, written only by the site.
  brand_id text,
  campaign_id text,
  reason text check (reason is null or length(reason) <= 500),
  requested_at timestamptz,
  requested_by uuid,
  approved_by_email text,
  filed_at timestamptz,
  decided_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table text_registrations enable row level security;

-- Members of the business can see their own registration.
drop policy if exists text_registrations_read on text_registrations;
create policy text_registrations_read on text_registrations for select to authenticated
  using (organization_id in (select private.member_org_ids()));

grant select on text_registrations to authenticated;
grant select, insert, update on text_registrations to service_role;

-- Owners and admins fill in or correct their details, only while nothing is being filed. The
-- status can only move to 'draft' or 'requested' this way; the carrier ids and decisions are never
-- writable from the browser.
create or replace function public.save_text_registration(p jsonb, p_request boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_status text;
begin
  v_org := (p->>'organization_id')::uuid;
  if auth.uid() is null or v_org is null or v_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select status into v_status from text_registrations where organization_id = v_org;
  if v_status in ('requested', 'filing', 'carrier_review', 'approved') then
    raise exception 'locked' using errcode = '55000';
  end if;
  insert into text_registrations as r (organization_id, entity_type, legal_name, display_name, ein, street, city, state, postal,
    website, contact_email, contact_phone, vertical, status, reason, requested_at, requested_by, updated_at)
  values (v_org, coalesce(p->>'entity_type', 'PRIVATE_PROFIT'), coalesce(p->>'legal_name', ''), coalesce(p->>'display_name', ''),
    coalesce(p->>'ein', ''), coalesce(p->>'street', ''), coalesce(p->>'city', ''), coalesce(p->>'state', ''), coalesce(p->>'postal', ''),
    coalesce(p->>'website', ''), coalesce(p->>'contact_email', ''), coalesce(p->>'contact_phone', ''), coalesce(p->>'vertical', 'PROFESSIONAL'),
    case when p_request then 'requested' else 'draft' end, null,
    case when p_request then now() else null end, case when p_request then auth.uid() else null end, now())
  on conflict (organization_id) do update set
    entity_type = excluded.entity_type, legal_name = excluded.legal_name, display_name = excluded.display_name, ein = excluded.ein,
    street = excluded.street, city = excluded.city, state = excluded.state, postal = excluded.postal, website = excluded.website,
    contact_email = excluded.contact_email, contact_phone = excluded.contact_phone, vertical = excluded.vertical,
    status = excluded.status, reason = null, requested_at = excluded.requested_at, requested_by = excluded.requested_by, updated_at = now();
end $$;

revoke execute on function public.save_text_registration(jsonb, boolean) from public, anon;
grant execute on function public.save_text_registration(jsonb, boolean) to authenticated;

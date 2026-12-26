-- Keeping an existing number: the business asks to move (port) it to HAJIB. The request is checked
-- by the HAJIB team, who create the carrier order and finish the paperwork (letter of
-- authorization) with the carrier. Forwarding keeps calls flowing meanwhile.
create table if not exists port_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  numbers text[] not null check (cardinality(numbers) between 1 and 10),
  current_carrier text not null default '',
  account_name text not null,
  account_number text not null default '',
  pin_enc text,
  service_address text not null,
  authorized_by text not null,
  status text not null default 'requested' check (status in ('requested', 'draft_created', 'submitted', 'ported', 'rejected', 'cancelled')),
  carrier_order_id text,
  detail text,
  requested_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists port_requests_org on port_requests(organization_id, created_at desc);
alter table port_requests enable row level security;
create policy port_requests_read on port_requests for select to authenticated
  using (organization_id in (select private.member_org_ids()));

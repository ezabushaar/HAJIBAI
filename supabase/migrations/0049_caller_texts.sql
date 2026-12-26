-- Texts to callers, from the business's own number: a booking confirmation, the address, or a link
-- the owner listed (website, menu, booking page). Off until the owner turns it on; the platform
-- switch CALLER_SMS stays off until carrier registration (A2P 10DLC) is approved.
alter table receptionist_configs
  add column if not exists caller_texts_enabled boolean not null default false,
  add column if not exists caller_text_links jsonb not null default '[]'::jsonb,
  add column if not exists caller_text_address text not null default '' check (length(caller_text_address) <= 200);

create table if not exists caller_texts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  call_id uuid,
  to_e164 text not null,
  kind text not null check (kind in ('booking', 'address', 'link')),
  body text not null,
  status text not null default 'sent' check (status in ('sent', 'failed', 'skipped')),
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists caller_texts_org on caller_texts(organization_id, created_at desc);
create index if not exists caller_texts_to on caller_texts(to_e164, created_at desc);
alter table caller_texts enable row level security;
create policy caller_texts_read on caller_texts for select to authenticated
  using (organization_id in (select private.member_org_ids()));

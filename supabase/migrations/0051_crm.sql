-- Connections to the CRMs businesses already use. Each call is sent once, after it ends: the
-- caller is found or added as a contact and the call summary is added as a note.
-- The owner pastes their own access token (HubSpot private app, GoHighLevel private integration).
-- Tokens are encrypted by the website and never readable from a browser.
create table if not exists crm_connections (
  organization_id uuid not null references organizations(id) on delete cascade,
  kind text not null check (kind in ('hubspot', 'gohighlevel')),
  token_enc text not null,
  account_ref text not null default '',
  enabled boolean not null default true,
  last_error text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (organization_id, kind)
);
alter table crm_connections enable row level security;
alter table calls add column if not exists crm_synced_at timestamptz;

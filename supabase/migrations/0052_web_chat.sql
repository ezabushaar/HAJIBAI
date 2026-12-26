-- Website chat: the receptionist answers visitors by text on the business's own website.
-- chat_key is public (it is in the embed code); it only opens a chat with this business.
alter table receptionist_configs
  add column if not exists chat_enabled boolean not null default false,
  add column if not exists chat_key text unique;

-- One row per chat started, for limits and the owner's count. No visitor identity is kept,
-- only a hash of their network address for the daily limit.
create table if not exists web_chats (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  room text not null,
  visitor_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists web_chats_org on web_chats(organization_id, created_at desc);
create index if not exists web_chats_visitor on web_chats(visitor_hash, created_at desc);
alter table web_chats enable row level security;
create policy web_chats_read on web_chats for select to authenticated
  using (organization_id in (select private.member_org_ids()));

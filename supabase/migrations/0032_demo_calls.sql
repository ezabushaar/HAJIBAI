-- Public demo calls from the website's industry pages. Only a salted hash of the visitor's
-- address is kept, to limit how many demos one visitor can start. Server only.
create table if not exists demo_calls (
  id uuid primary key default gen_random_uuid(),
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  industry text not null check (char_length(industry) <= 40),
  room text not null,
  created_at timestamptz not null default now()
);
create index if not exists demo_calls_visitor on demo_calls (visitor_hash, created_at desc);
create index if not exists demo_calls_time on demo_calls (created_at desc);
alter table demo_calls enable row level security;
revoke all on demo_calls from anon, authenticated;
grant select, insert, delete on demo_calls to service_role;

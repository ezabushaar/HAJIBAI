-- When each part of the platform last worked, and last failed. The server writes one row per
-- part (email, the daily job, the Stripe webhook); nothing here is customer data, and only the
-- server can read or write it.

create table if not exists platform_heartbeats (
  name text primary key check (name ~ '^[a-z_]{2,40}$'),
  ok_at timestamptz,
  fail_at timestamptz,
  note text check (char_length(note) <= 200)
);
alter table platform_heartbeats enable row level security;
revoke all on platform_heartbeats from public, anon, authenticated;
grant select on platform_heartbeats to service_role;

create or replace function public.beat(p_name text, p_ok boolean, p_note text default null)
returns void language sql security definer set search_path = public as $$
  insert into platform_heartbeats as h (name, ok_at, fail_at, note)
  values (p_name, case when p_ok then now() end, case when p_ok then null else now() end, left(p_note, 200))
  on conflict (name) do update set
    ok_at = case when p_ok then now() else h.ok_at end,
    fail_at = case when p_ok then h.fail_at else now() end,
    note = case when p_ok then h.note else left(p_note, 200) end
$$;
revoke execute on function public.beat(text, boolean, text) from public, anon, authenticated;
grant execute on function public.beat(text, boolean, text) to service_role;

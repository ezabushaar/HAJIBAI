-- Callers the receptionist remembers, lead tags on calls, and a web address that receives each call.

-- 1. People who called, one row per organization and number. The voice agent writes through
--    record_caller only; owners can rename, add notes or remove.
create table if not exists callers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  e164 text not null check (char_length(e164) between 3 and 32),
  name text not null default '' check (char_length(name) <= 120),
  notes text not null default '' check (char_length(notes) <= 1000),
  call_count integer not null default 0,
  last_call_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, e164)
);
alter table callers enable row level security;
grant select, delete on callers to authenticated;
grant update (name, notes) on callers to authenticated;
create policy callers_read on callers for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy callers_update on callers for update to authenticated
  using (organization_id in (select private.admin_org_ids()))
  with check (organization_id in (select private.admin_org_ids()));
create policy callers_delete on callers for delete to authenticated
  using (organization_id in (select private.admin_org_ids()));
grant select on callers to service_role;
revoke truncate, references, trigger on callers from anon, authenticated, service_role;

-- Counts a call from this number. A name is only filled in when none is saved yet, so an owner's
-- correction is never overwritten by what a caller said.
create or replace function public.record_caller(p_org uuid, p_e164 text, p_name text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_e164 is null or char_length(p_e164) not between 3 and 32 then return; end if;
  insert into public.callers (organization_id, e164, name, call_count, last_call_at)
  values (p_org, p_e164, left(coalesce(p_name, ''), 120), case when coalesce(p_name, '') = '' then 1 else 0 end, now())
  on conflict (organization_id, e164) do update
    set call_count = public.callers.call_count + case when coalesce(p_name, '') = '' then 1 else 0 end,
        last_call_at = now(),
        name = case when public.callers.name = '' then left(coalesce(p_name, ''), 120) else public.callers.name end;
end $$;
revoke execute on function public.record_caller(uuid, text, text) from public, anon, authenticated;
grant execute on function public.record_caller(uuid, text, text) to service_role;

-- 2. Lead tags the receptionist puts on a call.
alter table calls add column if not exists tags text[] not null default '{}'
  check (tags <@ array['new_lead', 'existing_customer', 'urgent', 'spam', 'wrong_number']::text[]);

-- 3. A web address (Zapier, Make, or the owner's own) that receives a summary of each call.
alter table receptionist_configs add column if not exists webhook_url text not null default ''
  check (webhook_url = '' or (webhook_url ~ '^https://[^\s]+$' and char_length(webhook_url) <= 500));

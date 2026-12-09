-- Outbound calling: the team dials from the dashboard, or the receptionist ("Have Hajib call")
-- calls someone back. Every organization calls FROM ITS OWN number in phone_numbers; the number is
-- chosen here and on the server, never taken from what a browser sent. Real dialing stays behind
-- ALLOW_REAL_OUTBOUND and an outbound trunk on the server and in the voice agent; nothing in this
-- migration places a call.

-- 1. One row per outbound attempt. Written only by the server role (website server and voice
--    agent). Members read their own organization's rows.
create table if not exists outbound_calls (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  kind text not null check (kind in ('staff', 'ai')),
  placed_by uuid,
  to_e164 text not null check (to_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  from_e164 text not null check (from_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  room text unique check (room is null or char_length(room) <= 100),
  purpose text check (purpose is null or purpose in
    ('return_missed_call', 'follow_up_message', 'confirm_appointment', 'custom')),
  note text not null default '' check (char_length(note) <= 300),
  message_id uuid references messages(id) on delete set null,
  status text not null default 'queued' check (status in
    ('queued', 'dialing', 'connected', 'busy', 'no_answer', 'rejected', 'failed',
     'not_attempted', 'voicemail', 'opted_out')),
  -- A short reason for the owner, such as "486 Busy Here" or "outbound_off". Never a phone number.
  detail text check (detail is null or char_length(detail) <= 80),
  call_id uuid references calls(id) on delete set null,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  check (kind = 'staff' or purpose is not null)
);
create index if not exists outbound_calls_org_time on outbound_calls (organization_id, created_at desc);
create index if not exists outbound_calls_org_number on outbound_calls (organization_id, to_e164, created_at desc);

alter table outbound_calls enable row level security;
revoke all on outbound_calls from anon, authenticated, service_role;
grant select on outbound_calls to authenticated;
grant select, insert, update on outbound_calls to service_role;
create policy outbound_calls_read on outbound_calls for select to authenticated
  using (organization_id in (select private.member_org_ids()));

-- The caller ID must be one of the organization's own numbers. Checked on every write, whoever
-- writes, so a bug upstream cannot call out as another organization.
create or replace function private.outbound_from_is_own_number() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from phone_numbers where organization_id = new.organization_id and e164 = new.from_e164) then
    raise exception 'the caller ID is not a number of this organization' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function private.outbound_from_is_own_number() from public, anon, authenticated;
drop trigger if exists outbound_calls_own_number on outbound_calls;
create trigger outbound_calls_own_number before insert or update of from_e164, organization_id on outbound_calls
  for each row execute function private.outbound_from_is_own_number();

-- 2. Calls history shows outbound calls too. For an outbound call, caller_e164 holds the other
--    party (the person called) and dialed_e164 the organization's own number, so the history reads
--    the same way for both directions.
alter table calls
  add column if not exists direction text not null default 'inbound' check (direction in ('inbound', 'outbound')),
  add column if not exists placed_by uuid;

-- 3. "OK for AI to call": the owner's note that this person agreed to be called by the
--    receptionist. Kept with who said so and when. Set only through set_ai_call_consent.
alter table callers
  add column if not exists ai_call_ok boolean not null default false,
  add column if not exists ai_call_ok_by uuid,
  add column if not exists ai_call_ok_at timestamptz;

-- Owners and admins mark (or unmark) a number. A number that never called gets a contact row with
-- no calls, so the mark has somewhere to live. Runs as definer because browsers cannot insert
-- callers; the organization check below is the guard.
create or replace function public.set_ai_call_consent(p_org uuid, p_e164 text, p_ok boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_e164 is null or p_e164 !~ '^\+[1-9][0-9]{6,14}$' then
    raise exception 'not a phone number' using errcode = '22023';
  end if;
  insert into callers (organization_id, e164, call_count, ai_call_ok, ai_call_ok_by, ai_call_ok_at)
  values (p_org, p_e164, 0, coalesce(p_ok, false),
          case when coalesce(p_ok, false) then auth.uid() end, case when coalesce(p_ok, false) then now() end)
  on conflict (organization_id, e164) do update
    set ai_call_ok = excluded.ai_call_ok, ai_call_ok_by = excluded.ai_call_ok_by, ai_call_ok_at = excluded.ai_call_ok_at;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, auth.uid(), case when coalesce(p_ok, false) then 'outbound.ai_consent_on' else 'outbound.ai_consent_off' end,
          '{}'::jsonb);
end $$;
revoke execute on function public.set_ai_call_consent(uuid, text, boolean) from public, anon;
grant execute on function public.set_ai_call_consent(uuid, text, boolean) to authenticated;

-- 4. Everything the server needs to decide whether one outbound call may go ahead, for one
--    organization, in one read. The decision itself is made in apps/dashboard/lib/core/outbound.ts.
--    "Today" is the last 24 hours. Attempts recorded as not_attempted do not count.
create or replace function public.outbound_facts(p_org uuid, p_to text)
returns table (
  from_e164 text, business_name text, timezone text, blocked boolean, known_caller boolean,
  ai_consent boolean, staff_today integer, ai_today integer, ai_to_number_today integer,
  ai_active_to_number boolean, usage_limited boolean, disabled text[]
) language plpgsql stable security definer set search_path = public as $$
declare
  v_since timestamptz := now() - interval '24 hours';
  u record;
begin
  if p_org is null then raise exception 'organization required' using errcode = '22023'; end if;
  from_e164 := (select p.e164 from phone_numbers p where p.organization_id = p_org order by p.created_at, p.e164 limit 1);
  select coalesce(nullif(btrim(r.display_name), ''), o.name), nullif(btrim(r.timezone), '')
    into business_name, timezone
    from organizations o left join receptionist_configs r on r.organization_id = o.id where o.id = p_org;
  blocked := exists (select 1 from blocked_numbers b where b.organization_id = p_org and b.e164 = p_to);
  known_caller := exists (select 1 from callers c where c.organization_id = p_org and c.e164 = p_to and c.call_count > 0);
  ai_consent := exists (select 1 from callers c where c.organization_id = p_org and c.e164 = p_to and c.ai_call_ok);
  staff_today := (select count(*) from outbound_calls x where x.organization_id = p_org and x.kind = 'staff'
                    and x.created_at > v_since and x.status <> 'not_attempted');
  ai_today := (select count(*) from outbound_calls x where x.organization_id = p_org and x.kind = 'ai'
                 and x.created_at > v_since and x.status <> 'not_attempted');
  ai_to_number_today := (select count(*) from outbound_calls x where x.organization_id = p_org and x.kind = 'ai'
                           and x.to_e164 = p_to and x.created_at > v_since and x.status <> 'not_attempted');
  ai_active_to_number := exists (select 1 from outbound_calls x where x.organization_id = p_org and x.kind = 'ai'
                           and x.to_e164 = p_to and x.ended_at is null and x.status in ('queued', 'dialing', 'connected')
                           and x.created_at > now() - interval '30 minutes');
  usage_limited := false;
  begin
    select * into u from private.compute_usage(p_org, now());
    usage_limited := coalesce(u.state = 'over' and u.at_limit = 'limited', false);
  exception when others then
    raise warning 'usage not checked for outbound: %', sqlerrm;
  end;
  disabled := coalesce((select f.disabled from organization_features f where f.organization_id = p_org), '{}');
  return next;
end $$;
revoke execute on function public.outbound_facts(uuid, text) from public, anon, authenticated;
grant execute on function public.outbound_facts(uuid, text) to service_role;

-- 5. The person asked not to be called again. Adds the number of THIS outbound call to THIS
--    organization's do-not-call list (the blocked numbers list) and records the outcome. The number
--    comes from the outbound row, never from what was said on the call.
create or replace function public.outbound_opt_out(p_org uuid, p_outbound uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_to text;
begin
  select to_e164 into v_to from outbound_calls where id = p_outbound and organization_id = p_org;
  if v_to is null then return false; end if;
  insert into blocked_numbers (organization_id, e164, note)
  values (p_org, v_to, 'Asked not to be called (outbound call)')
  on conflict (organization_id, e164) do nothing;
  update outbound_calls set status = 'opted_out' where id = p_outbound and organization_id = p_org;
  return true;
end $$;
revoke execute on function public.outbound_opt_out(uuid, uuid) from public, anon, authenticated;
grant execute on function public.outbound_opt_out(uuid, uuid) to service_role;

-- 6. Feature switches: "outbound" turns off all outbound calling for an organization, and
--    "outbound_ai" only the receptionist's calls. Both are on unless staff turn them off.
alter table organization_features drop constraint if exists organization_features_disabled_check;
alter table organization_features add constraint organization_features_disabled_check
  check (disabled <@ array['website_import', 'webhook', 'csv_export', 'number_purchase', 'outbound', 'outbound_ai']::text[]);

create or replace function public.admin_set_features(p_org uuid, p_disabled text[], p_actor uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_note text := private.admin_reason(p_note);
  v_before text[];
  v_new text[];
begin
  if not exists (select 1 from organizations where id = p_org) then
    raise exception 'organization not found' using errcode = 'P0002';
  end if;
  select coalesce(array_agg(distinct f order by f), '{}') into v_new from unnest(coalesce(p_disabled, '{}')) f;
  if not v_new <@ array['website_import', 'webhook', 'csv_export', 'number_purchase', 'outbound', 'outbound_ai']::text[] then
    raise exception 'unknown feature' using errcode = '22023';
  end if;
  select disabled into v_before from organization_features where organization_id = p_org for update;
  v_before := coalesce(v_before, '{}');
  if v_before @> v_new and v_new @> v_before then
    raise exception 'nothing changed' using errcode = '55000';
  end if;
  insert into organization_features (organization_id, disabled, updated_at) values (p_org, v_new, now())
  on conflict (organization_id) do update set disabled = excluded.disabled, updated_at = now();
  if 'webhook' = any(v_new) then
    update receptionist_configs set webhook_url = '' where organization_id = p_org and webhook_url <> '';
  end if;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, p_actor, 'admin.features_changed', jsonb_build_object('by', 'platform_admin', 'note', v_note,
    'before', jsonb_build_object('turned_off', v_before), 'after', jsonb_build_object('turned_off', v_new)));
end $$;

revoke truncate, references, trigger on outbound_calls from anon, authenticated, service_role;

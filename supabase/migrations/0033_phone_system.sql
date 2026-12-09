-- Team phone system: every employee gets a line with an extension, an optional direct number, and
-- rings in the browser and/or on their cell. Plus 911 done properly for outbound calling:
--
--  * Kari's Law: 911 can be dialed directly (no prefix) from every line, and a notification goes to
--    the business the moment it is dialed (emergency_calls + email, see lib/server/emergency.ts).
--  * RAY BAUM'S Act: each line has a dispatchable location (street address plus suite or floor). A
--    staff member confirms where they are, and is asked again when their connection changes.
--  * 47 CFR 9.11: a plain-language notice of what 911 can and cannot do here, accepted per person
--    and kept on record (e911_notices).
--
-- Nothing in this migration places a call or registers anything with the carrier.

-- 1. Emergency locations. A business location (owned_by null) is added by owners and admins. A
--    personal one (a staff member's home office) is added by that person and seen only by them and
--    the admins. carrier_* says whether the address is registered with the phone carrier.
create table if not exists emergency_locations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  owned_by uuid,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  street text not null check (char_length(btrim(street)) between 3 and 120),
  detail text not null default '' check (char_length(detail) <= 60), -- suite, floor or room
  city text not null check (char_length(btrim(city)) between 2 and 60),
  state text not null check (state ~ '^[A-Z]{2}$'),
  postal text not null check (postal ~ '^[0-9]{5}(-[0-9]{4})?$'),
  carrier_address_sid text check (carrier_address_sid is null or carrier_address_sid ~ '^AD[0-9a-f]{32}$'),
  carrier_status text not null default 'not_sent' check (carrier_status in ('not_sent', 'pending', 'registered', 'failed')),
  carrier_detail text check (carrier_detail is null or char_length(carrier_detail) <= 120),
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists emergency_locations_org on emergency_locations (organization_id);
alter table emergency_locations enable row level security;
revoke all on emergency_locations from anon, authenticated;
grant select on emergency_locations to authenticated;
grant select, insert, update, delete on emergency_locations to service_role;
drop policy if exists emergency_locations_read on emergency_locations;
create policy emergency_locations_read on emergency_locations for select to authenticated
  using (organization_id in (select private.member_org_ids())
         and (owned_by is null or owned_by = auth.uid() or organization_id in (select private.admin_org_ids())));

-- 2. Lines. One per employee. Extensions are 3 to 5 digits, never start with 9 or 0, and are never
--    a three-digit service code such as 211 or 911, so nothing internal can collide with 911.
create table if not exists team_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null,
  extension text not null check (extension ~ '^[1-8][0-9]{2,4}$' and extension !~ '^[1-8]11$'),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  direct_e164 text unique check (direct_e164 is null or direct_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  cell_e164 text check (cell_e164 is null or cell_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  ring_browser boolean not null default true,
  ring_cell boolean not null default false,
  take_calls boolean not null default true,       -- the receptionist may put callers through
  caller_id text not null default 'company' check (caller_id in ('company', 'direct')),
  enabled boolean not null default true,
  location_id uuid references emergency_locations(id) on delete set null,
  location_confirmed_at timestamptz,
  location_ip_hash text check (location_ip_hash is null or location_ip_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id),
  unique (organization_id, extension),
  check (ring_cell = false or cell_e164 is not null),
  check (caller_id = 'company' or direct_e164 is not null)
);
create index if not exists team_lines_org on team_lines (organization_id);
alter table team_lines enable row level security;
revoke all on team_lines from anon, authenticated;
grant select on team_lines to authenticated;
grant select, insert, update, delete on team_lines to service_role;
drop policy if exists team_lines_read on team_lines;
create policy team_lines_read on team_lines for select to authenticated
  using (organization_id in (select private.member_org_ids()));

-- A direct number must be one of the organization's own numbers, and a line's location must be a
-- business location or the line owner's own personal one.
create or replace function private.team_line_checks() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.direct_e164 is not null and not exists (
    select 1 from phone_numbers where organization_id = new.organization_id and e164 = new.direct_e164) then
    raise exception 'the direct number is not a number of this organization' using errcode = '42501';
  end if;
  if not exists (select 1 from memberships where organization_id = new.organization_id and user_id = new.user_id) then
    raise exception 'not a member of this organization' using errcode = '42501';
  end if;
  if new.location_id is not null and not exists (
    select 1 from emergency_locations l where l.id = new.location_id and l.organization_id = new.organization_id
      and (l.owned_by is null or l.owned_by = new.user_id)) then
    raise exception 'that location cannot be used for this line' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function private.team_line_checks() from public, anon, authenticated;
drop trigger if exists team_lines_checks on team_lines;
create trigger team_lines_checks before insert or update on team_lines
  for each row execute function private.team_line_checks();

-- 3. Who is told when 911 is dialed, besides the owners and admins, and how long lines ring.
create table if not exists phone_settings (
  organization_id uuid primary key references organizations(id) on delete cascade,
  e911_notify_emails text[] not null default '{}' check (cardinality(e911_notify_emails) <= 5),
  ring_seconds integer not null default 25 check (ring_seconds between 10 and 60),
  updated_at timestamptz not null default now()
);
alter table phone_settings enable row level security;
revoke all on phone_settings from anon, authenticated;
grant select on phone_settings to authenticated;
grant select, insert, update on phone_settings to service_role;
drop policy if exists phone_settings_read on phone_settings;
create policy phone_settings_read on phone_settings for select to authenticated
  using (organization_id in (select private.member_org_ids()));

-- 4. The 911 notice each person accepted, and when. Kept as the record of customer notification.
create table if not exists e911_notices (
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null,
  version text not null check (version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  accepted_at timestamptz not null default now(),
  primary key (organization_id, user_id, version)
);
alter table e911_notices enable row level security;
revoke all on e911_notices from anon, authenticated;
grant select on e911_notices to authenticated;
grant select, insert on e911_notices to service_role;
drop policy if exists e911_notices_read on e911_notices;
create policy e911_notices_read on e911_notices for select to authenticated
  using (user_id = auth.uid() or organization_id in (select private.admin_org_ids()));

-- 5. Every 911 (and 933 test) call, written by the server the moment it is dialed. Every member can
--    read them, so the dashboard shows the alert to whoever is signed in.
create table if not exists emergency_calls (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  line_id uuid references team_lines(id) on delete set null,
  user_id uuid,
  dialed text not null check (dialed in ('911', '933')),
  from_e164 text check (from_e164 is null or from_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  caller_name text not null default '' check (char_length(caller_name) <= 60),
  location_text text not null default '' check (char_length(location_text) <= 300),
  location_registered boolean not null default false,
  room text,
  status text not null default 'dialing' check (status in ('dialing', 'connected', 'ended', 'failed', 'not_attempted')),
  notified_at timestamptz,
  notify_detail text check (notify_detail is null or char_length(notify_detail) <= 120),
  seen_by uuid[] not null default '{}',
  placed_at timestamptz not null default now()
);
create index if not exists emergency_calls_org_time on emergency_calls (organization_id, placed_at desc);
alter table emergency_calls enable row level security;
revoke all on emergency_calls from anon, authenticated;
grant select on emergency_calls to authenticated;
grant select, insert, update on emergency_calls to service_role;
drop policy if exists emergency_calls_read on emergency_calls;
create policy emergency_calls_read on emergency_calls for select to authenticated
  using (organization_id in (select private.member_org_ids()));

-- 6. Rings: a call waiting for a person. The voice agent (or the server, for a call between
--    extensions) writes one; the line owner's browser sees it and answers through the server.
create table if not exists rings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  line_id uuid not null references team_lines(id) on delete cascade,
  room text not null check (char_length(room) <= 100),
  kind text not null default 'inbound' check (kind in ('inbound', 'internal')),
  from_label text not null default '' check (char_length(from_label) <= 80),
  from_e164 text check (from_e164 is null or from_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  status text not null default 'ringing' check (status in ('ringing', 'answered', 'declined', 'missed', 'cancelled')),
  answered_via text check (answered_via is null or answered_via in ('browser', 'cell')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '40 seconds'
);
create index if not exists rings_line_time on rings (line_id, created_at desc);
alter table rings enable row level security;
revoke all on rings from anon, authenticated;
grant select on rings to authenticated;
grant select, insert, update on rings to service_role;
drop policy if exists rings_read on rings;
create policy rings_read on rings for select to authenticated
  using (line_id in (select id from team_lines where user_id = auth.uid()));

-- The browser hears about rings and 911 alerts as they happen. Skipped where there is no realtime.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table rings; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table emergency_calls; exception when duplicate_object then null; end;
  end if;
end $$;

-- 7. Who a call or message was for, and who a caller last talked to (so a call back reaches them).
alter table calls add column if not exists line_id uuid references team_lines(id) on delete set null;
alter table messages add column if not exists line_id uuid references team_lines(id) on delete set null;
alter table callers add column if not exists last_line_id uuid references team_lines(id) on delete set null;
alter table outbound_calls add column if not exists line_id uuid references team_lines(id) on delete set null;

-- 7b. Which 911 address each number carries at the carrier. 911 calls go out with a number whose
--     address is registered, so the call reaches the dispatch center for that address. A direct
--     number follows its owner's current location; the main number carries the business address.
alter table phone_numbers
  add column if not exists e911_location_id uuid references emergency_locations(id) on delete set null,
  add column if not exists e911_status text not null default 'none'
    check (e911_status in ('none', 'removing', 'pending', 'registered', 'failed')),
  add column if not exists e911_detail text check (e911_detail is null or char_length(e911_detail) <= 120),
  add column if not exists e911_checked_at timestamptz;

-- Owners and admins choose the business address the main number (and any line without its own
-- number) uses for 911.
create or replace function public.set_number_location(p_org uuid, p_e164 text, p_location uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from emergency_locations where id = p_location and organization_id = p_org and owned_by is null) then
    raise exception 'choose one of the business locations' using errcode = '42501';
  end if;
  update phone_numbers set e911_location_id = p_location,
    e911_status = case when e911_location_id is distinct from p_location then
      (case when e911_status = 'none' then 'none' else 'removing' end) else e911_status end
  where organization_id = p_org and e164 = p_e164;
  if not found then raise exception 'not a number of this organization' using errcode = 'P0002'; end if;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, auth.uid(), 'phone.number_location_set', jsonb_build_object('location', p_location));
end $$;
revoke execute on function public.set_number_location(uuid, text, uuid) from public, anon;
grant execute on function public.set_number_location(uuid, text, uuid) to authenticated;

-- 8. Changes from the dashboard. Each checks who is asking.

-- Owners and admins set up a line for a team member.
create or replace function public.admin_save_line(
  p_org uuid, p_user uuid, p_extension text, p_name text, p_direct text, p_enabled boolean, p_take_calls boolean
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into team_lines (organization_id, user_id, extension, display_name, direct_e164, enabled, take_calls)
  values (p_org, p_user, btrim(p_extension), btrim(p_name), nullif(btrim(coalesce(p_direct, '')), ''),
          coalesce(p_enabled, true), coalesce(p_take_calls, true))
  on conflict (organization_id, user_id) do update set
    extension = excluded.extension, display_name = excluded.display_name, direct_e164 = excluded.direct_e164,
    enabled = excluded.enabled, take_calls = excluded.take_calls,
    caller_id = case when excluded.direct_e164 is null then 'company' else team_lines.caller_id end
  returning id into v_id;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, auth.uid(), 'phone.line_saved', jsonb_build_object('line', v_id, 'extension', btrim(p_extension)));
  return v_id;
end $$;
revoke execute on function public.admin_save_line(uuid, uuid, text, text, text, boolean, boolean) from public, anon;
grant execute on function public.admin_save_line(uuid, uuid, text, text, text, boolean, boolean) to authenticated;

create or replace function public.admin_remove_line(p_org uuid, p_line uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from team_lines where id = p_line and organization_id = p_org;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, auth.uid(), 'phone.line_removed', jsonb_build_object('line', p_line));
end $$;
revoke execute on function public.admin_remove_line(uuid, uuid) from public, anon;
grant execute on function public.admin_remove_line(uuid, uuid) to authenticated;

-- A team member's own settings: their cell, where calls ring, and which number customers see.
create or replace function public.save_my_line(
  p_org uuid, p_cell text, p_ring_browser boolean, p_ring_cell boolean, p_caller_id text
) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.member_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update team_lines set
    cell_e164 = nullif(btrim(coalesce(p_cell, '')), ''),
    ring_browser = coalesce(p_ring_browser, true),
    ring_cell = coalesce(p_ring_cell, false) and nullif(btrim(coalesce(p_cell, '')), '') is not null,
    caller_id = case when p_caller_id = 'direct' and direct_e164 is not null then 'direct' else 'company' end
  where organization_id = p_org and user_id = auth.uid();
  if not found then raise exception 'no line for you yet' using errcode = 'P0002'; end if;
end $$;
revoke execute on function public.save_my_line(uuid, text, boolean, boolean, text) from public, anon;
grant execute on function public.save_my_line(uuid, text, boolean, boolean, text) to authenticated;

-- Add a 911 location. A business location needs an owner or admin; a personal one is the caller's.
create or replace function public.add_emergency_location(
  p_org uuid, p_label text, p_street text, p_detail text, p_city text, p_state text, p_postal text, p_personal boolean
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.member_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not coalesce(p_personal, false) and p_org not in (select private.admin_org_ids()) then
    raise exception 'only owners and admins add business locations' using errcode = '42501';
  end if;
  insert into emergency_locations (organization_id, owned_by, label, street, detail, city, state, postal, created_by)
  values (p_org, case when coalesce(p_personal, false) then auth.uid() end, btrim(p_label), btrim(p_street),
          btrim(coalesce(p_detail, '')), btrim(p_city), upper(btrim(p_state)), btrim(p_postal), auth.uid())
  returning id into v_id;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, auth.uid(), 'phone.location_added', jsonb_build_object('location', v_id, 'personal', coalesce(p_personal, false)));
  return v_id;
end $$;
revoke execute on function public.add_emergency_location(uuid, text, text, text, text, text, text, boolean) from public, anon;
grant execute on function public.add_emergency_location(uuid, text, text, text, text, text, text, boolean) to authenticated;

-- "I am here right now." Confirms the current location of the caller's own line.
create or replace function public.confirm_my_location(p_org uuid, p_location uuid, p_ip_hash text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.member_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update team_lines set location_id = p_location, location_confirmed_at = now(), location_ip_hash = p_ip_hash
  where organization_id = p_org and user_id = auth.uid();
  if not found then raise exception 'no line for you yet' using errcode = 'P0002'; end if;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, auth.uid(), 'phone.location_confirmed', jsonb_build_object('location', p_location));
end $$;
revoke execute on function public.confirm_my_location(uuid, uuid, text) from public, anon;
grant execute on function public.confirm_my_location(uuid, uuid, text) to authenticated;

create or replace function public.accept_e911_notice(p_org uuid, p_version text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.member_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into e911_notices (organization_id, user_id, version) values (p_org, auth.uid(), p_version)
  on conflict do nothing;
end $$;
revoke execute on function public.accept_e911_notice(uuid, text) from public, anon;
grant execute on function public.accept_e911_notice(uuid, text) to authenticated;

create or replace function public.save_phone_settings(p_org uuid, p_emails text[], p_ring_seconds integer)
returns void language plpgsql security definer set search_path = public as $$
declare v_emails text[];
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct lower(btrim(e))), '{}') into v_emails
    from unnest(coalesce(p_emails, '{}')) e where btrim(e) ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$';
  insert into phone_settings (organization_id, e911_notify_emails, ring_seconds, updated_at)
  values (p_org, v_emails, coalesce(p_ring_seconds, 25), now())
  on conflict (organization_id) do update set e911_notify_emails = excluded.e911_notify_emails,
    ring_seconds = excluded.ring_seconds, updated_at = now();
end $$;
revoke execute on function public.save_phone_settings(uuid, text[], integer) from public, anon;
grant execute on function public.save_phone_settings(uuid, text[], integer) to authenticated;

-- The person seeing a 911 alert marks it seen, so it stops showing for them.
create or replace function public.mark_emergency_seen(p_org uuid, p_call uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.member_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update emergency_calls set seen_by = array_append(seen_by, auth.uid())
  where id = p_call and organization_id = p_org and not (auth.uid() = any(seen_by));
end $$;
revoke execute on function public.mark_emergency_seen(uuid, uuid) from public, anon;
grant execute on function public.mark_emergency_seen(uuid, uuid) to authenticated;

revoke truncate, references, trigger on emergency_locations, team_lines, phone_settings, e911_notices,
  emergency_calls, rings from anon, authenticated, service_role;

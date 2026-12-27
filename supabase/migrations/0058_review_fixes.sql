-- Fixes from the independent review of 0048 to 0056.

-- 1. Table grants. Since 0004, new tables get no privileges by default, so the server (service
--    role) could not write bookings, calendar and CRM connections, texts, chats or transfers, and
--    signed-in owners could not read or edit what can be booked.
grant select, insert, update, delete on calendar_connections, crm_connections to service_role;
grant select, insert, update on bookings, port_requests to service_role;
grant select, insert on caller_texts, web_chats to service_role;
grant select, insert, update, delete on booking_services to service_role, authenticated;
grant select on bookings, caller_texts, web_chats, port_requests to authenticated;

-- 2. Adding a location follows the platform's sign-up rules and does not hand out a fresh free
--    trial: the new location starts with the source location's plan, or no trial at all.
create or replace function public.add_location(p_source uuid, p_name text, p_timezone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text;
  v_org uuid;
  v_group uuid;
  v_type text;
  v_status text;
  v_plan text;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if not exists (select 1 from memberships where user_id = v_uid and organization_id = p_source and role = 'owner') then
    raise exception 'only an owner can add a location' using errcode = '42501';
  end if;
  if exists (select 1 from platform_settings where signups_open is false) then
    raise exception 'new locations are paused' using errcode = '42501';
  end if;
  select coalesce(location_group, id), business_type, status into v_group, v_type, v_status from organizations where id = p_source;
  if coalesce(v_status, 'active') <> 'active' then
    raise exception 'this business is not active' using errcode = '42501';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'name must be 2 to 80 characters' using errcode = '22023';
  end if;
  if p_timezone is null or not exists (select 1 from pg_timezone_names where name = p_timezone) then
    raise exception 'unknown timezone' using errcode = '22023';
  end if;
  if (select count(*) from memberships where user_id = v_uid and role = 'owner') >= 25 then
    raise exception 'too many locations' using errcode = '22023';
  end if;
  update organizations set location_group = v_group where id = p_source and location_group is null;
  v_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  if v_slug = '' then v_slug := 'org'; end if;
  v_slug := left(v_slug, 40) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  insert into organizations (name, slug, business_type, created_by, location_group)
    values (v_name, v_slug, coalesce(v_type, 'other'), v_uid, v_group)
    returning id into v_org;
  insert into memberships (organization_id, user_id, role) values (v_org, v_uid, 'owner');
  select plan into v_plan from billing_accounts where organization_id = p_source;
  insert into billing_accounts (organization_id, plan, trial_ends_at, trial_call_limit)
    values (v_org, coalesce(v_plan, 'trial'), now(), 0);
  insert into receptionist_configs (organization_id, display_name, timezone, languages, voice, persona, about)
    select v_org, v_name, p_timezone, languages, voice, persona, about from receptionist_configs where organization_id = p_source;
  if not found then
    insert into receptionist_configs (organization_id, display_name, timezone) values (v_org, v_name, p_timezone);
  end if;
  insert into audit_events (organization_id, actor_user_id, action) values (v_org, v_uid, 'location.created');
  return v_org;
end $$;
revoke execute on function public.add_location(uuid, text, text) from public, anon;
grant execute on function public.add_location(uuid, text, text) to authenticated;

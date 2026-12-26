-- More than one location under one login. Each location is its own organization (own number,
-- hours, staff, knowledge, plan). The website sends the location being viewed in the
-- x-hajib-org request header; access is narrowed to that one location, never widened: a header
-- naming a location the person does not belong to shows nothing.

create or replace function private.active_org() returns uuid
language plpgsql stable as $$
declare
  v text;
begin
  v := nullif(current_setting('request.headers', true), '')::json ->> 'x-hajib-org';
  if v ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return v::uuid;
  end if;
  return null;
exception when others then
  return null;
end $$;

create or replace function private.member_org_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select organization_id from memberships
  where user_id = auth.uid() and (private.active_org() is null or organization_id = private.active_org())
$$;

create or replace function private.admin_org_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select organization_id from memberships
  where user_id = auth.uid() and role in ('owner', 'admin')
    and (private.active_org() is null or organization_id = private.active_org())
$$;

-- Locations that belong together (the first location's id). Null for a business with one location.
alter table organizations add column if not exists location_group uuid;

-- Adds a location for an owner: a new organization with the same voice, languages, persona and
-- description as the location they are in, and its own trial. Only owners can add locations.
create or replace function public.add_location(p_source uuid, p_name text, p_timezone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text;
  v_org uuid;
  v_group uuid;
  v_type text;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if not exists (select 1 from memberships where user_id = v_uid and organization_id = p_source and role = 'owner') then
    raise exception 'only an owner can add a location' using errcode = '42501';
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
  select coalesce(location_group, id), business_type into v_group, v_type from organizations where id = p_source;
  update organizations set location_group = v_group where id = p_source and location_group is null;
  v_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  if v_slug = '' then v_slug := 'org'; end if;
  v_slug := left(v_slug, 40) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  insert into organizations (name, slug, business_type, created_by, location_group)
    values (v_name, v_slug, coalesce(v_type, 'other'), v_uid, v_group)
    returning id into v_org;
  insert into memberships (organization_id, user_id, role) values (v_org, v_uid, 'owner');
  insert into billing_accounts (organization_id) values (v_org);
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

-- Every location the signed-in person belongs to, whatever location is being viewed (for the switcher).
create or replace function public.my_locations()
returns table (id uuid, name text, role text)
language sql stable security definer set search_path = public as $$
  select o.id, o.name, m.role from memberships m join organizations o on o.id = m.organization_id
  where m.user_id = auth.uid() order by m.created_at
$$;
revoke execute on function public.my_locations() from public, anon;
grant execute on function public.my_locations() to authenticated;

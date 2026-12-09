-- Admin tools: a sales CRM per organization, platform settings, per-organization feature switches
-- and staff admins kept in the database. Everything is written through functions that check the
-- input and write an audit event in the same transaction. The server role calls them only after
-- checking that the caller is a platform admin. Browsers can read two things here: the public
-- platform settings (signups open, announcement) and their own organization's feature switches.

-- 1. Sales CRM -----------------------------------------------------------------------------------

create table if not exists crm_accounts (
  organization_id uuid primary key references organizations(id) on delete cascade,
  stage text not null default 'lead' check (stage in ('lead', 'onboarding', 'active', 'at_risk', 'lost')),
  owner_email text check (owner_email is null or (char_length(owner_email) between 3 and 254 and owner_email = lower(owner_email))),
  next_follow_up date,
  tags text[] not null default '{}' check (cardinality(tags) <= 10),
  contact_name text not null default '' check (char_length(contact_name) <= 120),
  contact_phone text not null default '' check (char_length(contact_phone) <= 40),
  source text not null default '' check (char_length(source) <= 120),
  updated_at timestamptz not null default now()
);
create index if not exists crm_accounts_follow_up on crm_accounts (next_follow_up);

create table if not exists crm_notes (
  id bigint generated always as identity primary key,
  organization_id uuid not null references organizations(id) on delete cascade,
  author_email text not null check (char_length(author_email) between 3 and 254),
  kind text not null check (kind in ('note', 'call', 'email', 'meeting', 'task')),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  due_on date,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  check (kind = 'task' or (due_on is null and done_at is null))
);
create index if not exists crm_notes_org on crm_notes (organization_id, created_at desc);
create index if not exists crm_notes_open_tasks on crm_notes (due_on) where kind = 'task' and done_at is null;

-- 2. Platform settings (one row) -----------------------------------------------------------------

create table if not exists platform_settings (
  id boolean primary key default true check (id),
  default_trial_days integer not null default 14 check (default_trial_days between 1 and 90),
  default_trial_calls integer not null default 50 check (default_trial_calls between 1 and 10000),
  signups_open boolean not null default true,
  announcement text not null default '' check (char_length(announcement) <= 300),
  announcement_tone text not null default 'info' check (announcement_tone in ('info', 'warning')),
  updated_at timestamptz not null default now()
);
insert into platform_settings (id) values (true) on conflict (id) do nothing;

-- 3. Feature switches per organization. Absent row or empty list: everything on. -------------------

create table if not exists organization_features (
  organization_id uuid primary key references organizations(id) on delete cascade,
  disabled text[] not null default '{}'
    check (disabled <@ array['website_import', 'webhook', 'csv_export', 'number_purchase']::text[]),
  updated_at timestamptz not null default now()
);

-- 4. Staff admins added from the panel. The owners in PLATFORM_ADMIN_EMAILS are not stored here
--    and cannot be removed from the panel.

create table if not exists platform_admins (
  email text primary key check (char_length(email) between 3 and 254 and email = lower(email)),
  added_by text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

-- Access: row level security on everywhere. Members read their own organization's switches.
alter table crm_accounts enable row level security;
alter table crm_notes enable row level security;
alter table platform_settings enable row level security;
alter table organization_features enable row level security;
alter table platform_admins enable row level security;

revoke all on crm_accounts, crm_notes, platform_settings, organization_features, platform_admins
  from anon, authenticated, service_role;
grant select on crm_accounts, crm_notes, platform_settings, organization_features, platform_admins to service_role;
grant select on organization_features to authenticated;
create policy organization_features_read on organization_features for select to authenticated
  using (organization_id in (select private.member_org_ids()));

-- Shared input checks -----------------------------------------------------------------------------

create or replace function private.admin_reason(p_note text) returns text
language plpgsql immutable as $$
begin
  if char_length(btrim(coalesce(p_note, ''))) not between 3 and 500 then
    raise exception 'a reason of 3 to 500 characters is required' using errcode = '22023';
  end if;
  return btrim(p_note);
end $$;

create or replace function private.admin_email(p_email text) returns text
language plpgsql immutable as $$
declare v text := lower(btrim(coalesce(p_email, '')));
begin
  if char_length(v) not between 3 and 254 or v !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'not an email address' using errcode = '22023';
  end if;
  return v;
end $$;

-- CRM functions -----------------------------------------------------------------------------------

-- Saves the whole CRM card. Tags are trimmed, lower-cased, de-duplicated, 1 to 30 characters each.
create or replace function public.admin_crm_save(
  p_org uuid, p_stage text, p_owner_email text, p_follow_up date, p_tags text[],
  p_contact_name text, p_contact_phone text, p_source text, p_actor uuid
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_before crm_accounts%rowtype;
  v_had boolean;
  v_owner text := nullif(lower(btrim(coalesce(p_owner_email, ''))), '');
  v_tags text[];
begin
  if not exists (select 1 from organizations where id = p_org) then
    raise exception 'organization not found' using errcode = 'P0002';
  end if;
  if p_stage is null or p_stage not in ('lead', 'onboarding', 'active', 'at_risk', 'lost') then
    raise exception 'unknown stage' using errcode = '22023';
  end if;
  if v_owner is not null then v_owner := private.admin_email(v_owner); end if;
  select coalesce(array_agg(distinct t order by t), '{}') into v_tags
    from (select lower(btrim(x)) as t from unnest(coalesce(p_tags, '{}')) x) s where t <> '';
  if cardinality(v_tags) > 10 or exists (select 1 from unnest(v_tags) t where char_length(t) > 30) then
    raise exception 'up to 10 tags of up to 30 characters' using errcode = '22023';
  end if;
  if char_length(coalesce(p_contact_name, '')) > 120 or char_length(coalesce(p_contact_phone, '')) > 40
     or char_length(coalesce(p_source, '')) > 120 then
    raise exception 'a field is too long' using errcode = '22023';
  end if;
  select * into v_before from crm_accounts where organization_id = p_org for update;
  v_had := found;
  insert into crm_accounts as c (organization_id, stage, owner_email, next_follow_up, tags, contact_name, contact_phone, source, updated_at)
  values (p_org, p_stage, v_owner, p_follow_up, v_tags, btrim(coalesce(p_contact_name, '')),
          btrim(coalesce(p_contact_phone, '')), btrim(coalesce(p_source, '')), now())
  on conflict (organization_id) do update set
    stage = excluded.stage, owner_email = excluded.owner_email, next_follow_up = excluded.next_follow_up,
    tags = excluded.tags, contact_name = excluded.contact_name, contact_phone = excluded.contact_phone,
    source = excluded.source, updated_at = now();
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, p_actor, 'admin.crm_updated', jsonb_build_object(
    'by', 'platform_admin',
    'before', case when v_had then jsonb_build_object('stage', v_before.stage, 'owner', v_before.owner_email,
                'follow_up', v_before.next_follow_up, 'tags', v_before.tags) else jsonb_build_object('stage', null) end,
    'after', jsonb_build_object('stage', p_stage, 'owner', v_owner, 'follow_up', p_follow_up, 'tags', v_tags)));
end $$;

create or replace function public.admin_crm_add_note(
  p_org uuid, p_kind text, p_body text, p_due date, p_author_email text, p_actor uuid
) returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if not exists (select 1 from organizations where id = p_org) then
    raise exception 'organization not found' using errcode = 'P0002';
  end if;
  if p_kind is null or p_kind not in ('note', 'call', 'email', 'meeting', 'task') then
    raise exception 'unknown kind' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then
    raise exception 'write 1 to 4000 characters' using errcode = '22023';
  end if;
  if p_kind <> 'task' and p_due is not null then
    raise exception 'only a task has a due date' using errcode = '22023';
  end if;
  insert into crm_notes (organization_id, author_email, kind, body, due_on)
  values (p_org, private.admin_email(p_author_email), p_kind, btrim(p_body), p_due)
  returning id into v_id;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, p_actor, 'admin.crm_note_added', jsonb_build_object('by', 'platform_admin', 'kind', p_kind, 'note_id', v_id));
  return v_id;
end $$;

-- Ticks a task off, or opens it again.
create or replace function public.admin_crm_task_done(p_note bigint, p_done boolean, p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
declare n crm_notes%rowtype;
begin
  select * into n from crm_notes where id = p_note for update;
  if not found then raise exception 'task not found' using errcode = 'P0002'; end if;
  if n.kind <> 'task' then raise exception 'not a task' using errcode = '22023'; end if;
  if (n.done_at is not null) = coalesce(p_done, false) then
    raise exception 'the task is already in that state' using errcode = '55000';
  end if;
  update crm_notes set done_at = case when p_done then now() else null end where id = p_note;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (n.organization_id, p_actor, case when p_done then 'admin.crm_task_done' else 'admin.crm_task_reopened' end,
          jsonb_build_object('by', 'platform_admin', 'note_id', p_note));
end $$;

-- Platform settings -------------------------------------------------------------------------------

create or replace function public.admin_save_settings(
  p_trial_days integer, p_trial_calls integer, p_signups_open boolean, p_announcement text,
  p_tone text, p_actor uuid, p_note text
) returns void language plpgsql security definer set search_path = public as $$
declare
  s platform_settings%rowtype;
  v_note text := private.admin_reason(p_note);
  v_text text := btrim(coalesce(p_announcement, ''));
begin
  if p_trial_days is null or p_trial_days not between 1 and 90 then
    raise exception 'trial days must be 1 to 90' using errcode = '22023';
  end if;
  if p_trial_calls is null or p_trial_calls not between 1 and 10000 then
    raise exception 'trial calls must be 1 to 10000' using errcode = '22023';
  end if;
  if p_signups_open is null or char_length(v_text) > 300 or p_tone is null or p_tone not in ('info', 'warning') then
    raise exception 'bad input' using errcode = '22023';
  end if;
  select * into s from platform_settings where id for update;
  update platform_settings set default_trial_days = p_trial_days, default_trial_calls = p_trial_calls,
    signups_open = p_signups_open, announcement = v_text, announcement_tone = p_tone, updated_at = now()
  where id;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (null, p_actor, 'admin.settings_changed', jsonb_build_object('by', 'platform_admin', 'note', v_note,
    'before', jsonb_build_object('trial_days', s.default_trial_days, 'trial_calls', s.default_trial_calls,
      'signups_open', s.signups_open, 'announcement', s.announcement, 'tone', s.announcement_tone),
    'after', jsonb_build_object('trial_days', p_trial_days, 'trial_calls', p_trial_calls,
      'signups_open', p_signups_open, 'announcement', v_text, 'tone', p_tone)));
end $$;

-- What every visitor may know: are signups open, and is there an announcement.
create or replace function public.platform_public_settings()
returns table (signups_open boolean, announcement text, announcement_tone text)
language sql stable security definer set search_path = public as $$
  select signups_open, announcement, announcement_tone from platform_settings where id
$$;

-- Signup reads the settings: the trial length and call allowance, and whether signups are open.
-- Same body as in 0003_saas.sql otherwise. Staff can still create organizations with the server role.
create or replace function public.create_organization(p_name text, p_business_type text, p_timezone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text;
  v_org uuid;
  s platform_settings%rowtype;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_uid::text));
  select * into s from platform_settings where id;
  if found and not s.signups_open then
    raise exception 'signups are closed' using errcode = '55000';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'name must be 2 to 80 characters' using errcode = '22023';
  end if;
  if p_timezone is null or not exists (select 1 from pg_timezone_names where name = p_timezone) then
    raise exception 'unknown timezone' using errcode = '22023';
  end if;
  if exists (select 1 from memberships where user_id = v_uid) then
    raise exception 'this account already belongs to an organization' using errcode = '23505';
  end if;
  v_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'));
  if v_slug = '' then v_slug := 'org'; end if;
  v_slug := left(v_slug, 40) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  insert into organizations (name, slug, business_type, created_by)
    values (v_name, v_slug, coalesce(p_business_type, 'other'), v_uid)
    returning id into v_org;
  insert into memberships (organization_id, user_id, role) values (v_org, v_uid, 'owner');
  insert into billing_accounts (organization_id, trial_ends_at, trial_call_limit)
    values (v_org, now() + make_interval(days => coalesce(s.default_trial_days, 14)), coalesce(s.default_trial_calls, 50));
  insert into receptionist_configs (organization_id, display_name, timezone) values (v_org, v_name, p_timezone);
  insert into audit_events (organization_id, actor_user_id, action)
    values (v_org, v_uid, 'organization.created');
  return v_org;
end $$;
revoke execute on function public.create_organization(text, text, text) from public, anon;
grant execute on function public.create_organization(text, text, text) to authenticated;

-- Feature switches ---------------------------------------------------------------------------------

-- A signed-in user only learns about their own organizations; for any other the answer is "on".
create or replace function public.feature_enabled(p_org uuid, p_feature text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is not null and p_org not in (select private.member_org_ids()) then true
    else not coalesce((select p_feature = any(disabled) from organization_features where organization_id = p_org), false)
  end
$$;

-- Turning the webhook off also clears the saved address, so the voice agent stops sending.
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
  if not v_new <@ array['website_import', 'webhook', 'csv_export', 'number_purchase']::text[] then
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

create or replace function private.check_webhook_allowed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.webhook_url <> '' and new.webhook_url is distinct from old.webhook_url
     and not public.feature_enabled(new.organization_id, 'webhook') then
    raise exception 'the webhook is turned off for this organization' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists receptionist_webhook_allowed on receptionist_configs;
create trigger receptionist_webhook_allowed before update of webhook_url on receptionist_configs
  for each row execute function private.check_webhook_allowed();

-- Staff admins and platform-wide audit ------------------------------------------------------------

create or replace function public.admin_add_admin(p_email text, p_by text, p_actor uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_email text := private.admin_email(p_email);
  v_note text := private.admin_reason(p_note);
begin
  if exists (select 1 from platform_admins where email = v_email) then
    raise exception 'already an admin' using errcode = '55000';
  end if;
  insert into platform_admins (email, added_by, note) values (v_email, private.admin_email(p_by), v_note);
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (null, p_actor, 'admin.admin_added', jsonb_build_object('by', 'platform_admin', 'email', v_email, 'note', v_note));
end $$;

create or replace function public.admin_remove_admin(p_email text, p_actor uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_email text := private.admin_email(p_email);
  v_note text := private.admin_reason(p_note);
begin
  delete from platform_admins where email = v_email;
  if not found then raise exception 'not an admin' using errcode = 'P0002'; end if;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (null, p_actor, 'admin.admin_removed', jsonb_build_object('by', 'platform_admin', 'email', v_email, 'note', v_note));
end $$;

-- For staff actions that happen outside this database (Supabase Auth: disable a login, make a
-- password reset link). The action names are fixed so this cannot write arbitrary events.
create or replace function public.admin_log(p_org uuid, p_action text, p_detail jsonb, p_actor uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_note text := private.admin_reason(p_note);
begin
  if p_action is null or p_action not in ('admin.user_disabled', 'admin.user_enabled', 'admin.recovery_link_created') then
    raise exception 'unknown action' using errcode = '22023';
  end if;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, p_actor, p_action, coalesce(p_detail, '{}'::jsonb) || jsonb_build_object('by', 'platform_admin', 'note', v_note));
end $$;

create index if not exists audit_events_created on audit_events (created_at desc);

-- Who may call what.
revoke execute on function private.admin_reason(text) from public, anon, authenticated;
revoke execute on function private.admin_email(text) from public, anon, authenticated;
revoke execute on function private.check_webhook_allowed() from public, anon, authenticated;

revoke execute on function public.admin_crm_save(uuid, text, text, date, text[], text, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.admin_crm_add_note(uuid, text, text, date, text, uuid) from public, anon, authenticated;
revoke execute on function public.admin_crm_task_done(bigint, boolean, uuid) from public, anon, authenticated;
revoke execute on function public.admin_save_settings(integer, integer, boolean, text, text, uuid, text) from public, anon, authenticated;
revoke execute on function public.admin_set_features(uuid, text[], uuid, text) from public, anon, authenticated;
revoke execute on function public.admin_add_admin(text, text, uuid, text) from public, anon, authenticated;
revoke execute on function public.admin_remove_admin(text, uuid, text) from public, anon, authenticated;
revoke execute on function public.admin_log(uuid, text, jsonb, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_crm_save(uuid, text, text, date, text[], text, text, text, uuid) to service_role;
grant execute on function public.admin_crm_add_note(uuid, text, text, date, text, uuid) to service_role;
grant execute on function public.admin_crm_task_done(bigint, boolean, uuid) to service_role;
grant execute on function public.admin_save_settings(integer, integer, boolean, text, text, uuid, text) to service_role;
grant execute on function public.admin_set_features(uuid, text[], uuid, text) to service_role;
grant execute on function public.admin_add_admin(text, text, uuid, text) to service_role;
grant execute on function public.admin_remove_admin(text, uuid, text) to service_role;
grant execute on function public.admin_log(uuid, text, jsonb, uuid, text) to service_role;

revoke execute on function public.platform_public_settings() from public;
grant execute on function public.platform_public_settings() to anon, authenticated, service_role;
revoke execute on function public.feature_enabled(uuid, text) from public;
grant execute on function public.feature_enabled(uuid, text) to authenticated, service_role;

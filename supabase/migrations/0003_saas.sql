-- Self-serve SaaS layer: signup, billing state, phone number orders, audit trail, rate limits.
-- Additive. Browsers still cannot write organizations, memberships, phone numbers or billing
-- directly: signup goes through create_organization(), everything else through the server.

alter table organizations
  add column business_type text not null default 'other'
    check (business_type in ('masjid','clinic','restaurant','retail','wholesale','services','other')),
  add column created_by uuid;

-- Billing state per organization. Written only by the server (Stripe webhook, service role).
-- plan 'pilot' means staff-created and exempt from payment. 'standard' must have a paid subscription.
create table billing_accounts (
  organization_id uuid primary key references organizations(id) on delete cascade,
  plan text not null default 'standard' check (plan in ('pilot','standard')),
  status text not null default 'none' check (status in
    ('none','incomplete','incomplete_expired','trialing','active','past_due','unpaid','canceled','paused')),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Organizations that existed before self-serve were created by staff: pilot plan.
insert into billing_accounts (organization_id, plan)
select id, 'pilot' from organizations;

alter table phone_numbers
  add column twilio_sid text unique,
  add column source text not null default 'manual' check (source in ('manual','self_serve'));

-- One row per attempt to buy a number. Status walk: pending -> purchased -> active, or failed.
--   pending:   reserved, carrier purchase not confirmed yet
--   purchased: the carrier number is bought, wiring is not finished (safe to retry)
--   active:    wired and present in phone_numbers
--   failed:    nothing was bought
create table number_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  e164 text not null check (e164 ~ '^\+[1-9][0-9]{6,14}$'),
  status text not null default 'pending' check (status in ('pending','purchased','active','failed')),
  twilio_sid text,
  error text,
  requested_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- At most one live order per organization, even if two requests race.
create unique index number_orders_one_live on number_orders (organization_id)
  where status in ('pending','purchased','active');
create index on number_orders (organization_id, created_at desc);

create table audit_events (
  id bigint generated always as identity primary key,
  organization_id uuid references organizations(id) on delete cascade,
  actor_user_id uuid,
  action text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on audit_events (organization_id, created_at desc);

-- Stripe event ids already handled, so a replayed webhook does nothing twice.
create table stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

create table rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (bucket, window_start)
);

alter table billing_accounts enable row level security;
alter table number_orders enable row level security;
alter table audit_events enable row level security;
alter table stripe_events enable row level security;
alter table rate_limits enable row level security;

revoke all on billing_accounts, number_orders, audit_events, stripe_events, rate_limits
  from anon, authenticated;

-- Members see their own billing state and number orders. Admins see the audit trail.
-- stripe_events and rate_limits have no policies: server only.
grant select on billing_accounts, number_orders, audit_events to authenticated;
create policy billing_read on billing_accounts for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy number_orders_read on number_orders for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy audit_read on audit_events for select to authenticated
  using (organization_id in (select private.admin_org_ids()));

-- Self-serve signup: the signed-in user creates one organization and becomes its owner.
create function public.create_organization(p_name text, p_business_type text, p_timezone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text;
  v_org uuid;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_uid::text));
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
  insert into billing_accounts (organization_id) values (v_org);
  insert into receptionist_configs (organization_id, display_name, timezone) values (v_org, v_name, p_timezone);
  insert into audit_events (organization_id, actor_user_id, action)
    values (v_org, v_uid, 'organization.created');
  return v_org;
end $$;
revoke execute on function public.create_organization(text, text, text) from public, anon;
grant execute on function public.create_organization(text, text, text) to authenticated;

-- Fixed-window rate limit per signed-in user. Limits live here so a caller cannot raise them.
create function public.rate_limit_hit(p_action text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_max integer;
  v_window integer;
  v_start timestamptz;
  v_bucket text;
  v_hits integer;
begin
  if v_uid is null then return false; end if;
  case p_action
    when 'number_search' then v_max := 30; v_window := 600;
    when 'number_purchase' then v_max := 5; v_window := 3600;
    when 'checkout' then v_max := 10; v_window := 3600;
    else return false;
  end case;
  v_start := to_timestamp(floor(extract(epoch from now()) / v_window) * v_window);
  v_bucket := p_action || ':' || v_uid::text;
  delete from rate_limits where bucket = v_bucket and window_start < v_start;
  insert into rate_limits (bucket, window_start) values (v_bucket, v_start)
    on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1
    returning hits into v_hits;
  return v_hits <= v_max;
end $$;
revoke execute on function public.rate_limit_hit(text) from public, anon;
grant execute on function public.rate_limit_hit(text) to authenticated;

-- Going live or offline is always recorded, whoever does it.
create function private.audit_publish_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.published is distinct from old.published then
    insert into audit_events (organization_id, actor_user_id, action, detail)
    values (new.organization_id, auth.uid(),
            case when new.published then 'receptionist.published' else 'receptionist.unpublished' end,
            jsonb_build_object('version', new.version));
  end if;
  return new;
end $$;
create trigger receptionist_publish_audit after update on receptionist_configs
  for each row execute function private.audit_publish_change();

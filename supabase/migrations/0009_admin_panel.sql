-- Platform admin panel: read-only reports across organizations, and four staff actions that each
-- change one thing and write an audit event in the same transaction.
-- Everything here is for the server role only (the admin pages run on the server after checking
-- PLATFORM_ADMIN_EMAILS). Browsers cannot call any of it.

-- 1. One row per organization with its billing state and call counts.
--    p_since bounds the "recent" call numbers. Calls with no recorded length count in calls_period
--    but not in the seconds.
create or replace function public.admin_org_rows(p_since timestamptz)
returns table (
  organization_id uuid,
  name text,
  slug text,
  org_status text,
  business_type text,
  created_at timestamptz,
  plan text,
  billing_status text,
  trial_ends_at timestamptz,
  trial_call_limit integer,
  stripe_subscription_id text,
  cancel_at_period_end boolean,
  current_period_end timestamptz,
  calls_total bigint,
  calls_period bigint,
  seconds_period bigint,
  last_call_at timestamptz,
  e164 text,
  published boolean
) language sql stable security definer set search_path = public as $$
  select o.id, o.name, o.slug, o.status, o.business_type, o.created_at,
         b.plan, b.status, b.trial_ends_at, b.trial_call_limit, b.stripe_subscription_id,
         coalesce(b.cancel_at_period_end, false), b.current_period_end,
         coalesce(c.total, 0), coalesce(c.recent, 0), coalesce(c.recent_seconds, 0), c.last_at,
         (select p.e164 from phone_numbers p where p.organization_id = o.id order by p.created_at limit 1),
         coalesce(r.published, false)
  from organizations o
  left join billing_accounts b on b.organization_id = o.id
  left join receptionist_configs r on r.organization_id = o.id
  left join lateral (
    select count(*) as total,
           count(*) filter (where k.started_at >= p_since) as recent,
           sum(k.duration_seconds) filter (where k.started_at >= p_since) as recent_seconds,
           max(k.started_at) as last_at
    from calls k where k.organization_id = o.id
  ) c on true
  order by o.created_at desc
$$;

-- 2. Per day (UTC): new organizations and calls, split the same way the customer overview splits
--    them: a call shorter than p_hang_up_seconds is a hang-up, a call with no length is unfinished.
--    p_org limits the calls to one organization (signups are then that organization's own day).
create or replace function public.admin_daily(p_days integer, p_hang_up_seconds integer, p_org uuid default null)
returns table (
  day date,
  signups integer,
  calls integer,
  answered integer,
  hang_ups integer,
  unfinished integer,
  seconds bigint
) language sql stable security definer set search_path = public as $$
  with days as (
    select generate_series(
      (now() at time zone 'utc')::date - (least(greatest(p_days, 1), 366) - 1),
      (now() at time zone 'utc')::date,
      interval '1 day')::date as day
  ),
  c as (
    select (k.started_at at time zone 'utc')::date as day,
           count(*)::int as calls,
           count(*) filter (where k.duration_seconds >= p_hang_up_seconds)::int as answered,
           count(*) filter (where k.duration_seconds < p_hang_up_seconds)::int as hang_ups,
           count(*) filter (where k.duration_seconds is null)::int as unfinished,
           coalesce(sum(k.duration_seconds), 0)::bigint as seconds
    from calls k
    where k.started_at >= (select min(day) from days)::timestamp at time zone 'utc'
      and (p_org is null or k.organization_id = p_org)
    group by 1
  ),
  s as (
    select (o.created_at at time zone 'utc')::date as day, count(*)::int as signups
    from organizations o
    where o.created_at >= (select min(day) from days)::timestamp at time zone 'utc'
      and (p_org is null or o.id = p_org)
    group by 1
  )
  select d.day, coalesce(s.signups, 0), coalesce(c.calls, 0), coalesce(c.answered, 0),
         coalesce(c.hang_ups, 0), coalesce(c.unfinished, 0), coalesce(c.seconds, 0)
  from days d left join c on c.day = d.day left join s on s.day = d.day
  order by d.day
$$;

-- 3. Staff actions. Each one locks the row, checks the current state, changes it and records who
--    did it, why, and the value before and after. Errors:
--      P0002 no such organization, 22023 bad input, 55000 not allowed in the current state.

-- Billing statuses that mean a Stripe subscription is in force (same list as the code and agent).
create or replace function private.subscription_in_force(p_status text) returns boolean
language sql immutable as $$ select p_status in ('active', 'trialing', 'past_due') $$;

create or replace function public.admin_extend_trial(
  p_org uuid, p_days integer, p_extra_calls integer, p_actor uuid, p_note text
) returns timestamptz language plpgsql security definer set search_path = public as $$
declare
  b billing_accounts%rowtype;
  v_end timestamptz;
  v_limit integer;
begin
  if p_days is null or p_days not between 0 and 90 or p_extra_calls is null or p_extra_calls not between 0 and 1000
     or (p_days = 0 and p_extra_calls = 0) then
    raise exception 'give 1 to 90 days, 1 to 1000 more calls, or both' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_note, ''))) not between 3 and 500 then
    raise exception 'a reason of 3 to 500 characters is required' using errcode = '22023';
  end if;
  select * into b from billing_accounts where organization_id = p_org for update;
  if not found then raise exception 'organization not found' using errcode = 'P0002'; end if;
  if b.plan <> 'trial' or private.subscription_in_force(b.status) then
    raise exception 'only an organization on a free trial can have its trial extended' using errcode = '55000';
  end if;
  v_end := greatest(coalesce(b.trial_ends_at, now()), now()) + make_interval(days => p_days);
  v_limit := least(b.trial_call_limit + p_extra_calls, 10000);
  update billing_accounts
     set trial_ends_at = v_end, trial_call_limit = v_limit, updated_at = now()
   where organization_id = p_org;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, p_actor, 'admin.trial_extended', jsonb_build_object(
    'by', 'platform_admin', 'note', btrim(p_note), 'days', p_days, 'extra_calls', p_extra_calls,
    'before', jsonb_build_object('trial_ends_at', b.trial_ends_at, 'trial_call_limit', b.trial_call_limit),
    'after', jsonb_build_object('trial_ends_at', v_end, 'trial_call_limit', v_limit)));
  return v_end;
end $$;

-- Pilot (staff-run, no payment) or free trial. Never touches an organization whose Stripe
-- subscription is in force: that is a billing change, made in Stripe by the owner.
create or replace function public.admin_set_plan(
  p_org uuid, p_plan text, p_trial_days integer, p_actor uuid, p_note text
) returns text language plpgsql security definer set search_path = public as $$
declare
  b billing_accounts%rowtype;
  v_end timestamptz;
begin
  if p_plan is null or p_plan not in ('pilot', 'trial') then
    raise exception 'plan must be pilot or trial' using errcode = '22023';
  end if;
  if p_plan = 'trial' and (p_trial_days is null or p_trial_days not between 1 and 90) then
    raise exception 'a trial needs 1 to 90 days' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_note, ''))) not between 3 and 500 then
    raise exception 'a reason of 3 to 500 characters is required' using errcode = '22023';
  end if;
  select * into b from billing_accounts where organization_id = p_org for update;
  if not found then raise exception 'organization not found' using errcode = 'P0002'; end if;
  if private.subscription_in_force(b.status) then
    raise exception 'this organization has a subscription in force' using errcode = '55000';
  end if;
  if b.plan = p_plan then
    raise exception 'the organization is already on that plan' using errcode = '55000';
  end if;
  v_end := case when p_plan = 'trial' then now() + make_interval(days => p_trial_days) else b.trial_ends_at end;
  update billing_accounts set plan = p_plan, trial_ends_at = v_end, updated_at = now()
   where organization_id = p_org;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, p_actor, 'admin.plan_changed', jsonb_build_object(
    'by', 'platform_admin', 'note', btrim(p_note),
    'before', jsonb_build_object('plan', b.plan, 'trial_ends_at', b.trial_ends_at),
    'after', jsonb_build_object('plan', p_plan, 'trial_ends_at', v_end)));
  return p_plan;
end $$;

-- Suspend or reactivate. A suspended organization's calls get the neutral fallback (the voice
-- agent already refuses organizations whose status is not active). Stripe is not touched.
create or replace function public.admin_set_org_status(
  p_org uuid, p_status text, p_actor uuid, p_note text
) returns text language plpgsql security definer set search_path = public as $$
declare
  v_before text;
begin
  if p_status is null or p_status not in ('active', 'disabled') then
    raise exception 'status must be active or disabled' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_note, ''))) not between 3 and 500 then
    raise exception 'a reason of 3 to 500 characters is required' using errcode = '22023';
  end if;
  select status into v_before from organizations where id = p_org for update;
  if not found then raise exception 'organization not found' using errcode = 'P0002'; end if;
  if v_before = p_status then
    raise exception 'the organization already has that status' using errcode = '55000';
  end if;
  update organizations set status = p_status where id = p_org;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, p_actor,
          case when p_status = 'disabled' then 'admin.organization_suspended' else 'admin.organization_reactivated' end,
          jsonb_build_object('by', 'platform_admin', 'note', btrim(p_note),
                             'before', jsonb_build_object('status', v_before),
                             'after', jsonb_build_object('status', p_status)));
  return p_status;
end $$;

-- Server role only.
revoke execute on function public.admin_org_rows(timestamptz) from public, anon, authenticated;
revoke execute on function public.admin_daily(integer, integer, uuid) from public, anon, authenticated;
revoke execute on function public.admin_extend_trial(uuid, integer, integer, uuid, text) from public, anon, authenticated;
revoke execute on function public.admin_set_plan(uuid, text, integer, uuid, text) from public, anon, authenticated;
revoke execute on function public.admin_set_org_status(uuid, text, uuid, text) from public, anon, authenticated;
revoke execute on function private.subscription_in_force(text) from public, anon, authenticated;
grant execute on function public.admin_org_rows(timestamptz) to service_role;
grant execute on function public.admin_daily(integer, integer, uuid) to service_role;
grant execute on function public.admin_extend_trial(uuid, integer, integer, uuid, text) to service_role;
grant execute on function public.admin_set_plan(uuid, text, integer, uuid, text) to service_role;
grant execute on function public.admin_set_org_status(uuid, text, uuid, text) to service_role;

-- Usage cap: minutes used per organization per monthly period, an included allowance per plan,
-- notices at 80% and 100%, and what the receptionist does at the limit. See docs/usage-cap.md.
--
-- Minutes are derived from the call records the voice agent already writes (started_at and
-- duration_seconds, or ended_at). Nothing here changes prices, plans or anything in Stripe.

-- 1. Included minutes per plan. Empty (null) means the owner has not chosen a number yet: minutes
--    are still counted and shown, but no cap applies and no notice fires. The owner sets these.
create table if not exists usage_allowances (
  plan text primary key check (plan in ('pilot', 'standard', 'trial')),
  included_minutes integer check (included_minutes is null or included_minutes between 1 and 1000000),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into usage_allowances (plan) values ('pilot'), ('standard'), ('trial') on conflict do nothing;

-- 2. Per organization, set by platform staff only: a cap that replaces the plan's (to raise one
--    customer's cap), and what happens at the limit.
--      limited:  the receptionist still answers, says briefly that the line is limited, takes a
--                message and ends the call within a few minutes. Callers are never left in silence.
--      continue: calls are answered as usual past the limit (the notices still fire).
create table if not exists usage_settings (
  organization_id uuid primary key references organizations(id) on delete cascade,
  minutes_override integer check (minutes_override is null or minutes_override between 1 and 1000000),
  at_limit text not null default 'limited' check (at_limit in ('limited', 'continue')),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

-- 3. One row each time an organization crosses 80% or 100% of its allowance in a period. The
--    dashboard shows them, and a notification sender (email or text, built separately) can pick up
--    the rows where notified_at is empty and fill it in once sent. Unique, so each fires once per
--    period and allowance: if staff raise the cap, crossing the new one fires again.
create table if not exists usage_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references organizations(id) on delete cascade,
  period_start timestamptz not null,
  period_end timestamptz not null,
  threshold integer not null check (threshold in (80, 100)),
  allowance_minutes integer not null,
  used_seconds bigint not null,
  created_at timestamptz not null default now(),
  notified_at timestamptz,
  unique (organization_id, period_start, threshold, allowance_minutes)
);
create index if not exists usage_events_pending on usage_events (created_at) where notified_at is null;

alter table usage_allowances enable row level security;
alter table usage_settings enable row level security;
alter table usage_events enable row level security;
revoke all on usage_allowances, usage_settings, usage_events from anon, authenticated, service_role;
grant select on usage_allowances, usage_settings, usage_events to service_role;
grant update (notified_at) on usage_events to service_role;
-- Members see their own organization's notices. Writes come only from the functions below.
grant select on usage_events to authenticated;
create policy usage_events_read on usage_events for select to authenticated
  using (organization_id in (select private.member_org_ids()));

-- 4. The monthly period that contains p_now, counted from p_anchor's day and time (in UTC). A
--    period that starts on the 31st runs to the 28th or 30th in shorter months and back to the 31st.
create or replace function private.usage_period(p_anchor timestamptz, p_now timestamptz,
  out period_start timestamptz, out period_end timestamptz)
language plpgsql immutable set search_path = '' as $$
declare
  a timestamp := p_anchor at time zone 'utc';
  n timestamp := p_now at time zone 'utc';
  k integer := ((extract(year from n) - extract(year from a)) * 12 + extract(month from n) - extract(month from a))::integer;
begin
  while a + make_interval(months => k) > n loop k := k - 1; end loop;
  while a + make_interval(months => k + 1) <= n loop k := k + 1; end loop;
  period_start := (a + make_interval(months => k)) at time zone 'utc';
  period_end := (a + make_interval(months => k + 1)) at time zone 'utc';
end $$;

-- 5. Everything about one organization's usage right now.
--    Period: from the Stripe billing date when there is one, else from the signup day.
--    Seconds: each call's length, clipped to the period, so a call across the boundary is split.
--    A call with no recorded length (still running, or the agent stopped before writing it) is
--    not counted; unfinished_calls says how many there are.
--    Allowance: the staff-set cap for this organization, else the plan's. A Stripe subscription in
--    force counts as the standard plan, whatever the plan column says (it stays 'trial' after paying).
create or replace function private.compute_usage(p_org uuid, p_now timestamptz default now())
returns table (
  period_start timestamptz,
  period_end timestamptz,
  used_seconds bigint,
  unfinished_calls integer,
  allowance_minutes integer,
  allowance_source text,
  at_limit text,
  state text
) language plpgsql stable security definer set search_path = public as $$
declare
  v_anchor timestamptz;
  v_plan text;
  v_override integer;
  v_plan_minutes integer;
begin
  select coalesce(b.current_period_end, o.created_at),
         case when private.subscription_in_force(b.status) then 'standard' else b.plan end
    into v_anchor, v_plan
    from organizations o left join billing_accounts b on b.organization_id = o.id
   where o.id = p_org;
  if not found then
    raise exception 'organization not found' using errcode = 'P0002';
  end if;
  select p.period_start, p.period_end into period_start, period_end from private.usage_period(v_anchor, p_now) p;

  select coalesce(sum(greatest(0, floor(extract(epoch from least(e.finish, period_end) - greatest(e.started_at, period_start)))))
                  filter (where e.finish is not null), 0)::bigint,
         count(*) filter (where e.finish is null)::integer
    into used_seconds, unfinished_calls
    from (
      select k.started_at,
             coalesce(k.started_at + make_interval(secs => k.duration_seconds), k.ended_at) as finish
        from calls k
       where k.organization_id = p_org
         and k.started_at < period_end
         and k.started_at >= period_start - interval '1 day' -- no call lasts a day (the longest is 60 minutes)
    ) e
   where (e.finish is null and e.started_at >= period_start) or e.finish > period_start;

  select s.minutes_override, s.at_limit into v_override, at_limit from usage_settings s where s.organization_id = p_org;
  at_limit := coalesce(at_limit, 'limited');
  select a.included_minutes into v_plan_minutes from usage_allowances a where a.plan = v_plan;
  allowance_minutes := coalesce(v_override, v_plan_minutes);
  allowance_source := case when v_override is not null then 'override' when v_plan_minutes is not null then 'plan' else 'none' end;
  state := case
    when allowance_minutes is null then 'no_cap'
    when used_seconds >= allowance_minutes::bigint * 60 then 'over'
    when used_seconds * 100 >= allowance_minutes::bigint * 60 * 80 then 'warning'
    else 'ok'
  end;
  return next;
end $$;

-- 6. The voice agent's check at the start of a call (server role, one organization).
create or replace function public.usage_check(p_org uuid)
returns table (period_start timestamptz, period_end timestamptz, used_seconds bigint, unfinished_calls integer,
               allowance_minutes integer, allowance_source text, at_limit text, state text)
language sql stable security definer set search_path = public as $$
  select * from private.compute_usage(p_org, now())
$$;

-- 7. The dashboard's read, as the signed-in user: only an organization they belong to.
create or replace function public.org_usage(p_org uuid)
returns table (period_start timestamptz, period_end timestamptz, used_seconds bigint, unfinished_calls integer,
               allowance_minutes integer, allowance_source text, at_limit text, state text)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_org is null or not exists (select 1 from private.member_org_ids() m where m = p_org) then
    raise exception 'not a member of this organization' using errcode = '42501';
  end if;
  return query select * from private.compute_usage(p_org, now());
end $$;

-- 8. The admin panel: one usage row per organization.
create or replace function public.admin_usage_rows()
returns table (organization_id uuid, period_start timestamptz, period_end timestamptz, used_seconds bigint,
               unfinished_calls integer, allowance_minutes integer, allowance_source text, at_limit text, state text)
language sql stable security definer set search_path = public as $$
  select o.id, u.* from organizations o cross join lateral private.compute_usage(o.id, now()) u
$$;

-- 9. Record the 80% and 100% notices when a call's length is written. A failure here is logged
--    as a warning and never stops the call record from saving.
create or replace function private.note_usage_thresholds() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  u record;
begin
  begin
    select * into u from private.compute_usage(new.organization_id, now());
    if u.allowance_minutes is not null then
      insert into usage_events (organization_id, period_start, period_end, threshold, allowance_minutes, used_seconds)
      select new.organization_id, u.period_start, u.period_end, t, u.allowance_minutes, u.used_seconds
        from unnest(array[80, 100]) as t
       where u.used_seconds * 100 >= u.allowance_minutes::bigint * 60 * t
      on conflict do nothing;
    end if;
  exception when others then
    raise warning 'usage notices not recorded: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists calls_usage_thresholds on calls;
create trigger calls_usage_thresholds after insert or update of duration_seconds, ended_at on calls
  for each row when (new.duration_seconds is not null or new.ended_at is not null)
  execute function private.note_usage_thresholds();

-- 10. Staff actions, same pattern as 0009: check, lock, change, audit in one transaction.
--     Errors: P0002 no such organization, 22023 bad input.
create or replace function public.admin_set_usage(
  p_org uuid, p_minutes_override integer, p_at_limit text, p_actor uuid, p_note text
) returns text language plpgsql security definer set search_path = public as $$
declare
  v_before usage_settings%rowtype;
begin
  if p_minutes_override is not null and p_minutes_override not between 1 and 1000000 then
    raise exception 'the cap must be 1 to 1000000 minutes, or empty for the plan allowance' using errcode = '22023';
  end if;
  if p_at_limit is null or p_at_limit not in ('limited', 'continue') then
    raise exception 'at the limit must be limited or continue' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_note, ''))) not between 3 and 500 then
    raise exception 'a reason of 3 to 500 characters is required' using errcode = '22023';
  end if;
  perform 1 from organizations where id = p_org for update;
  if not found then raise exception 'organization not found' using errcode = 'P0002'; end if;
  select * into v_before from usage_settings where organization_id = p_org;
  insert into usage_settings (organization_id, minutes_override, at_limit, updated_at, updated_by)
  values (p_org, p_minutes_override, p_at_limit, now(), p_actor)
  on conflict (organization_id) do update
    set minutes_override = excluded.minutes_override, at_limit = excluded.at_limit,
        updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, p_actor, 'admin.usage_changed', jsonb_build_object(
    'by', 'platform_admin', 'note', btrim(p_note),
    'before', jsonb_build_object('minutes_override', v_before.minutes_override, 'at_limit', coalesce(v_before.at_limit, 'limited')),
    'after', jsonb_build_object('minutes_override', p_minutes_override, 'at_limit', p_at_limit)));
  return p_at_limit;
end $$;

create or replace function public.admin_set_plan_minutes(
  p_plan text, p_minutes integer, p_actor uuid, p_note text
) returns integer language plpgsql security definer set search_path = public as $$
declare
  v_before integer;
begin
  if p_minutes is not null and p_minutes not between 1 and 1000000 then
    raise exception 'included minutes must be 1 to 1000000, or empty for no cap' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_note, ''))) not between 3 and 500 then
    raise exception 'a reason of 3 to 500 characters is required' using errcode = '22023';
  end if;
  select included_minutes into v_before from usage_allowances where plan = p_plan for update;
  if not found then raise exception 'no such plan' using errcode = '22023'; end if;
  update usage_allowances set included_minutes = p_minutes, updated_at = now(), updated_by = p_actor where plan = p_plan;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (null, p_actor, 'admin.plan_minutes_changed', jsonb_build_object(
    'by', 'platform_admin', 'note', btrim(p_note), 'plan', p_plan,
    'before', jsonb_build_object('included_minutes', v_before),
    'after', jsonb_build_object('included_minutes', p_minutes)));
  return p_minutes;
end $$;

-- Who may call what. The private helpers are reached only through the functions above.
revoke execute on function private.usage_period(timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function private.compute_usage(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function private.note_usage_thresholds() from public, anon, authenticated;
revoke execute on function public.usage_check(uuid) from public, anon, authenticated;
revoke execute on function public.org_usage(uuid) from public, anon;
revoke execute on function public.admin_usage_rows() from public, anon, authenticated;
revoke execute on function public.admin_set_usage(uuid, integer, text, uuid, text) from public, anon, authenticated;
revoke execute on function public.admin_set_plan_minutes(text, integer, uuid, text) from public, anon, authenticated;
grant execute on function public.org_usage(uuid) to authenticated;
grant execute on function public.usage_check(uuid) to service_role;
grant execute on function public.admin_usage_rows() to service_role;
grant execute on function public.admin_set_usage(uuid, integer, text, uuid, text) to service_role;
grant execute on function public.admin_set_plan_minutes(text, integer, uuid, text) to service_role;

revoke truncate, references, trigger on usage_allowances, usage_settings, usage_events from anon, authenticated, service_role;

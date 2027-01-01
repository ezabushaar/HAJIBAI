-- Sold by the call (owner: "make all good decisions", Jan 1 2027, after the pricing study).
-- Lite $19 / 40 calls, Starter $49 / 150, Growth $99 / 350, Pro $199 / 800. Fair use is 3 minutes
-- a call on average, so the meter stays in minutes: each plan's allowance is calls x 3 minutes and
-- every counted call uses at least 3 minutes of it. Calls under 10 seconds stay free.
alter table billing_accounts drop constraint if exists billing_accounts_plan_check;
alter table billing_accounts add constraint billing_accounts_plan_check
  check (plan in ('pilot', 'standard', 'trial', 'lite', 'starter', 'growth', 'pro'));
alter table usage_allowances drop constraint if exists usage_allowances_plan_check;
alter table usage_allowances add constraint usage_allowances_plan_check
  check (plan in ('pilot', 'standard', 'trial', 'lite', 'starter', 'growth', 'pro'));

insert into usage_allowances (plan, included_minutes) values
  ('lite', 120), ('starter', 450), ('growth', 1050), ('pro', 2400)
on conflict (plan) do update set included_minutes = excluded.included_minutes, updated_at = now();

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
  v_calls bigint;
begin
  select coalesce(b.current_period_end, o.created_at),
         case
           when b.plan in ('lite', 'starter', 'growth', 'pro') then b.plan
           when private.subscription_in_force(b.status) then 'standard'
           else b.plan
         end
    into v_anchor, v_plan
    from organizations o left join billing_accounts b on b.organization_id = o.id
   where o.id = p_org;
  if not found then
    raise exception 'organization not found' using errcode = 'P0002';
  end if;
  select p.period_start, p.period_end into period_start, period_end from private.usage_period(v_anchor, p_now) p;

  select coalesce(sum(greatest(0, floor(extract(epoch from least(e.finish, period_end) - greatest(e.started_at, period_start)))))
                  filter (where e.finish is not null), 0)::bigint,
         count(*) filter (where e.finish is null)::integer,
         count(*) filter (where e.finish is not null and e.started_at >= period_start)::bigint
    into used_seconds, unfinished_calls, v_calls
    from (
      select k.started_at,
             coalesce(k.started_at + make_interval(secs => k.duration_seconds), k.ended_at) as finish
        from calls k
       where k.organization_id = p_org
         and k.started_at < period_end
         and k.started_at >= period_start - interval '1 day' -- no call lasts a day (the longest is 60 minutes)
    ) e
   where (e.finish is null and e.started_at >= period_start)
      or (e.finish > period_start and e.finish - e.started_at >= interval '10 seconds');

  -- Sold by the call: each counted call is worth at least 3 minutes of the meter, so the month
  -- counts the larger of the calls answered and its minutes / 3 (fair use, 3 minutes a call).
  used_seconds := greatest(used_seconds, v_calls * 180);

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


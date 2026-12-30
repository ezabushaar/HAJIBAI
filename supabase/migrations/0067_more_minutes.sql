-- More minutes on every plan (owner's decision, Dec 30 2026), same prices: Starter 450,
-- Growth 1,000, Pro 2,000 a month. Applies to every business on these plans from now on.
update usage_allowances set included_minutes = 450, updated_at = now() where plan = 'starter';
update usage_allowances set included_minutes = 1000, updated_at = now() where plan = 'growth';
update usage_allowances set included_minutes = 2000, updated_at = now() where plan = 'pro';

-- Calls under 10 seconds are free (wrong numbers, hang-ups, robocalls). A finished call counts
-- only when its whole length is 10 seconds or more. Same function as 0040 otherwise.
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
         case
           when b.plan in ('starter', 'growth', 'pro') then b.plan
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
   where (e.finish is null and e.started_at >= period_start)
      or (e.finish > period_start and e.finish - e.started_at >= interval '10 seconds');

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

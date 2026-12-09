-- What running Hajib costs. Twilio and Stripe fees are read from those services; this table holds
-- the rates the owner types in from their own invoices (for example LiveKit per minute, or a fixed
-- monthly plan), so the cost page can estimate what no service reports. Server only.
-- On merge with other branches this file may need a new number.

create table if not exists platform_costs (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(btrim(label)) between 2 and 80),
  provider text not null default '' check (char_length(provider) <= 40),
  kind text not null check (kind in ('per_minute', 'per_call', 'monthly')),
  amount_usd numeric(12, 4) not null check (amount_usd >= 0 and amount_usd <= 1000000),
  position integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table platform_costs enable row level security;
revoke all on platform_costs from public, anon, authenticated;
grant select on platform_costs to service_role;

-- Add or change one rate, with an audit line.
create or replace function public.admin_cost_save(
  p_id uuid, p_label text, p_provider text, p_kind text, p_amount numeric, p_actor uuid
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_before jsonb;
begin
  if p_kind is null or p_kind not in ('per_minute', 'per_call', 'monthly')
     or p_amount is null or p_amount < 0 or p_amount > 1000000
     or char_length(btrim(coalesce(p_label, ''))) not between 2 and 80
     or char_length(coalesce(p_provider, '')) > 40 then
    raise exception 'bad input' using errcode = '22023';
  end if;
  if p_id is null then
    if (select count(*) from platform_costs) >= 50 then
      raise exception 'too many cost lines' using errcode = '22023';
    end if;
    insert into platform_costs (label, provider, kind, amount_usd, position)
    values (btrim(p_label), btrim(coalesce(p_provider, '')), p_kind, p_amount, (select coalesce(max(position), 0) + 1 from platform_costs))
    returning id into v_id;
  else
    select to_jsonb(c) - 'updated_at' - 'position' into v_before from platform_costs c where id = p_id for update;
    if v_before is null then raise exception 'not found' using errcode = 'P0002'; end if;
    update platform_costs set label = btrim(p_label), provider = btrim(coalesce(p_provider, '')), kind = p_kind,
      amount_usd = p_amount, updated_at = now() where id = p_id;
    v_id := p_id;
  end if;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (null, p_actor, 'admin.costs_changed', jsonb_build_object('by', 'platform_admin',
    'before', v_before, 'after', jsonb_build_object('label', btrim(p_label), 'kind', p_kind, 'amount_usd', p_amount)));
  return v_id;
end $$;

create or replace function public.admin_cost_remove(p_id uuid, p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_before jsonb;
begin
  delete from platform_costs where id = p_id returning to_jsonb(platform_costs.*) - 'updated_at' - 'position' into v_before;
  if v_before is null then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (null, p_actor, 'admin.costs_changed', jsonb_build_object('by', 'platform_admin', 'before', v_before, 'after', null));
end $$;

-- Calls and seconds per organization between two moments, for the cost page's months.
create or replace function public.admin_usage_between(p_from timestamptz, p_to timestamptz)
returns table (organization_id uuid, calls integer, seconds bigint)
language sql stable security definer set search_path = public as $$
  select k.organization_id, count(*)::int, coalesce(sum(k.duration_seconds), 0)::bigint
  from calls k
  where k.started_at >= p_from and k.started_at < p_to and p_to > p_from and p_to - p_from <= interval '370 days'
  group by k.organization_id
$$;

revoke execute on function public.admin_cost_save(uuid, text, text, text, numeric, uuid) from public, anon, authenticated;
revoke execute on function public.admin_cost_remove(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.admin_usage_between(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.admin_cost_save(uuid, text, text, text, numeric, uuid) to service_role;
grant execute on function public.admin_cost_remove(uuid, uuid) to service_role;
grant execute on function public.admin_usage_between(timestamptz, timestamptz) to service_role;

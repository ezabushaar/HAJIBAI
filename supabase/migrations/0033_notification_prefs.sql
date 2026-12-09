-- Each person chooses their own emails: after every call, only urgent calls, or none, and
-- whether to get a short daily digest. A person sees and changes only their own row.
-- With no row, owners and admins get every call (as before) and members get none.

create table if not exists notification_prefs (
  organization_id uuid not null,
  user_id uuid not null,
  call_email text not null default 'every' check (call_email in ('every', 'urgent', 'none')),
  daily_digest boolean not null default false,
  digest_sent_on date,
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id),
  -- Leaving the organization removes the choices too.
  foreign key (organization_id, user_id) references memberships (organization_id, user_id) on delete cascade
);
alter table notification_prefs enable row level security;
grant select, insert, update on notification_prefs to authenticated;
grant select, update on notification_prefs to service_role;

create policy notification_prefs_read on notification_prefs for select to authenticated
  using (user_id = (select auth.uid()) and organization_id in (select private.member_org_ids()));
create policy notification_prefs_insert on notification_prefs for insert to authenticated
  with check (user_id = (select auth.uid()) and organization_id in (select private.member_org_ids()));
create policy notification_prefs_update on notification_prefs for update to authenticated
  using (user_id = (select auth.uid()) and organization_id in (select private.member_org_ids()))
  with check (user_id = (select auth.uid()) and organization_id in (select private.member_org_ids()));

-- A person cannot mark their own digest as sent; only the server does that.
create or replace function private.prefs_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.digest_sent_on := case when tg_op = 'UPDATE' then old.digest_sent_on else null end;
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function private.prefs_guard() from public, anon, authenticated;
drop trigger if exists notification_prefs_guard on notification_prefs;
create trigger notification_prefs_guard before insert or update on notification_prefs
  for each row execute function private.prefs_guard();

-- Who gets today's digest, with yesterday's counts read from the organization's own rows.
-- Only current members, only organizations not being deleted, and each person once a day.
create or replace function public.digests_due(p_limit integer)
returns table (organization_id uuid, user_id uuid, org_name text, timezone text, calls integer, urgent integer, new_messages integer)
language sql stable security definer set search_path = public as $$
  select p.organization_id, p.user_id, o.name, coalesce(rc.timezone, 'UTC'),
    (select count(*)::int from calls c where c.organization_id = p.organization_id and c.started_at >= now() - interval '24 hours'),
    (select count(*)::int from calls c where c.organization_id = p.organization_id and c.started_at >= now() - interval '24 hours' and 'urgent' = any(c.tags)),
    (select count(*)::int from messages m where m.organization_id = p.organization_id and m.status = 'new')
  from notification_prefs p
  join organizations o on o.id = p.organization_id
  join memberships ms on ms.organization_id = p.organization_id and ms.user_id = p.user_id
  left join receptionist_configs rc on rc.organization_id = p.organization_id
  where p.daily_digest and (p.digest_sent_on is null or p.digest_sent_on < current_date)
    and not exists (select 1 from org_data_settings d where d.organization_id = p.organization_id and d.deletion_requested_at is not null)
  order by p.digest_sent_on nulls first
  limit least(greatest(coalesce(p_limit, 50), 1), 200)
$$;
revoke execute on function public.digests_due(integer) from public, anon, authenticated;
grant execute on function public.digests_due(integer) to service_role;

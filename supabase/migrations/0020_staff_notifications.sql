-- Staff notifications: tell the right people about a new caller message right away.
-- When a message is saved, one row per chosen recipient is queued in an outbox in the same
-- transaction, so nothing is lost if sending fails. A sender on the website takes rows from the
-- outbox, sends them (or only records "would send" while real sending is off) and reports back.

-- 1. Who is told, and how. Set by an owner or admin in Settings.
create table notification_recipients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  channel text not null check (channel in ('email', 'sms')),
  address text not null check (char_length(address) between 3 and 254),
  enabled boolean not null default true,
  urgent_only boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now(),
  -- A text goes to +digits, an email to a lower case address with no spaces or line breaks.
  check (
    (channel = 'sms' and address ~ '^\+[1-9][0-9]{6,14}$')
    or (channel = 'email' and address = lower(address) and address ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
  ),
  unique (organization_id, channel, address)
);
create index on notification_recipients (organization_id);
alter table notification_recipients enable row level security;
-- Browsers may add and remove recipients, and only switch one on or off or to urgent only.
-- Changing an address means removing it and adding the new one.
grant select, insert, delete on notification_recipients to authenticated;
grant update (enabled, urgent_only) on notification_recipients to authenticated;
create policy notification_recipients_read on notification_recipients for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy notification_recipients_insert on notification_recipients for insert to authenticated
  with check (organization_id in (select private.admin_org_ids()));
create policy notification_recipients_update on notification_recipients for update to authenticated
  using (organization_id in (select private.admin_org_ids()))
  with check (organization_id in (select private.admin_org_ids()));
create policy notification_recipients_delete on notification_recipients for delete to authenticated
  using (organization_id in (select private.admin_org_ids()));

-- At most 10 recipients per organization.
create function private.notification_recipient_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.notification_recipients where organization_id = new.organization_id) >= 10 then
    raise exception 'notification recipient limit reached' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger notification_recipients_limit before insert on notification_recipients
  for each row execute function private.notification_recipient_limit();

-- 2. The outbox. One row per message and address, so the same message is never queued twice
-- for the same person. The address is copied in, so removing a recipient later does not change
-- what the delivery log says.
create table notification_outbox (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  message_id uuid not null references messages(id) on delete cascade,
  channel text not null check (channel in ('email', 'sms')),
  address text not null check (char_length(address) between 3 and 254),
  status text not null default 'pending'
    check (status in ('pending', 'sending', 'sent', 'would_send', 'failed')),
  attempts integer not null default 0 check (attempts between 0 and 5),
  next_attempt_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  provider_ref text check (provider_ref is null or char_length(provider_ref) <= 200),
  last_error text check (last_error is null or char_length(last_error) <= 300),
  created_at timestamptz not null default now(),
  unique (message_id, channel, address)
);
create index on notification_outbox (status, next_attempt_at);
create index on notification_outbox (organization_id, created_at desc);
alter table notification_outbox enable row level security;
-- Members see their own delivery log. Nobody writes the outbox directly: rows come from the
-- trigger below and change only through the two functions after it.
grant select on notification_outbox to authenticated;
create policy notification_outbox_read on notification_outbox for select to authenticated
  using (organization_id in (select private.member_org_ids()));

-- 3. Saving a message queues its notifications in the same transaction.
create function private.queue_message_notifications() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notification_outbox (organization_id, message_id, channel, address)
  select new.organization_id, new.id, r.channel, r.address
  from public.notification_recipients r
  where r.organization_id = new.organization_id
    and r.enabled
    and (not r.urgent_only or new.urgency = 'urgent')
  on conflict (message_id, channel, address) do nothing;
  return new;
end $$;
create trigger messages_queue_notifications after insert on messages
  for each row execute function private.queue_message_notifications();

-- 4. The sender takes up to p_limit rows that are due. Each row is handed out once: it moves to
-- 'sending' and concurrent senders skip rows another one holds. A row left in 'sending' for 15
-- minutes means a sender stopped midway; it may or may not have gone out, so it is marked failed
-- rather than sent a second time.
create function public.claim_notifications(p_limit integer default 20)
returns table (
  id uuid, organization_id uuid, message_id uuid, channel text, address text, attempts integer,
  caller_name text, callback_phone text, callback_email text, body text, urgency text, org_name text
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  update public.notification_outbox
    set status = 'failed', claimed_at = null,
        last_error = 'stopped while sending; not sent again to avoid a duplicate'
    where status = 'sending' and claimed_at < now() - interval '15 minutes';
  return query
  with due as (
    select x.id from public.notification_outbox x
    where x.status = 'pending' and x.next_attempt_at <= now()
    order by x.next_attempt_at
    limit greatest(1, least(coalesce(p_limit, 20), 100))
    for update skip locked
  ), claimed as (
    update public.notification_outbox o
      set status = 'sending', attempts = o.attempts + 1, claimed_at = now()
      from due where o.id = due.id
      returning o.id, o.organization_id, o.message_id, o.channel, o.address, o.attempts
  )
  select c.id, c.organization_id, c.message_id, c.channel, c.address, c.attempts,
         m.caller_name, m.callback_phone, m.callback_email, m.body, m.urgency, g.name
  from claimed c
  join public.messages m on m.id = c.message_id and m.organization_id = c.organization_id
  join public.organizations g on g.id = c.organization_id
  order by c.id;
end $$;

-- 5. The sender reports what happened to a row it holds. 'retry' waits 1, 4, 16 then 64 minutes
-- and gives up after the 5th attempt. Only a row in 'sending' changes, so reporting twice, or
-- late, does nothing. Returns the new status, or null when nothing changed.
create function public.finish_notification(p_id uuid, p_outcome text, p_detail text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_status text;
begin
  if p_outcome is null or p_outcome not in ('sent', 'would_send', 'retry', 'failed') then
    raise exception 'unknown outcome' using errcode = '22023';
  end if;
  update public.notification_outbox o set
    status = case
      when p_outcome = 'retry' then case when o.attempts >= 5 then 'failed' else 'pending' end
      else p_outcome end,
    next_attempt_at = case
      when p_outcome = 'retry' then now() + interval '1 minute' * power(4, greatest(o.attempts - 1, 0))
      else o.next_attempt_at end,
    sent_at = case when p_outcome in ('sent', 'would_send') then now() else o.sent_at end,
    provider_ref = case when p_outcome = 'sent' then left(p_detail, 200) else o.provider_ref end,
    last_error = case when p_outcome in ('retry', 'failed') then left(p_detail, 300) else o.last_error end,
    claimed_at = null
  where o.id = p_id and o.status = 'sending'
  returning o.status into v_status;
  return v_status;
end $$;

revoke execute on function public.claim_notifications(integer) from public, anon, authenticated;
revoke execute on function public.finish_notification(uuid, text, text) from public, anon, authenticated;
grant execute on function public.claim_notifications(integer) to service_role;
grant execute on function public.finish_notification(uuid, text, text) to service_role;

-- New tables follow the same rule as the old ones: nobody keeps truncate, references or trigger.
revoke truncate, references, trigger on notification_recipients, notification_outbox from anon, authenticated, service_role;

-- Features that set HAJIB apart: upset-caller handling, live listening and
-- take-over, the revenue estimate, callback follow-up and the morning briefing, phone orders, and
-- prayer times for masjids.

-- 1. Receptionist settings.
alter table receptionist_configs
  add column if not exists live_listen boolean not null default false,
  add column if not exists job_value_cents integer not null default 0 check (job_value_cents between 0 and 10000000),
  add column if not exists close_rate integer not null default 0 check (close_rate between 0 and 100),
  add column if not exists morning_briefing boolean not null default true,
  add column if not exists briefing_sent_on date,
  add column if not exists orders_enabled boolean not null default false,
  add column if not exists order_instructions text not null default '' check (char_length(order_instructions) <= 1500),
  add column if not exists prayer_city text not null default '' check (char_length(prayer_city) <= 80),
  add column if not exists prayer_country text not null default '' check (char_length(prayer_country) <= 80);

-- 2. New tags: complaint (an upset caller) and order (a phone order was taken).
alter table calls drop constraint if exists calls_tags_check;
alter table calls add constraint calls_tags_check
  check (tags <@ array['new_lead', 'existing_customer', 'urgent', 'spam', 'wrong_number', 'complaint', 'order']::text[]);

-- 3. Messages can be phone orders, and remember when they were done (for the callback score).
alter table messages add column if not exists kind text not null default 'message' check (kind in ('message', 'order'));
alter table messages add column if not exists done_at timestamptz;

create or replace function private.stamp_message_done() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'done' and (old.status is distinct from 'done') then
    new.done_at := now();
  elsif new.status <> 'done' then
    new.done_at := null;
  end if;
  return new;
end $$;
drop trigger if exists messages_done_at on messages;
create trigger messages_done_at before update of status on messages
  for each row execute function private.stamp_message_done();

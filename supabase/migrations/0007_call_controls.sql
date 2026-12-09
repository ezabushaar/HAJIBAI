-- Call controls copied from the leading receptionists: transcripts and summaries, silence and
-- length limits, greetings by time and date, a goodbye, blocked numbers and call reasons.

-- 1. Receptionist settings. Transcripts are off until the owner turns them on.
alter table receptionist_configs
  add column if not exists transcripts_enabled boolean not null default false,
  add column if not exists silence_seconds integer not null default 30
    check (silence_seconds between 10 and 300),
  add column if not exists max_call_minutes integer not null default 15
    check (max_call_minutes between 2 and 60),
  add column if not exists goodbye text not null default ''
    check (char_length(goodbye) <= 300),
  add column if not exists after_hours_greeting text not null default ''
    check (char_length(after_hours_greeting) <= 500);

-- 2. A greeting for one date, on a closure or special day.
alter table schedule_exceptions
  add column if not exists greeting text not null default ''
    check (char_length(greeting) <= 500);

-- 3. What the call record keeps. The caller's number, why the call ended, and when the owner has
-- transcripts on, the words said and a short summary.
alter table calls
  add column if not exists caller_e164 text check (caller_e164 is null or char_length(caller_e164) <= 32),
  add column if not exists ended_reason text check (ended_reason is null or char_length(ended_reason) <= 40),
  add column if not exists transcript jsonb,
  add column if not exists summary text check (summary is null or char_length(summary) <= 2000);

-- 4. Numbers the receptionist will not answer.
create table if not exists blocked_numbers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  e164 text not null check (e164 ~ '^\+[1-9][0-9]{6,14}$'),
  note text not null default '' check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  unique (organization_id, e164)
);
alter table blocked_numbers enable row level security;
grant select, insert, delete on blocked_numbers to authenticated;
create policy blocked_numbers_read on blocked_numbers for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy blocked_numbers_insert on blocked_numbers for insert to authenticated
  with check (organization_id in (select private.admin_org_ids()));
create policy blocked_numbers_delete on blocked_numbers for delete to authenticated
  using (organization_id in (select private.admin_org_ids()));

-- 5. Reasons people call, each with what to ask and what to do.
create table if not exists call_reasons (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  instructions text not null check (char_length(instructions) between 1 and 1000),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
alter table call_reasons enable row level security;
grant select, insert, update, delete on call_reasons to authenticated;
create policy call_reasons_read on call_reasons for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy call_reasons_insert on call_reasons for insert to authenticated
  with check (organization_id in (select private.admin_org_ids()));
create policy call_reasons_update on call_reasons for update to authenticated
  using (organization_id in (select private.admin_org_ids()))
  with check (organization_id in (select private.admin_org_ids()));
create policy call_reasons_delete on call_reasons for delete to authenticated
  using (organization_id in (select private.admin_org_ids()));

-- Ceilings so one organization cannot fill the tables.
create or replace function private.call_control_limits() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'blocked_numbers'
     and (select count(*) from public.blocked_numbers where organization_id = new.organization_id) >= 500 then
    raise exception 'blocked number limit reached' using errcode = 'check_violation';
  end if;
  if tg_table_name = 'call_reasons'
     and (select count(*) from public.call_reasons where organization_id = new.organization_id) >= 20 then
    raise exception 'call reason limit reached' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists blocked_numbers_limit on blocked_numbers;
create trigger blocked_numbers_limit before insert on blocked_numbers
  for each row execute function private.call_control_limits();
drop trigger if exists call_reasons_limit on call_reasons;
create trigger call_reasons_limit before insert on call_reasons
  for each row execute function private.call_control_limits();

-- The voice agent reads the new tables. Writes to calls already exist.
grant select on blocked_numbers, call_reasons to service_role;
revoke truncate, references, trigger on blocked_numbers, call_reasons from anon, authenticated, service_role;

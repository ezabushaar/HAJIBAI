-- Email updates (design v6): the owner chooses which calls are emailed, and can add a Monday summary.
-- Also fixes two silent failures found Dec 30 2026:
--  1. The morning summary claims each day by writing briefing_sent_on before it emails, but the
--     server role could only read receptionist_configs, so the claim failed and nothing was sent.
--  2. The email after each call is asked for by the voice agent after the caller hangs up, and the
--     agent is stopped within seconds, so the request never arrived. Now the database asks the site
--     itself, the moment a call's length is saved. The site emails each call at most once.
alter table receptionist_configs
  add column if not exists call_email_mode text not null default 'all' check (call_email_mode in ('all', 'important', 'off')),
  add column if not exists weekly_digest boolean not null default false,
  add column if not exists weekly_sent_on date;

grant update (briefing_sent_on, weekly_sent_on) on receptionist_configs to service_role;

do $$ begin
  create extension if not exists pg_net;
exception when others then null; -- not available in local test databases
end $$;

-- Asks the site to email about a call once its length is saved. Never blocks or fails the write.
create or replace function private.notify_call_finished() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.duration_seconds is not null and old.duration_seconds is null then
    perform net.http_post(
      url := 'https://hajib.ai/api/calls/notify',
      body := jsonb_build_object('call_id', new.id),
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  end if;
  return new;
exception when others then
  return new;
end $$;

drop trigger if exists calls_notify_finished on calls;
create trigger calls_notify_finished after update of duration_seconds on calls
  for each row execute function private.notify_call_finished();

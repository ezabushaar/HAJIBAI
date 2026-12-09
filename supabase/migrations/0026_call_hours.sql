-- Calling hours chosen by the owner, in the organization's own time zone.
-- Team calls (a person on the Dialer): any hours the owner picks; 0 to 24 means any time, the default.
-- AI calls ("Have Hajib call"): the owner picks, inside 8 in the morning to 9 in the evening, the
-- hours US law allows for automated calls; 9 to 20 by default.
alter table receptionist_configs
  add column if not exists team_call_from smallint not null default 0 check (team_call_from between 0 and 23),
  add column if not exists team_call_until smallint not null default 24 check (team_call_until between 1 and 24),
  add column if not exists ai_call_from smallint not null default 9 check (ai_call_from between 8 and 20),
  add column if not exists ai_call_until smallint not null default 20 check (ai_call_until between 9 and 21);
alter table receptionist_configs drop constraint if exists receptionist_configs_call_hours_order;
alter table receptionist_configs add constraint receptionist_configs_call_hours_order
  check (team_call_from < team_call_until and ai_call_from < ai_call_until);

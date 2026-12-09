-- A quiet room sound under the receptionist's voice, so a call sounds like a real front desk.
-- off: silence. office: a calm office. busy: a busy restaurant or shop floor.
-- Whatever is chosen, the receptionist still says it is an AI when asked.
alter table receptionist_configs
  add column if not exists background_sound text not null default 'off'
    check (background_sound in ('off', 'office', 'busy'));

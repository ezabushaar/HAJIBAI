-- What callers hear while the receptionist briefs a staff member during a warm transfer.
alter table public.receptionist_configs
  add column if not exists hold_sound text not null default 'music'
    check (hold_sound in ('music', 'nasheed_1', 'nasheed_2', 'silence'));

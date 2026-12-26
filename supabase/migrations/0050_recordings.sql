-- Opt-in call recording. recording_enabled already exists (0001) and stays off by default.
-- Audio files go to the private storage bucket "recordings"; only the website reads them, through
-- short-lived signed links for the organization's own members. Files are deleted after
-- recording_days by the daily clean-up.
alter table receptionist_configs
  add column if not exists recording_days smallint not null default 30 check (recording_days between 1 and 365);
alter table calls add column if not exists recording_path text;
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values ('recordings', 'recordings', false)
      on conflict (id) do nothing;
  end if;
end $$;

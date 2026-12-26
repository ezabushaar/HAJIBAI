-- Healthcare privacy mode, for clinics, dental and therapy offices. When on: call emails say only
-- that a call came in (no caller name, number or summary), calls are not sent to outside CRMs,
-- texts to callers stay off, and transcripts and summaries are deleted after transcript_days.
-- A signed business associate agreement (BAA) with Hajib LLC is still needed before health
-- information is handled; this mode keeps what leaves the dashboard to a minimum.
alter table receptionist_configs
  add column if not exists privacy_mode boolean not null default false,
  add column if not exists transcript_days smallint check (transcript_days between 1 and 365);

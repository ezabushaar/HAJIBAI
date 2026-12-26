-- Telnyx as a second number carrier. New numbers are searched on Telnyx first; Twilio is the
-- back-up. Every existing number and order is Twilio's.
alter table phone_numbers
  add column if not exists carrier text not null default 'twilio' check (carrier in ('twilio', 'telnyx'));
alter table number_orders
  add column if not exists carrier text not null default 'twilio' check (carrier in ('twilio', 'telnyx'));
comment on column phone_numbers.twilio_sid is 'The carrier''s id for the number: a Twilio PN sid, or a Telnyx phone number id when carrier = telnyx.';
comment on column number_orders.twilio_sid is 'The carrier''s id for the number: a Twilio PN sid, or a Telnyx phone number id when carrier = telnyx.';

-- A main number that was given up (replaced by another). It no longer counts as the main number.
alter table number_orders drop constraint if exists number_orders_status_check;
alter table number_orders
  add constraint number_orders_status_check check (status in ('pending', 'purchased', 'active', 'failed', 'released'));

-- What the site set up in Telnyx and LiveKit by itself (lib/server/telnyx.ts): the Telnyx SIP
-- connection to LiveKit and the LiveKit trunk that takes calls from Telnyx. One row. Read and
-- written only with the service role key.
create table if not exists telnyx_setup (
  id boolean primary key default true check (id),
  connection_id text,
  livekit_trunk_id text,
  sip_host text,
  updated_at timestamptz not null default now()
);
alter table telnyx_setup enable row level security;
revoke all on telnyx_setup from anon, authenticated;
grant select, insert, update, delete on telnyx_setup to service_role;

-- Outbound calling from Telnyx numbers (transfers to staff, "Have Hajib call"). The voice profile
-- and the LiveKit outbound trunk the site sets up are kept here. No password is stored anywhere in
-- the database: it lives only in Telnyx and in the LiveKit trunk.
alter table public.telnyx_setup add column if not exists outbound_profile_id text;
alter table public.telnyx_setup add column if not exists livekit_outbound_trunk_id text;

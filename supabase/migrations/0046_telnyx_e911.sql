-- The address saved at Telnyx for 911, kept apart from the Twilio address so one place can serve
-- numbers from both carriers.
alter table public.emergency_locations add column if not exists telnyx_address_id text;

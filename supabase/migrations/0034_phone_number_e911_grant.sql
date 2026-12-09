-- The website server keeps each number's 911 state in step with the carrier (lib/server/phone.ts).
-- It could read phone_numbers but not update it, so every status change was silently dropped.
-- Only the four 911 columns, nothing else about a number.
grant update (e911_location_id, e911_status, e911_detail, e911_checked_at) on phone_numbers to service_role;

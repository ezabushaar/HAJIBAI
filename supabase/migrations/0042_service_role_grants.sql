-- 0038, 0039 and 0041 revoked access from the signed-in roles but never granted the service role,
-- so the site's server could not read or write these tables ("permission denied for table
-- stripe_setup"). Applied on the live database on 2026-12-15.
grant select, insert, update, delete on stripe_setup to service_role;
grant select, insert, update, delete on account_notices to service_role;
grant select, insert, update, delete on business_profiles to service_role;

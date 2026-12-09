-- Found on the live project (2026-12-08): new tables give the server role (service_role) no read or
-- write access by default, and give anon, authenticated and service_role TRUNCATE, REFERENCES and
-- TRIGGER. So the voice agent and the website's server code could not touch any table, and
-- browser roles held a privilege they must never have. This migration fixes both.

-- The server role reads everything (it bypasses row level security, and every server query names
-- its organization) but writes only where the agent or the website's server code needs to.
grant usage on schema public to service_role;
grant select on all tables in schema public to service_role;
grant insert on messages, transfer_attempts, calls, stripe_events, number_orders, phone_numbers, audit_events
  to service_role;
grant update on calls, billing_accounts, number_orders to service_role;

-- Nobody but the owner truncates tables or hangs triggers on them.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated, service_role;
do $$
begin
  if current_setting('server_version_num')::int >= 170000 then
    execute 'revoke maintain on all tables in schema public from anon, authenticated, service_role';
  end if;
end $$;

-- Tables created later start closed: nothing for browser roles, read-only for the server role.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public grant select on tables to service_role;

-- 0036 made the status tables, but this project grants table access explicitly, so the voice
-- agent (service_role) could only read them and its heartbeat writes were refused.
grant select, insert, update on agent_heartbeats to service_role;
grant select, insert, update on receptionist_status to service_role;
-- Signed-in dashboard users read through the row-level rules set in 0036.
grant select on agent_heartbeats to authenticated;
grant select on receptionist_status to authenticated;

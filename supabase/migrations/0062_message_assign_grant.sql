-- 0061 added messages.assigned_to, but signed-in users may only update messages.status (column
-- grant). Without this, "Assign" would look saved and change nothing.
grant update (assigned_to) on messages to authenticated;

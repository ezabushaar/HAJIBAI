-- Indexes for the lists the dashboard sorts and counts. Each matches a query the website runs on
-- every page load. No data changes.

-- Contacts page: callers by most recent call.
create index if not exists callers_org_last_call on callers (organization_id, last_call_at desc nulls last);
-- Unread badge in the sidebar and the inbox filter: messages by status.
create index if not exists messages_org_status on messages (organization_id, status, created_at desc);
-- Knowledge page: open unanswered questions, most asked first.
create index if not exists knowledge_gaps_open on knowledge_gaps (organization_id, times desc, last_asked_at desc)
  where status = 'open';
-- Activity feed filtered to staff actions.
create index if not exists audit_events_action_time on audit_events (action text_pattern_ops, created_at desc);

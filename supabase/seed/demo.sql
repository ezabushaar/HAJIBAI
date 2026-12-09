-- Demo data for local work and screenshots. Never run this on the live database.
-- Every name is made up and every number is a 555-01xx number, which is reserved for fiction.
-- Run after all migrations, as a superuser, on an empty local database.

insert into organizations (id, name, slug) values
  ('d0000000-0000-0000-0000-000000000001', 'Demo Bakery', 'demo-bakery'),
  ('d0000000-0000-0000-0000-000000000002', 'Demo Dental', 'demo-dental');

insert into receptionist_configs (organization_id, display_name, timezone, greeting, published) values
  ('d0000000-0000-0000-0000-000000000001', 'Demo Bakery', 'America/Indiana/Indianapolis', 'Thanks for calling Demo Bakery. How can I help?', true),
  ('d0000000-0000-0000-0000-000000000002', 'Demo Dental', 'America/Indiana/Indianapolis', 'Demo Dental, how can I help you today?', false);

insert into billing_accounts (organization_id, plan) values
  ('d0000000-0000-0000-0000-000000000001', 'pilot'),
  ('d0000000-0000-0000-0000-000000000002', 'trial');

insert into callers (organization_id, e164, name, notes, call_count, last_call_at) values
  ('d0000000-0000-0000-0000-000000000001', '+13175550101', 'Sample Caller', 'Orders on Fridays', 2, now() - interval '1 day'),
  ('d0000000-0000-0000-0000-000000000001', '+13175550102', '', '', 1, now() - interval '3 days');

insert into calls (organization_id, caller_e164, started_at, ended_at, duration_seconds, ended_reason, summary, tags) values
  ('d0000000-0000-0000-0000-000000000001', '+13175550101', now() - interval '1 day', now() - interval '1 day' + interval '95 seconds', 95, 'receptionist_ended', 'Asked about Saturday hours and ordered a cake for pickup.', array['existing_customer']),
  ('d0000000-0000-0000-0000-000000000001', '+13175550101', now() - interval '8 days', now() - interval '8 days' + interval '60 seconds', 60, 'caller_hung_up', 'Asked if the bakery has gluten free bread.', array['new_lead']),
  ('d0000000-0000-0000-0000-000000000001', '+13175550102', now() - interval '3 days', now() - interval '3 days' + interval '6 seconds', 6, 'caller_hung_up', null, '{}');

insert into messages (organization_id, caller_name, callback_phone, body, urgency, status) values
  ('d0000000-0000-0000-0000-000000000001', 'Sample Caller', '+13175550101', 'Please call back about a birthday cake order for Saturday.', 'normal', 'new');

insert into knowledge_gaps (organization_id, question, norm, times) values
  ('d0000000-0000-0000-0000-000000000001', 'Do you have gluten free bread?', 'do you have gluten free bread?', 2),
  ('d0000000-0000-0000-0000-000000000001', 'Is there gluten free bread', 'is there gluten free bread', 1);

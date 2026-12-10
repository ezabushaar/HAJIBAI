-- Set Brothers Wholesale opening hours (from its Google business listing, checked December 9, 2026).
-- Monday to Friday 9 AM to 7 PM, Saturday 9 AM to 6 PM, Sunday closed.
-- Run once in the Supabase SQL editor. Stops without changing anything if it cannot find
-- exactly one Brothers organization, or if Brothers already has opening hours.
-- Undo: Receptionist > Hours, remove the rows.
do $$
declare
  v_org uuid;
begin
  select id into strict v_org from organizations where name ilike 'brothers%';
  if exists (select 1 from hours_windows where organization_id = v_org) then
    raise exception 'Brothers already has opening hours. Nothing was changed.';
  end if;
  -- weekday: 0 = Monday ... 6 = Sunday
  insert into hours_windows (organization_id, label, weekday, opens, closes) values
    (v_org, 'Office', 0, '09:00', '19:00'),
    (v_org, 'Office', 1, '09:00', '19:00'),
    (v_org, 'Office', 2, '09:00', '19:00'),
    (v_org, 'Office', 3, '09:00', '19:00'),
    (v_org, 'Office', 4, '09:00', '19:00'),
    (v_org, 'Office', 5, '09:00', '18:00');
end $$;

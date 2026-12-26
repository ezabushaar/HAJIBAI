-- Taking a business's main number out of service when it gets a new one (admin "Buy and switch").
-- The server role cannot delete phone numbers (0004), so this function does exactly this one
-- thing: the number must belong to the business; it is removed, so its calls no longer reach the
-- business; its active order is marked released. The number itself stays at the carrier until it
-- is released there. Returns the removed row, so the site can put it back if the new number fails.
create or replace function public.release_main_number(p_org uuid, p_e164 text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  removed public.phone_numbers;
begin
  delete from public.phone_numbers where organization_id = p_org and e164 = p_e164 returning * into removed;
  if removed.id is null then
    raise exception 'number % does not belong to this business', p_e164;
  end if;
  update public.number_orders set status = 'released', updated_at = now()
    where organization_id = p_org and e164 = p_e164 and status = 'active';
  return to_jsonb(removed);
end $$;

revoke all on function public.release_main_number(uuid, text) from public, anon, authenticated;
grant execute on function public.release_main_number(uuid, text) to service_role;

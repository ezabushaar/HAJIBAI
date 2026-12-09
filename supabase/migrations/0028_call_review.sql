-- "Check this call": the receptionist marks a call the owner should look at (an upset caller,
-- a question it could not answer, a transfer that did not connect, or anything it was unsure of).
-- The owner reads it and marks it checked.
alter table calls
  add column if not exists review_reason text check (char_length(review_reason) <= 300),
  add column if not exists reviewed_at timestamptz;
create index if not exists calls_to_check on calls (organization_id, started_at desc)
  where review_reason is not null and reviewed_at is null;

-- Anyone in the organization may mark a call checked; browsers cannot update calls directly.
create or replace function public.mark_call_checked(p_call uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update calls set reviewed_at = now()
  where id = p_call and reviewed_at is null
    and organization_id in (select private.member_org_ids());
end $$;
revoke execute on function public.mark_call_checked(uuid) from public, anon;
grant execute on function public.mark_call_checked(uuid) to authenticated;

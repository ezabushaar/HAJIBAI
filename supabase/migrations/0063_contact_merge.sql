-- Merge contacts (design v6): one person who called from two numbers. Nothing is deleted. The
-- duplicate row points at the contact it was merged into, the list hides it, and the kept contact
-- shows calls, messages and notes from both numbers. Undo clears the pointer.
alter table callers
  add column if not exists merged_into uuid references callers(id) on delete set null,
  add column if not exists merged_at timestamptz,
  add column if not exists merged_by uuid;
alter table callers drop constraint if exists callers_not_merged_into_self;
alter table callers add constraint callers_not_merged_into_self check (merged_into is null or merged_into <> id);
create index if not exists callers_merged_into on callers (merged_into) where merged_into is not null;

-- Owners and admins merge p_dup into p_keep. Both must be in an organization the person runs, and
-- the same one. Contacts already merged into p_dup move to p_keep too, so there are never chains.
create or replace function public.merge_contacts(p_keep uuid, p_dup uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  if auth.uid() is null or p_keep is null or p_dup is null or p_keep = p_dup then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select organization_id into v_org from callers where id = p_keep and merged_into is null;
  if v_org is null or v_org not in (select private.admin_org_ids())
     or not exists (select 1 from callers where id = p_dup and organization_id = v_org) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update callers set merged_into = p_keep, merged_at = now(), merged_by = auth.uid()
    where organization_id = v_org and (id = p_dup or merged_into = p_dup);
end $$;

-- Splits one merged number back into its own contact.
create or replace function public.unmerge_contact(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_id is null
     or not exists (select 1 from callers where id = p_id and organization_id in (select private.admin_org_ids())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update callers set merged_into = null, merged_at = null, merged_by = null where id = p_id;
end $$;

revoke execute on function public.merge_contacts(uuid, uuid) from public, anon;
revoke execute on function public.unmerge_contact(uuid) from public, anon;
grant execute on function public.merge_contacts(uuid, uuid) to authenticated;
grant execute on function public.unmerge_contact(uuid) to authenticated;

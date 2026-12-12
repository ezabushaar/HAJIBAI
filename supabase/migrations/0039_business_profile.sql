-- The business behind an account, asked right after the email is confirmed: legal name, EIN,
-- owner and contact phone. The business address is kept as the main location in
-- emergency_locations (it also drives number suggestions and 911 registration).
-- Members can read it; only owners and admins change it.
create table if not exists business_profiles (
  organization_id uuid primary key references organizations(id) on delete cascade,
  legal_name text not null check (char_length(btrim(legal_name)) between 2 and 120),
  ein text not null check (ein ~ '^[0-9]{2}-[0-9]{7}$'),
  owner_name text not null check (char_length(btrim(owner_name)) between 2 and 80),
  contact_phone text not null check (contact_phone ~ '^\+1[2-9][0-9]{9}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table business_profiles enable row level security;
revoke all on business_profiles from anon, authenticated;
grant select, insert, update on business_profiles to authenticated;
drop policy if exists business_profiles_read on business_profiles;
create policy business_profiles_read on business_profiles for select to authenticated
  using (organization_id in (select private.member_org_ids()));
drop policy if exists business_profiles_write on business_profiles;
create policy business_profiles_write on business_profiles for insert to authenticated
  with check (organization_id in (select private.admin_org_ids()));
drop policy if exists business_profiles_update on business_profiles;
create policy business_profiles_update on business_profiles for update to authenticated
  using (organization_id in (select private.admin_org_ids()))
  with check (organization_id in (select private.admin_org_ids()));

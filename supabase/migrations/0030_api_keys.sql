-- API keys: let a business connect HAJIB to its own tools (Zapier, Make, its CRM, or an AI
-- assistant through MCP). Only a SHA-256 hash of each key is stored; the key itself is shown once.
create table if not exists api_keys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  prefix text not null check (prefix ~ '^hjb_[a-z0-9]{6}$'),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  can_write boolean not null default false, -- may mark messages done; reading is always allowed
  created_by uuid,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index if not exists api_keys_org on api_keys (organization_id) where revoked_at is null;

alter table api_keys enable row level security;
revoke all on api_keys from anon, authenticated;
-- Owners and admins see their keys, never the hash.
grant select (id, organization_id, name, prefix, can_write, created_by, created_at, last_used_at, revoked_at)
  on api_keys to authenticated;
create policy api_keys_admin_read on api_keys for select to authenticated
  using (organization_id in (select private.admin_org_ids()));
grant select, update on api_keys to service_role;

create or replace function public.create_api_key(p_org uuid, p_name text, p_prefix text, p_hash text, p_can_write boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or p_org is null or p_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if (select count(*) from api_keys where organization_id = p_org and revoked_at is null) >= 10 then
    raise exception 'at most 10 active keys' using errcode = '54000';
  end if;
  insert into api_keys (organization_id, name, prefix, key_hash, can_write, created_by)
    values (p_org, btrim(p_name), p_prefix, p_hash, coalesce(p_can_write, false), auth.uid())
    returning id into v_id;
  insert into audit_events (organization_id, actor_user_id, action, detail)
    values (p_org, auth.uid(), 'api_key.created', jsonb_build_object('key_id', v_id, 'prefix', p_prefix));
  return v_id;
end $$;

create or replace function public.revoke_api_key(p_key uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from api_keys where id = p_key;
  if auth.uid() is null or v_org is null or v_org not in (select private.admin_org_ids()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update api_keys set revoked_at = now() where id = p_key and revoked_at is null;
  insert into audit_events (organization_id, actor_user_id, action, detail)
    values (v_org, auth.uid(), 'api_key.revoked', jsonb_build_object('key_id', p_key));
end $$;

revoke execute on function public.create_api_key(uuid, text, text, text, boolean) from public, anon;
revoke execute on function public.revoke_api_key(uuid) from public, anon;
grant execute on function public.create_api_key(uuid, text, text, text, boolean) to authenticated;
grant execute on function public.revoke_api_key(uuid) to authenticated;

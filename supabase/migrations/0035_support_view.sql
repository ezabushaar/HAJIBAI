-- Staff can open a read-only view of a customer's settings. Each view is logged, and the
-- customer sees it in their own activity log as "Hajib staff viewed your settings".
create or replace function public.admin_log(p_org uuid, p_action text, p_detail jsonb, p_actor uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare v_note text := private.admin_reason(p_note);
begin
  if p_action is null or p_action not in (
    'admin.user_disabled', 'admin.user_enabled', 'admin.recovery_link_created',
    'admin.orgs_exported', 'admin.usage_exported', 'support.settings_viewed'
  ) then
    raise exception 'unknown action' using errcode = '22023';
  end if;
  if p_action = 'support.settings_viewed' and p_org is null then
    raise exception 'an organization is required' using errcode = '22023';
  end if;
  insert into audit_events (organization_id, actor_user_id, action, detail)
  values (p_org, p_actor, p_action, coalesce(p_detail, '{}'::jsonb) || jsonb_build_object('by', 'platform_admin', 'note', v_note));
end $$;
revoke execute on function public.admin_log(uuid, text, jsonb, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_log(uuid, text, jsonb, uuid, text) to service_role;

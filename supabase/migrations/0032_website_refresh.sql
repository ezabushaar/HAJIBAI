-- Website knowledge is read again once a week, so the receptionist does not keep quoting a page the
-- owner has since changed. Pieces whose text did not change stay approved; new or changed text
-- waits for the owner like any other piece. What changed is kept on the source for the owner to see.

alter table knowledge_sources add column if not exists auto_refresh boolean not null default true;
alter table knowledge_sources add column if not exists checked_at timestamptz;
alter table knowledge_sources add column if not exists last_change jsonb not null default '{}'::jsonb
  check (jsonb_typeof(last_change) = 'object');

-- Websites due for a weekly read: oldest first, only where the owner left it on and website
-- reading is not turned off for the organization. Server only.
create or replace function public.websites_due(p_limit integer)
returns table (id uuid, organization_id uuid, url text)
language sql stable security definer set search_path = public as $$
  select s.id, s.organization_id, s.url
  from knowledge_sources s
  where s.kind = 'website' and s.auto_refresh and s.url is not null
    and coalesce(s.checked_at, s.refreshed_at) < now() - interval '7 days'
    and not coalesce((select 'website_import' = any(f.disabled) from organization_features f where f.organization_id = s.organization_id), false)
    and not exists (select 1 from org_data_settings d where d.organization_id = s.organization_id and d.deletion_requested_at is not null)
  order by coalesce(s.checked_at, s.refreshed_at)
  limit least(greatest(coalesce(p_limit, 5), 1), 20)
$$;
revoke execute on function public.websites_due(integer) from public, anon, authenticated;
grant execute on function public.websites_due(integer) to service_role;

-- Store a fresh read of one website. Returns {added, removed}: pieces that are new or changed, and
-- approved pieces that are no longer on the site. Nothing is rewritten when nothing changed.
create or replace function public.refresh_website_source(p_source uuid, p_title text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_org uuid;
  v_old text[];
  v_new text[];
  v_added integer;
  v_removed integer;
  v_change jsonb;
  v_kept jsonb;
begin
  select organization_id into v_org from knowledge_sources where id = p_source and kind = 'website';
  if v_org is null then
    raise exception 'website source not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 120 then
    raise exception 'between 1 and 120 pieces are required' using errcode = '22023';
  end if;
  select coalesce(array_agg(answer), '{}') into v_old from knowledge_items where source_id = p_source;
  select coalesce(array_agg(e->>'body'), '{}') into v_new
    from jsonb_array_elements(p_items) e where char_length(btrim(coalesce(e->>'body', ''))) > 0;
  select count(*) into v_added from unnest(v_new) b where not (b = any(v_old));
  select count(*) into v_removed from knowledge_items
    where source_id = p_source and approved and not (answer = any(v_new));
  v_change := jsonb_build_object('added', v_added, 'removed', v_removed, 'at', now());

  if v_added = 0 and v_removed = 0 and cardinality(v_old) = cardinality(v_new) then
    update knowledge_sources set checked_at = now(), last_change = v_change where id = p_source;
    return v_change;
  end if;

  -- Approved text and who approved it, so unchanged pieces keep both.
  select coalesce(jsonb_object_agg(answer, coalesce(approved_by::text, '')), '{}') into v_kept
    from knowledge_items where source_id = p_source and approved;
  delete from knowledge_items where source_id = p_source;
  insert into knowledge_items
    (organization_id, source_id, category, question, answer, source, position, approved, approved_by)
  select v_org, p_source, 'page',
         left(coalesce(nullif(btrim(e.item->>'title'), ''), p_title), 300),
         e.item->>'body',
         left(coalesce(e.item->>'page_url', ''), 500),
         e.ord::integer,
         v_kept ? (e.item->>'body'),
         nullif(v_kept->>(e.item->>'body'), '')::uuid
  from jsonb_array_elements(p_items) with ordinality as e(item, ord)
  where char_length(btrim(coalesce(e.item->>'body', ''))) > 0;
  update knowledge_sources
    set title = left(coalesce(nullif(btrim(p_title), ''), title), 200), refreshed_at = now(), checked_at = now(), last_change = v_change,
        pages = (select count(distinct source) from knowledge_items where source_id = p_source)
    where id = p_source;
  return v_change;
end $$;
revoke execute on function public.refresh_website_source(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.refresh_website_source(uuid, text, jsonb) to service_role;

-- A site that could not be read this week is tried again next week, and the owner is told.
create or replace function public.website_check_failed(p_source uuid, p_problem text)
returns void language sql security definer set search_path = public as $$
  update knowledge_sources
    set checked_at = now(),
        last_change = jsonb_build_object('problem', left(coalesce(p_problem, 'unreachable'), 40), 'at', now())
    where id = p_source and kind = 'website'
$$;
revoke execute on function public.website_check_failed(uuid, text) from public, anon, authenticated;
grant execute on function public.website_check_failed(uuid, text) to service_role;

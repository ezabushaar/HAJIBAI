-- Knowledge: where it came from, what callers asked that had no answer, and the voice.
-- Additive. Nothing here lets the receptionist say something the owner did not approve:
-- pieces read from a website start unapproved, exactly like a hand-written answer.

-- 1. Sources: a website the owner asked us to read, or a note they pasted.
create table knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  kind text not null check (kind in ('website', 'note')),
  title text not null check (char_length(title) between 1 and 200),
  url text check (url is null or (char_length(url) <= 500 and url ~ '^https?://')),
  pages integer not null default 0,
  created_by uuid,
  created_at timestamptz not null default now(),
  refreshed_at timestamptz not null default now(),
  check ((kind = 'website') = (url is not null)),
  unique (id, organization_id)
);
create index on knowledge_sources (organization_id);
alter table knowledge_sources enable row level security;
grant select, insert, update, delete on knowledge_sources to authenticated;
create policy knowledge_sources_read on knowledge_sources for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy knowledge_sources_insert on knowledge_sources for insert to authenticated
  with check (organization_id in (select private.admin_org_ids()));
create policy knowledge_sources_update on knowledge_sources for update to authenticated
  using (organization_id in (select private.admin_org_ids()))
  with check (organization_id in (select private.admin_org_ids()));
create policy knowledge_sources_delete on knowledge_sources for delete to authenticated
  using (organization_id in (select private.admin_org_ids()));

-- 2. The pieces of a source are knowledge items: category 'page' (website) or 'note'.
--    The two-column reference makes it impossible to hang a piece on another organization's source.
alter table knowledge_items
  add column source_id uuid,
  add column position integer not null default 0,
  add constraint knowledge_items_category_check check (category in ('faq', 'schedule', 'page', 'note')),
  add constraint knowledge_items_size_check check (char_length(question) <= 300 and char_length(answer) <= 2000),
  add constraint knowledge_items_source_fk foreign key (source_id, organization_id)
    references knowledge_sources (id, organization_id) on delete cascade;
create index on knowledge_items (source_id);

-- Ceilings, so one account cannot fill the database or slow every call down.
create function private.knowledge_limits() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'knowledge_sources' then
    if (select count(*) from knowledge_sources where organization_id = new.organization_id) >= 10 then
      raise exception 'this organization already has 10 knowledge sources' using errcode = '23514';
    end if;
  elsif (select count(*) from knowledge_items where organization_id = new.organization_id) >= 500 then
    raise exception 'this organization already has 500 knowledge items' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger knowledge_sources_limit before insert on knowledge_sources
  for each row execute function private.knowledge_limits();
create trigger knowledge_items_limit before insert on knowledge_items
  for each row execute function private.knowledge_limits();

-- Save a source and its pieces in one step, so a failure never leaves half a website behind.
-- Runs with the caller's own access: row level security decides whether they may write for p_org.
-- Reading the same website again replaces its pieces. A piece whose text did not change keeps
-- its approval, anything new or changed waits for approval again.
create function public.save_knowledge_source(
  p_org uuid, p_kind text, p_title text, p_url text, p_items jsonb, p_approve boolean default false
) returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
  v_uid uuid := auth.uid();
  v_kept text[] := '{}';
begin
  if p_kind not in ('website', 'note') then
    raise exception 'unknown kind' using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 120 then
    raise exception 'between 1 and 120 pieces are required' using errcode = '22023';
  end if;
  if p_kind = 'website' then
    select id into v_id from knowledge_sources
      where organization_id = p_org and kind = 'website' and url = p_url;
  end if;
  if v_id is not null then
    select coalesce(array_agg(answer), '{}') into v_kept
      from knowledge_items where source_id = v_id and approved;
    delete from knowledge_items where source_id = v_id;
    update knowledge_sources set title = p_title, refreshed_at = now() where id = v_id;
  else
    insert into knowledge_sources (organization_id, kind, title, url, created_by)
      values (p_org, p_kind, p_title, case when p_kind = 'website' then p_url end, v_uid)
      returning id into v_id;
  end if;
  insert into knowledge_items
    (organization_id, source_id, category, question, answer, source, position, approved, approved_by)
  select p_org, v_id, case when p_kind = 'website' then 'page' else 'note' end,
         left(coalesce(nullif(btrim(e.item->>'title'), ''), p_title), 300),
         e.item->>'body',
         left(coalesce(e.item->>'page_url', ''), 500),
         e.ord::integer,
         (p_approve or (e.item->>'body') = any(v_kept)),
         case when p_approve or (e.item->>'body') = any(v_kept) then v_uid end
  from jsonb_array_elements(p_items) with ordinality as e(item, ord)
  where char_length(btrim(coalesce(e.item->>'body', ''))) > 0;
  update knowledge_sources
    set pages = (select count(distinct source) from knowledge_items where source_id = v_id)
    where id = v_id;
  return v_id;
end $$;
revoke execute on function public.save_knowledge_source(uuid, text, text, text, jsonb, boolean) from public, anon;
grant execute on function public.save_knowledge_source(uuid, text, text, text, jsonb, boolean) to authenticated;

-- 3. Questions the receptionist could not answer. The owner sees them and writes the answer once.
create table knowledge_gaps (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  question text not null check (char_length(question) between 2 and 200),
  norm text not null,
  times integer not null default 1,
  status text not null default 'open' check (status in ('open', 'answered', 'dismissed')),
  first_asked_at timestamptz not null default now(),
  last_asked_at timestamptz not null default now(),
  unique (organization_id, norm)
);
alter table knowledge_gaps enable row level security;
-- Browsers read, and may only move a question between open, answered and dismissed.
-- Rows are created by the voice agent, never from a browser.
grant select on knowledge_gaps to authenticated;
grant update (status) on knowledge_gaps to authenticated;
create policy knowledge_gaps_read on knowledge_gaps for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy knowledge_gaps_update on knowledge_gaps for update to authenticated
  using (organization_id in (select private.admin_org_ids()))
  with check (organization_id in (select private.admin_org_ids()));

-- Called by the voice agent when a search finds nothing. Counts repeats instead of piling them up.
-- A question the owner dismissed stays dismissed. One they answered opens again if it is still
-- not being found, because then the answer is not doing its job.
create function public.record_knowledge_gap(p_org uuid, p_question text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_question text := left(btrim(regexp_replace(coalesce(p_question, ''), '\s+', ' ', 'g')), 200);
  v_norm text := lower(v_question);
begin
  if char_length(v_question) < 2 then return; end if;
  if not exists (select 1 from organizations where id = p_org) then return; end if;
  if not exists (select 1 from knowledge_gaps where organization_id = p_org and norm = v_norm)
     and (select count(*) from knowledge_gaps where organization_id = p_org and status = 'open') >= 200 then
    return;
  end if;
  insert into knowledge_gaps (organization_id, question, norm) values (p_org, v_question, v_norm)
  on conflict (organization_id, norm) do update
    set times = knowledge_gaps.times + 1,
        last_asked_at = now(),
        status = case when knowledge_gaps.status = 'dismissed' then 'dismissed' else 'open' end;
end $$;
revoke execute on function public.record_knowledge_gap(uuid, text) from public, anon, authenticated;
grant execute on function public.record_knowledge_gap(uuid, text) to service_role;

-- 4. The voice, and a short description of the business in the owner's own words.
--    The voice is stored as a short name. The list of real voices lives in the code, so nothing
--    typed into this column can point the receptionist at an arbitrary model.
alter table receptionist_configs
  add column voice text not null default 'jacqueline' check (voice ~ '^[a-z0-9_]{2,30}$'),
  add column about text not null default '' check (char_length(about) <= 1200);

-- 5. Reading a website costs time and someone else's bandwidth, so it gets its own limit.
create or replace function public.rate_limit_hit(p_action text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_max integer;
  v_window integer;
  v_start timestamptz;
  v_bucket text;
  v_hits integer;
begin
  if v_uid is null then return false; end if;
  case p_action
    when 'number_search' then v_max := 30; v_window := 600;
    when 'number_purchase' then v_max := 5; v_window := 3600;
    when 'checkout' then v_max := 10; v_window := 3600;
    when 'site_read' then v_max := 12; v_window := 3600;
    else return false;
  end case;
  v_start := to_timestamp(floor(extract(epoch from now()) / v_window) * v_window);
  v_bucket := p_action || ':' || v_uid::text;
  delete from rate_limits where bucket = v_bucket and window_start < v_start;
  insert into rate_limits (bucket, window_start) values (v_bucket, v_start)
    on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1
    returning hits into v_hits;
  return v_hits <= v_max;
end $$;

-- New tables follow the same rule as the old ones: nobody keeps truncate, references or trigger.
revoke truncate, references, trigger on knowledge_sources, knowledge_gaps from anon, authenticated, service_role;

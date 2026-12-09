-- Tags on contacts, and indexes for the contact page and the filters on the calls page.

-- Up to 10 tags of up to 30 characters, lower case, no blanks. Owners and admins edit them like
-- names and notes; members only read them.
create or replace function private.tags_ok(p_tags text[]) returns boolean
language sql immutable as $$
  select cardinality(p_tags) <= 10
     and not exists (select 1 from unnest(p_tags) t where t is null or char_length(t) not between 1 and 30 or t <> lower(btrim(t)))
$$;

alter table callers add column if not exists tags text[] not null default '{}';
alter table callers drop constraint if exists callers_tags_check;
alter table callers add constraint callers_tags_check check (private.tags_ok(tags));
grant update (tags) on callers to authenticated;

-- Contact page: every call from one number, newest first.
create index if not exists calls_org_caller_time on calls (organization_id, caller_e164, started_at desc);
-- Contact page: messages that left this number to call back.
create index if not exists messages_org_phone on messages (organization_id, callback_phone, created_at desc);
-- Calls page filtered by a tag.
create index if not exists calls_tags on calls using gin (tags);

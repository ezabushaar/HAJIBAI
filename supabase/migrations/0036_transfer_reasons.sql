-- Transfer by reason: each person can say what calls they take, one person can be the default
-- when nothing matches, and the receptionist can ask what a call is about before connecting.
alter table contacts
  add column if not exists handles text not null default '' check (char_length(handles) <= 200),
  add column if not exists is_default boolean not null default false;

-- At most one default person per business.
create unique index if not exists contacts_one_default on contacts (organization_id) where is_default;

alter table receptionist_configs
  add column if not exists ask_reason_first boolean not null default true;

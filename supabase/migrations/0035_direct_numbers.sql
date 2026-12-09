-- A business can have its main number plus direct numbers for its staff, each bought from the
-- dashboard. Still only one purchase in flight at a time per business, and one main number.
alter table number_orders
  add column if not exists kind text not null default 'main' check (kind in ('main', 'direct')),
  add column if not exists for_user uuid;

drop index if exists number_orders_one_live;
create unique index if not exists number_orders_one_open on number_orders (organization_id)
  where status in ('pending', 'purchased');
create unique index if not exists number_orders_one_main on number_orders (organization_id)
  where status = 'active' and kind = 'main';

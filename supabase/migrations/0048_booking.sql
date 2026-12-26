-- Appointment booking: the receptionist finds a free time in the business's own calendar
-- (Google or Microsoft), books it, and the booking is kept here too.

-- One connected calendar per organization. The refresh token is encrypted by the website before
-- it is stored, and no signed-in user can read this table: only the server (service role).
create table if not exists calendar_connections (
  organization_id uuid primary key references organizations(id) on delete cascade,
  provider text not null check (provider in ('google', 'microsoft')),
  account_email text not null default '',
  calendar_id text not null default 'primary',
  refresh_token_enc text not null,
  connected_by uuid,
  connected_at timestamptz not null default now(),
  last_error text
);
alter table calendar_connections enable row level security;
-- No policies: browsers never see tokens. The page shows the connection through a server query.

-- What can be booked: a name the caller says, how long it takes, an optional price line.
create table if not exists booking_services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  minutes smallint not null check (minutes between 5 and 480),
  price_note text not null default '' check (length(price_note) <= 80),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists booking_services_org on booking_services(organization_id);
alter table booking_services enable row level security;
create policy booking_services_read on booking_services for select to authenticated
  using (organization_id in (select private.member_org_ids()));
create policy booking_services_write on booking_services for all to authenticated
  using (organization_id in (select private.admin_org_ids()))
  with check (organization_id in (select private.admin_org_ids()));

-- Every booking the receptionist made, so owners see them even without opening their calendar.
create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  call_id uuid,
  service_id uuid references booking_services(id) on delete set null,
  service_name text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  caller_name text not null default '',
  caller_phone text not null default '',
  notes text not null default '',
  provider_event_id text,
  status text not null default 'booked' check (status in ('booked', 'cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists bookings_org_start on bookings(organization_id, starts_at desc);
alter table bookings enable row level security;
create policy bookings_read on bookings for select to authenticated
  using (organization_id in (select private.member_org_ids()));

-- Booking rules, on the receptionist's settings. Off until the owner connects a calendar and turns it on.
alter table receptionist_configs
  add column if not exists booking_enabled boolean not null default false,
  add column if not exists booking_hours_label text,
  add column if not exists booking_buffer_minutes smallint not null default 0 check (booking_buffer_minutes between 0 and 120),
  add column if not exists booking_notice_hours smallint not null default 2 check (booking_notice_hours between 0 and 168),
  add column if not exists booking_days_ahead smallint not null default 30 check (booking_days_ahead between 1 and 180);

-- What the site set up in Stripe by itself: the webhook endpoint and its signing secret, one row
-- per key mode (test, live). Read and written only with the service role key: row level security
-- is on with no policies, and the signed-in roles have no grants.
create table if not exists stripe_setup (
  mode text primary key check (mode in ('test', 'live')),
  webhook_endpoint_id text,
  webhook_secret text,
  updated_at timestamptz not null default now()
);
alter table stripe_setup enable row level security;
revoke all on stripe_setup from anon, authenticated;

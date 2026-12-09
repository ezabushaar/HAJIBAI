-- Free trial: every new organization starts on a trial with a date and a call allowance.
-- Owners cannot change these (billing_accounts is server-only for writes).

alter table billing_accounts drop constraint if exists billing_accounts_plan_check;
alter table billing_accounts add constraint billing_accounts_plan_check
  check (plan in ('pilot', 'standard', 'trial'));

alter table billing_accounts
  add column if not exists trial_ends_at timestamptz,
  add column if not exists trial_call_limit integer not null default 50
    check (trial_call_limit between 0 and 10000);

alter table billing_accounts alter column plan set default 'trial';
alter table billing_accounts alter column trial_ends_at set default (now() + interval '14 days');

-- Organizations that signed up before trials existed and never paid get a fresh trial.
update billing_accounts
   set plan = 'trial', trial_ends_at = now() + interval '14 days'
 where plan = 'standard' and status = 'none' and stripe_subscription_id is null;

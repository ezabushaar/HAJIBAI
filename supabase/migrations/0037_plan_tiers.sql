-- Plan tiers: Starter, Growth and Pro, with included minutes for each (calls in and out together).
-- Prices live in Stripe and in apps/dashboard/lib/core/plans.ts; the database only needs the plan
-- name and its minutes for the usage cap. Existing plans (trial, pilot, standard) stay valid.
alter table billing_accounts drop constraint if exists billing_accounts_plan_check;
alter table billing_accounts add constraint billing_accounts_plan_check
  check (plan in ('pilot', 'standard', 'trial', 'starter', 'growth', 'pro'));

alter table usage_allowances drop constraint if exists usage_allowances_plan_check;
alter table usage_allowances add constraint usage_allowances_plan_check
  check (plan in ('pilot', 'standard', 'trial', 'starter', 'growth', 'pro'));

insert into usage_allowances (plan, included_minutes) values
  ('starter', 100), ('growth', 300), ('pro', 600)
on conflict (plan) do update set included_minutes = excluded.included_minutes, updated_at = now();

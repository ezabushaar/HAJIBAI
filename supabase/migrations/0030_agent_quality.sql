-- Voice agent quality: how long callers wait for a reply, the owner's own
-- words for speech recognition, and a check on the language choice.

-- 1. Typical wait for a reply on a call, in milliseconds: from the caller stopping to the first word
--    back. Written by the agent at the end of the call. Null for calls from before this existed.
alter table calls add column if not exists reply_ms integer
  check (reply_ms is null or reply_ms between 0 and 600000);

-- 2. Upset callers use the complaint tag from migration 0013, so the call tags stay as they are.

-- 3. Product names, staff names and other words callers say that speech recognition should expect.
alter table receptionist_configs add column if not exists vocabulary text not null default ''
  check (char_length(vocabulary) <= 1000);

-- 4. The receptionist speaks English, Arabic, or both (following the caller).
alter table receptionist_configs drop constraint if exists receptionist_configs_languages_check;
alter table receptionist_configs add constraint receptionist_configs_languages_check
  check (cardinality(languages) between 1 and 2 and languages <@ array['en', 'ar']::text[]);


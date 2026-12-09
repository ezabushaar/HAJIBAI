-- Voice agent quality: how long callers wait for a reply, an "upset" call tag, the owner's own
-- words for speech recognition, and a check on the language choice.

-- 1. Typical wait for a reply on a call, in milliseconds: from the caller stopping to the first word
--    back. Written by the agent at the end of the call. Null for calls from before this existed.
alter table calls add column if not exists reply_ms integer
  check (reply_ms is null or reply_ms between 0 and 600000);

-- 2. Calls can be tagged upset as well as urgent. The agent marks them from the caller's own words.
alter table calls drop constraint if exists calls_tags_check;
alter table calls add constraint calls_tags_check
  check (tags <@ array['new_lead', 'existing_customer', 'urgent', 'upset', 'spam', 'wrong_number']::text[]);

-- 3. Product names, staff names and other words callers say that speech recognition should expect.
alter table receptionist_configs add column if not exists vocabulary text not null default ''
  check (char_length(vocabulary) <= 1000);

-- 4. The receptionist speaks English, Arabic, or both (following the caller).
alter table receptionist_configs drop constraint if exists receptionist_configs_languages_check;
alter table receptionist_configs add constraint receptionist_configs_languages_check
  check (cardinality(languages) between 1 and 2 and languages <@ array['en', 'ar']::text[]);


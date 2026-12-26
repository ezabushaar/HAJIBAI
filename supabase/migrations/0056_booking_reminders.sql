-- A reminder text the day before each booked appointment, when the business texts callers.
alter table bookings add column if not exists reminded_at timestamptz;
alter table caller_texts drop constraint if exists caller_texts_kind_check;
alter table caller_texts add constraint caller_texts_kind_check check (kind in ('booking', 'address', 'link', 'reminder'));

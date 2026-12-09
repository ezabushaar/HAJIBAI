-- How the receptionist talks: a persona, a speaking speed and the owner's own example lines.
alter table receptionist_configs
  add column if not exists persona text not null default 'front_desk'
    check (persona in ('front_desk', 'sales', 'masjid')),
  add column if not exists speaking_speed text not null default 'normal'
    check (speaking_speed in ('slow', 'normal', 'fast')),
  add column if not exists style_examples text not null default ''
    check (char_length(style_examples) <= 1500);

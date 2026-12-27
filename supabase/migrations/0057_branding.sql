-- White label for agencies: a business (or agency) that runs several locations can show its own
-- name and color in the dashboard instead of HAJIB.AI, for everyone in its locations. Set on the
-- group's first location; empty means the HAJIB brand.
alter table organizations
  add column if not exists brand_name text check (brand_name is null or char_length(brand_name) between 2 and 40),
  add column if not exists brand_color text check (brand_color is null or brand_color ~ '^#[0-9a-fA-F]{6}$');

# Teaching the Brothers Wholesale receptionist

Everything here was read from brotherswholesalers.com on December 10, 2026: the home page, the
registration page, the public brand list and the product sitemap. Prices are not included: the site
shows them only to approved accounts, and the receptionist never quotes them.

- `brothers-knowledge.md`: every piece the receptionist will know, to read before running the SQL.
- `teach-brothers.sql`: run once in the Supabase SQL editor. It adds one note,
  "brotherswholesalers.com (read December 10, 2026)", with 433 approved pieces (45 business facts
  and category answers, then the products grouped by brand).

Safe to run: it stops and changes nothing if it does not find exactly one organization whose name
starts with "Brothers", if the note is already there, or if the business would pass its limit of
500 knowledge pieces. Undo: on the Knowledge page, under Notes, press "Remove note".

Not on the website, so not taught: opening hours, delivery days and routes, chain accounts, and
anything about prices or stock.

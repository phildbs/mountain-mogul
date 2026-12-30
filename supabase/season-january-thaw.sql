-- Season 1, January Thaw (SEASONS_PLAN.md). NOT RUN YET: run it before the season opens, once Phil has confirmed the dates.
-- Additive: one new row. The game has the same numbers in SEASONS (index.html); change both together, before it opens.
insert into public.seasons (id, name, seed, rules, years, opens_at, locks_at, closes_at)
values ('january-thaw', 'January Thaw', 20270108, 2, 3, '2027-01-08 23:00+00', '2027-02-07 23:00+00', '2027-02-12 23:00+00')
on conflict (id) do nothing;

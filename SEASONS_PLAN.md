# Seasons

## Season 1: January Thaw (planned with Phil, Dec 28, 2026)

Decided by Phil: opens **January 8, 2027** (not Jan 1); a **blank, large mountain** (not a run-down resort); **scoring as in
First Tracks** (profit × happiness, three winters); the name **January Thaw**, with a decent first winter, then warm and harsh, icy ones; a **blue
from the summit and a smaller summit for the greens**. First Tracks was the season beta's name only.

Built on `claude/clever-shannon-jy58eh` (not published):
- **Goliath** (`MOUNTAINS.goliath`, `GOL`): the game's first own Large map (`BIG_MTS`), about 2,500 ft to the crest and 2,090 to the shoulder where the long blue starts. David, the small summit, and
  its green are on the starting land, and so is a tarn on the stream, a snowmaking pond with one pump (Phil, Dec 28); Goliath's summit and the west peak are to buy. Season-only, like Birch Hollow.
  Its crest (`GOL.crest`, Phil, Dec 30) stands above a ring of drifting cloud (`clouds`, `driftClouds`), which clears while you build or zoom in, and glows at sunrise and dusk.
  Tried and dropped the same day: a glacier (Phil didn't like the look), and a sharp horn ("not so pointy").
- **`SEASONS['january-thaw']`**: `rules: 2`, `tag` (the badge), and `winters`: each year's own weather (`wxOf`) and a thaw on
  set January dates (`thawDay`). In order: a good one to build in and get snowmaking ready (Phil, Dec 28), then the warm one, then the
  harsh one with the wind and the ice.
- Try it: `?seasonTry=january-thaw` (saved on that device only). `SEASON_NOW` is still `first-tracks`. Scenario 362.

Phil, Dec 30: **30 days to play, still three winters** (players said First Tracks' 15 days were too short). This replaces his Dec 28
wish to fit it all within January with Season 2 on Feb 1. Opens Fri Jan 8 6 PM Eastern; saves count until Sun Feb 7 6 PM Eastern.
Set by Claude, for Phil to confirm: voting until Fri Feb 12 6 PM Eastern (so Thursday and Friday, when far more people play than at
weekends, are voting days), then results. **Season 2 starts Monday, February 15** (Phil, Dec 30), so its mountain and theme are
needed by the end of January.

Still to do before it opens:
1. Phone speed on Goliath (Phil). Balance was played by scripted players on Dec 28 (simple ones: First Tracks' real first winters
   had a median of 9,237 points, theirs 500 to 6,800):
   - Three winters, four kinds of player: all finished, none in the red for a winter. One that borrowed all it could and kept no
     cash was foreclosed before Year 2. Starting money stays $2.4M.
   - The same resort (14 trails, 4 lifts) in the warm winter: $4.4M profit with guns on every trail, $2.3M without; the guns and pumps
     cost $1.7M. Halving that winter's snow made both poorer and the guns worth less, so it stays as it is.
   - Guns bought early in the good winter earn nothing yet: lifts and parking first, guns before Year 2, came out ahead.
   - Goliath's summit with the blue: about $1.9M of land and a $0.8M to $1.5M lift, a goal for Year 2.
2. ~~Challenges with a choice~~ Built Dec 30 (see below); Phil to try `?thawDemo=1`.
3. The season row in the database: `supabase/season-january-thaw.sql` (not run). Then switch `SEASON_NOW`, keeping First Tracks'
   results and gallery reachable (the title shows one season at a time).
4. CHANGES, guide.html, and the Jan 1 First Tracks results with a word about this one.

The challenges (Phil's ideas, Dec 29; built Dec 30). Same dates for everyone, from `winters` in `SEASONS`; `state.sch` is saved.
- **A broken part**, Year 1, Wed Feb 10 (day 71), moved from Year 2 on Dec 30 as only 13 of First Tracks' 193 entries finished a
  second winter. By ship it arrives after Presidents' Day weekend, by road that Saturday, by air at once: the busiest chairlift's bearing cracks, and the factory is across the world. Run it
  slowly for eight days (wear adds to the bill), stop it, or rush the part: three days by road for anyone, or flown in by
  helicopter and fitted that night with a helipad. Rushing isn't for heliports only: a pad costs $380k, and few would have one.
- **A thaw forecast**, four days before every January thaw, with how many trails are at risk: stockpile snow (melts a third
  slower), sell thaw tickets (20% off, and guests mind the slush less), or ride it out.
- Nothing waits for an answer: until one is picked the lift runs slowly, and a thaw is ridden out.
- Measured on one 14-trail, 4-lift resort, one run each, so within about $50k. The part, over 11 days: slowly cost about $95k, stopping $150k,
  rushing by road $95k. The Year 2 thaw, with guns: riding it out $804k, tickets $768k, stockpiling $741k (since made about $28k
  cheaper); without guns: $689k, $775k and $1,054k.

Two mountains and a vote (Phil, Dec 30). Players vote on the map in the week before: Goliath, or **Horseshoe Basin** (built Dec 30),
and the other may come back in a later season (not promised to players: Phil, Dec 30). Same winters, dates and challenges on either.
- Horseshoe Basin: Large, 1,790 feet, a rim of lower peaks round a valley with a lake. A green runs round the whole west rim: 862
  feet of it on the starting land, 1,404 from the summit (land to buy). Blues and blacks drop inside; the Anvil, the highest peak, is
  a double black. One road, to the base: a second base by the lake takes a road of the player's own (Phil, Dec 30).
- Its scenery is its own (`buildScenery`): falls that freeze, thin in a thaw and run in summer, and a wooded island. Loose crags on
  the cliffs were tried and dropped (Phil, Dec 30); the rock is painted in broken bands with snowy ledges (`ledges`). The lake is the snowmaking water, one pump to start, and can't be filled in.
- Dates (Eastern): Phil has approved it by Sun Jan 3; voting from when 5.9.0 is published (Phil, Dec 30; it was Mon Jan 4) to Thu Jan 7, 6 PM; the season opens Fri Jan 8, 6 PM on the
  winner. Not ready in time: no vote, Goliath, and Horseshoe Basin waits for Season 2.
- The vote (built Dec 30, `MAP_VOTE`, scenario 380): a card on the title, on top until you've voted, with both pictures and a look round
  each in 3D (`?tour=`). It's open as soon as it's published, and closes by itself (Thu Jan 7 6 PM Eastern). **No SQL:** votes go in the retired
  roadmap's table, `roadmap_votes`, under the idea `s1-mountain` (1 Goliath, -1 Horseshoe Basin), one a player, guests too. The server
  doesn't close it, so count at the close (or read it on the stats page's Seasons tab, once `supabase/season-stats.sql` is run):
  `select v.vote, coalesce(u.is_anonymous, false) guest, count(*) from roadmap_votes v join auth.users u on u.id = v.user_id where v.idea = 's1-mountain' and v.created_at < '2027-01-07 23:00+00' group by 1, 2;`
  Then set `MAP_VOTE.won` and `SEASONS['january-thaw'].mt` to the winner, and `SEASON_NOW` for the opening. Needs Phil's "Publish" twice: now, and Jan 7 or 8.

Difficulty check (Dec 30, simulated players, three winters, the same lift-finder on both; three games each, average total score):
- New (no guns): Goliath 14,800, Horseshoe 18,400. Casual: 18,400 and 22,300. Typical: 32,600 and 36,400. Strong, one game, two winters
  only: 25,100 and 31,100. Horseshoe won 7 of 9 match-ups, so "Harder" and "Friendlier" stand, but it's a lean of 10 to 25%, and one game to
  the next varies more than that (typical on Goliath: 21,400 to 43,700).
- Cash, prices and winters match, so it's the ground: 54% of Goliath's runs come out black or double, 41% of Horseshoe's. Nobody went broke.
  Without guns the warm winter shut either mountain for about three weeks (one game: a day); with guns, three days at most.
- Four typical games (Goliath 1 and 3, Horseshoe 2 and 3) are replays: in the two on Goliath the player had boxed in its first car park
  and never added one. The two on Horseshoe had scored higher before the replay (48,000 and 51,400; then 35,700 and 42,100).

Opening day, checked end to end (Dec 30): a simulated player went from the title to the results on each mountain, three winters with reloads
part-way (mid-day, in summer, at a winter report), and every save was replayed through the real season rules with January Thaw's row in place.
Fixed on the way: each season has its own standings and gallery lists (`standOf`, `galOf`; `STAND` and `GAL` are the current one's), so a First Tracks
resort keeps its own results; the title links to past results; the stats page follows the newest season. Scenarios 382 and 383. The vote card pushed Play off laptop and
phone screens, so it's a slim row there that opens the card in a window (`mvShort`; the full card shows on screens over 1,120px tall). In tests, `d.seasonNow` picks the season.
To open: run `supabase/season-january-thaw.sql`, set `MAP_VOTE.won`, `SEASONS['january-thaw'].mt` and `SEASON_NOW`, add CHANGES, and bring the Seasons part of
`guide.html` up to date (it still describes First Tracks). `prize` is unset: January Thaw has no prize unless Phil picks one.

First Tracks feedback (forum, Dec 30): too short, a month asked for, not finished Year 2 (thread 74); guests should count in the points
(73; Phil: "should be incorporated somehow"); losing money every day at the start (30). Numbers that day: 193 entries, 104 still
at opening day or before, 31 finished Year 1, 13 Year 2, 5 all three; of the 122 who joined in the first five days, 4 finished.
Phil told players January Thaw will be longer: now 30 days, against 15.

Why shorter first steps matter: on Dec 28, 100 of First Tracks' 186 entries were still on opening day, 31 had finished a winter, 2 all three.

## The beta: First Tracks

Claude, Dec 14, 2026. Builds on Phil's brief (Dec 14) and the feasibility review that followed it. Branch
`claude/focused-volta-o5qhl5`.

## Decided

- **Three in-game years.** An entry's score is its Year 1, 2 and 3 winters, all played on identical weather. After
  Year 3 the score is locked; the owner can keep building (for People's Choice) but nothing more counts.
- **Restart loses everything.** An entrant can start over at any time before the cutoff. The new run replaces the old
  one completely (no best of several runs), from Year 1 day one, with the same weather as everyone else.
- Play stays asynchronous. King of the Mountain stays retired.

- **A new mountain for the season, later** (Phil, Dec 14): built once the rest of Seasons is in. Juniper stands in
  (`SEASONS[id].mt`); a custom mountain id goes there, and its scenario can set the starting money.

## Still to confirm (Phil); built with these for now

1. **Opening date:** Dec 17 00:00 UTC, lock Dec 30, results Jan 1 (`SEASONS` in index.html and the `seasons` row).
2. **Happiness range:** ×0.6 at 40 or less, ×1 at 65, ×1.3 at 85 or more (a starter resort's first winter averaged 63).
3. **Guests can enter** (81% of resorts saved in the last 30 days are guests'; signing in later keeps the same account
   and resort). Only signed-in players will vote.

## Rules to publish on opening day

- One entry per account, in its own season slot (does not use one of the five).
- Everyone starts with the same mountain, money, reputation and rules, and gets the same weather, the same daily
  crowd swing and the same summer weather and booking offers on the same year and date. How many guests actually
  come still depends on prices, open terrain, reputation and everything you build.
- **Winter score** = that winter's profit × happiness factor. The factor rises to ×1.3 when guests are very happy and
  falls to ×0.6 when they're unhappy (exact satisfaction points to set). A loss counts in full, never multiplied.
- **Season score** = Year 1 + Year 2 + Year 3 winter scores. Standings show the score so far with progress
  ("Year 2 · Jan 14").
- Ties: whoever reached the score first (server time of the save).
- Only progress saved online before the cutoff counts. The season card shows the last online save.
- To place: a public resort with at least one finished winter. Others are listed as "Took part". No photo: still
  placed, just not in the People's Choice gallery.
- Bankrupt: the score so far stands, or restart (above).

Why three fixed years instead of a rolling average: a rolling average compares different weather years (one player's
Years 3–5 against another's 28–30), rewards stopping after a lucky winter and rewards running the clock. Live numbers
(resorts saved in the last 30 days): median player in season 1, 90th percentile season 2, 99th season 5, so few will
play past three anyway. To check before opening: the real time of one winter on Skip + Auto on a starter and a big
resort, so three winters fit comfortably in the window for a late entrant.

## Opening day (must be live before players start)

Status Dec 14: items 1–6 are built on the branch (tests 306, 307, `tests/sql/seasons.sql`). `supabase/seasons.sql` is
on the live database (all of it, gallery and votes included, Dec 14). People's Choice, results and the copy to an ordinary
slot are built too (test 308). First Tracks is on Birch Hollow (`MOUNTAINS.birch`, Dec 14), a Maple Notch-like hill made for it: flat summit, green east ridge (`BIRCH.east`), ledgy west spur; season-only for now (`season: true` keeps it out of the new-mountain list and the boards' menu). Still to come: a Hall of Fame across seasons.

1. **Same randomness by date.** Done on this branch: `SEASONS`, `seasonRoll(d, salt)`; `genDay`/`nextPattern`, the daily
   crowd swing in `demandForDay` and `summerDemand`, `summerWx` and summer booking offers draw from the season's seed,
   the year and the date. Ordinary resorts keep `Math.random`. Saved as `state.cmp` (`{ id, run }`). Test:
   `306-season-weather`.
2. **The season slot.** A slot with `season: <id>` beside the five, in local and cloud saves. Join creates it; another
   device resumes it. Save to a file / Load a file here / copy are off for it. In-game "Season N" reads "Year N".
3. **Restart.** Wipes the slot to a fresh Year 1 and bumps `run`.
4. **Server (additive SQL, `supabase/seasons.sql`).**
   - `seasons` table: id, name, seed, rules version, years, opens_at, locks_at, closes_at.
   - `mountains.season` column (null for ordinary resorts). `mountains_limit` counts only rows without one, plus one
     entry per account per season.
   - A trigger on season rows refuses: writes after `locks_at` (server clock); a save whose clock (run, year, day) goes
     backwards unless `run` went up (blocks rewinding through files or an old device); a wrong seed or rules version.
     No scheduled job needed (the database has no pg_cron), the trigger checks the time itself.
   - `season_standings(id)`: ranks from the summaries.
5. **Entry card on the title.** Featured mountain, countdown, Enter Season / Continue, rank.
6. **Season panel in the game.** The rules above, what counts so far, last online save, the cutoff.

## Before the lock (Dec 30)

- Standings with nearby rivals and Visit from the row.
- Done: photo framing for the gallery (day, dusk or night) and a short note (`pcStart`/`pcTake`, `season_gallery`).
- Done: People's Choice: `season_votes` (season, voter, entry), three each, different resorts, no self-votes, signed-in
  only, open only between lock and close; random gallery order, no totals or names while voting.

## After the close (Jan 1)

- Done: results in the gallery (season winners, People's Choice places). To do: a Hall of Fame across seasons. Season rows stay as the frozen versions (the lock trigger keeps them read-only).
- Done (as "Copy to your mountains", from the voting phase on): Transfer to My Mountains copies the frozen save into a new ordinary resort (needs a free slot of the five).
- Before announcing: open the top ten and check them by hand. The game runs in the browser, so the server can check
  time, progress that only moves forward, one entry each and rough limits, not the simulation itself.

## Tests to add

- Restart, join on a second device, file load refused on the season slot, five slots full and still able to enter.
- Lock: an upload after `locks_at` refused, an offline player's last save before it kept, a late vote refused, an
  ordinary save after transfer leaving the Hall of Fame copy unchanged.

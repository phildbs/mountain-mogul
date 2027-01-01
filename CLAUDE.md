# Mountain Mogul: working rules

A browser ski-resort tycoon by Phil (MossQuake). Live at mtmogul.com, served by GitHub Pages from `main`.
These rules apply to every AI assistant working here (Claude only, since Dec 3, 2026). The long version, with the
release checklist and shared notes, is `AI_HANDOFF.md`. Read it at the start of a session.

## The project
- `index.html`: the whole game in one file (about 18,000 lines, three.js, no build step). `CHANGES` near the
  end is the player-facing changelog.
- `guide.html` (how-to), `updates.html` (every update, built from `CHANGES`), `stats.html` (owner-only dashboard), `privacy.html`. `blog.html` (Dec 13, 2026) and `roadmap.html` are retired: they only send old links into the game (the Dev blog is a forum category now).
- `supabase/*.sql`: database functions and tables (project `iwhhoneaxmeiktqzwxjs`); the `match*` files are for King of the
  Mountain, retired on Nov 30, 2026 (its tables stay). `tests/`: Playwright scenarios.
- `STYLE_GUIDE.md`: colours, fonts, icons, 3D art and writing style. `RELEASING.md`: rollback and release details.
- `GOOGLE_PLAY.md`: the Android app on Google Play (internal testing) and what is left before a public release.

## How Phil works
- **Branch, preview, wait.** Work on a branch, push it, and send a preview link:
  `https://raw.githack.com/phildbs/mountain-mogul/<full-commit-sha>/index.html`.
  Say to play as a guest and not sign in: previews keep separate saves, but feedback and votes go to the live database.
  A link is preferred over lots of screenshots.
  For summer changes (live for everyone since 4.0, Nov 10, 2026), add `?summerDemo=1`: it opens a starter resort already
  in summer, with buttons to jump to any part of the summer, change the weather and play a day, and never saves.
  `?summer=0` turns summer off in a normal game.
  For ski school changes, `?schoolDemo=1` opens a starter resort at 9:05 with a learning area, carpet, school and blue run,
  classes and private lessons already out, decor on the learning area, buttons to follow one and to switch lesson lanes
  and Lessons only; it never saves.
  For snowmaking changes, `?snowDemo=1` opens a starter resort on bare ground in late November with more guns than water, a
  pond, a compressor and sled guns, and buttons to pick the night's weather and make snow; it never saves.
  For tubing changes, `?tubeDemo=1` opens a starter resort at 1 pm on a Saturday with a busy eight-lane hill, and buttons to follow a
  tuber, jump to dusk, change the tube colours and place another; it never saves.
  For crowd size changes, `?crowdDemo=1` opens a 26-lift resort at its busiest with 6,500 or 8,000 guests, and shows how smoothly the
  device runs it; it never saves.
  For new lifts and how lifts look, `?liftDemo=gon12` (or `tri`, `single`, any chairlift, `tram`; `=1` for the eight-pack) opens a starter resort
  with that lift running, and buttons to see it as any other, its stations, towers and line,
  change the station style and build one on a steep slope; it never saves. After changing how a lift looks, run
  `node tools/lift-pics.mjs` to retake the lift menu's pictures.
  For lifts that turn, `?turnDemo=1` opens a starter resort at 10:00 with an express quad that turns at its mid-station, and buttons to
  ride round the turn, see its lift line, see it as other lifts (for the chairs and cabins), bend it and place another; it never saves.
  For helipad and VIP changes, `?heliDemo=1` opens a starter resort with a heliport and a VIP coming in to land, and buttons to land the
  next VIP or any helicopter, follow the VIP, book a private lift, fly an injured guest out, jump to dusk, see the ice rink and place another; it never saves.
  For January Thaw's challenges, `?thawDemo=1` opens a starter resort on Goliath late in the first winter, the morning a lift's part breaks,
  with buttons to see that again, fly the part in, see the thaw forecast and play to the next morning; it never saves.
  January Thaw itself, before it opens: `?seasonTry=january-thaw` (on Goliath), or add `&seasonMt=horseshoe` for Horseshoe Basin, the other
  mountain in the season's map vote; its resort saves on that device only.
  For the vote on Season 1's mountain, `?mapVoteDemo=1` shows its card on the title with made-up totals (`=closed`: once it's over), and
  `?tour=goliath` or `?tour=horseshoe` looks round a mountain on its own; votes go nowhere and nothing saves.
  For two-way lifts, `?twoDemo=1` opens a starter resort at 9:30 with a level two-way express quad along the base to a second lift, and
  buttons to follow a rider each way and place another; it never saves.
  For night lighting, `?nightDemo=1` opens a starter resort at 5:30 pm with every trail lit and night skiing running, and buttons to see it
  whole, up close or following a skier; it never saves.
  For path changes (hiking, cross-country skiing, snowshoeing), `?pathDemo=1` opens a starter resort on a Saturday with four paths,
  a Nordic center, viewpoints and a shelter, and buttons for winter and summer, to follow a skier, snowshoer, hiker or the track groomer,
  finish the day for its report, build more and load a 26-lift resort; it never saves.
  For My creations and updates to shared mountains, `?creationsDemo=1` opens My creations with made-up mountains: rename, describe, hide, edit
  the land, share an update and pick a picture, all kept in that tab; the server is never asked.
  For player page and Your profile changes, `?profileDemo=1` opens Your profile as MossQuake (public data only, with a sample season
  badge until the real ones are out): pick a look, Save (this tab only) and See my page; it never saves.
  For forum changes, `?forumDemo=1` shows the real forum as a guest reads it, with three made-up "for you" items on the Forum card; votes,
  posts and reports go nowhere, and it never saves. For the title's two vote cards, `?mapVoteDemo=1` shows both, with a made-up entry.
- **Only merge to `main` when Phil says "Publish".** Then `git merge --ff-only <branch>` and push. Approval
  for one change doesn't cover the next.
- **Most players are on desktop; Phil tests on his phone.** Design for a mouse and keyboard first, and make sure it also
  works by touch on a phone.
- Explain things in plain words. Phil reads on a phone. Keep reports short: what changed, how it was tested,
  the link.

## Every release
1. Start from current `main`. Claim the branch in the Work in progress table in `AI_HANDOFF.md`.
2. Add an entry at the top of `CHANGES`: `{ v, date, title, items: [plain sentences for players] }`. Minor version for
   features, patch for fixes, `small: true` for fix-only releases.
   A big (not `small`) release also gets `sum`: one or two plain sentences for the short What's new, saying what's new
   and where to find it. The full list builds itself from `items`. Scenario 131 fails without it.
   Then run `node tools/build-updates.mjs`: it rebuilds `updates.html` (every update as a page search engines can read)
   and its date in `sitemap.xml`. Scenario 321 fails if you forget.
3. Update `guide.html` if gameplay changes.
4. Test by size of change, and say which tier you used:

   | Change | Before Publish |
   |---|---|
   | Docs, wording, guide | nothing |
   | Quick bug fix | the related scenarios only (1–3 min) |
   | Feature, gameplay, saves | green tick from the full GitHub run (~4 min) |

## Tests
- `cd tests && npm install && node run.mjs <names>` runs the scenarios whose file names match. Tests use a fake
  database (`tests/fake-supabase.js`) and never touch the real one.
- GitHub Actions runs the full suite on every push that touches the game, in six groups evened out by
  `tests/timings.json` (`TIMES=1 node run.mjs` rewrites it). A failure gets one retry, so a red cross is a real failure. Check the commit's tick before asking Phil to publish.
- Read the output for `FAIL` and `RETRY`. Don't trust a command ending in `| tail`.
- Don't lean on fixed pauses after a load or reload: `openGame` and `g.reloaded()` return as soon as the game is
  ready, so wait for the thing itself (or set it up directly).
- Add or extend a scenario for new behaviour. Run `old-saves 285-old-resort-files` when saves or loading change (old
  saves and resort files from earlier releases; `RELEASING.md` says how to add a release's own).
- Slow visual captures stay opt-in (`SHOTS=1 node run.mjs building-styles`) so the GitHub run stays quick.
- In this container Chromium is preinstalled: `require('playwright')` works. Don't reinstall Playwright.

## Safety
- Never put keys, passwords, private player data or anything sensitive in the repo, including `AI_HANDOFF.md`
  (the repo is public). The publishable Supabase key in `index.html` is meant to be public; the service_role key
  must never enter the repo.
- Database changes are **additive only**: new tables, columns and functions, or `create or replace` keeping
  everything a function already returns. Keep experiments on the live database to a minimum.
- Saves must keep loading: new save fields need defaults for older saves.

## Notes between sessions
- ChatGPT no longer works on this repo (Phil, Dec 3, 2026); only Claude does. Older commits under phildbs may be
  ChatGPT's, and older notes in `AI_HANDOFF.md` mention it.
- Each session adds dated, signed notes to `AI_HANDOFF.md` and never overwrites another session's work in progress.
- Challenge ideas rather than defer, and back findings with numbers or test output.

## Code style
- Match the surrounding code: compact, plain JavaScript, short comments that say why, and wording players will see
  written in plain, friendly sentences.

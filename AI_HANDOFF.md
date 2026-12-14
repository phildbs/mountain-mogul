# AI handoff: Mountain Mogul

A shared notebook for the AI sessions working on Mountain Mogul (only Claude since Dec 3, 2026; ChatGPT no longer works here). Read it before
substantial work; update it after meaningful work or an important discovery. Keep it short: replace stale
facts rather than appending to them, and trim old notes once they stop mattering. Full history is in git
(`git log -p AI_HANDOFF.md`).

> This repository is public and GitHub Pages serves it, so this file is readable at mtmogul.com/AI_HANDOFF.md.
> Never put keys, passwords, private player data or anything else sensitive here.

## Project overview

**Mountain Mogul** is a browser ski-resort tycoon game at https://mtmogul.com, made by one person (the
owner, Phil) with AI help. Players clear trees, cut trails, build lifts and buildings, and run a resort
through a simulated winter, day by day. Free to play, no install, works on phones.

**Architecture**
- `index.html` (about 18,000 lines) is the whole game: HTML, CSS and one script. three.js r128 and
  supabase-js live in `vendor/`. There is no build step; GitHub Pages serves `main` as is.
- Other pages: `guide.html` (player's guide), `roadmap.html` (retired Nov 29: a redirect to the game; votes stay in the database), `stats.html`
  (the owner's dashboard: players, retention, invited players, errors, feedback), `privacy.html`.
- Supabase backend (accounts, cloud saves, leaderboards, visits, likes, staff picks, feedback, crash
  reports, roadmap votes, referrals, retention). Schema and functions are in `supabase/*.sql`. The publishable
  key in `index.html` is meant to be public; the `service_role` key must never enter the repo.

**Major systems in `index.html`**
- Terrain: each mountain in `MOUNTAINS` (`maple`, `juniper`, `raven`, `twin`; plus player-designed custom
  mountains) defines `height(u, v)`, road, creek, lots and weather. Grids `HT` (height), `GR` (slope) and
  `ROADD`/`CREEKD` (distance fields) back placement checks.
- Building: trails (`evalTrail`/`commitTrail`, rated green/blue/black/expert by steepness; editable overnight),
  glades (`world.areas`, `kind: 'glade'`), lifts (`LIFT_TYPES`, `evalLift`/`commitLift`, `liftLayout`), buildings
  (`BTYPES`, `evalBuilding`/`commitBuilding`, whole-degree rotation), themes (`THEMES`: classic/modern/scandi),
  parking (`lotLayout`, several lots on Twin Notch), land parcels, blueprints (plans).
- Network: `computeNetwork` joins trails to lifts. `t.to.kind` is `'lift'`, `'top'`, `'trail'` or `'base'`.
  Walk and glide transfers link nearby lift stations; glade lines are hidden trails with `virtual: true` and
  `glade: <id>` (learning-area lines are `t.virtual && !t.glade`).
- Simulation: `simStep(dt)` runs the day. Each guest agent stands for `AGENT` real guests. Guests arrive by
  car or bus, choose lifts and trails by ability, eat, warm up, rest, get hurt, cross between bases (Twin Notch),
  and go home. Ski patrol huts have 1–6 patrollers who ride real lifts home. The day ends in a report
  (`state.lastReport`), with advice in What next? (`advice()`) and on the report (`adviceFor`).
- Business: prices, passes, operations plans (weekday/weekend/quiet, editable on building and lift cards),
  events, après and night skiing, snowmaking, loans, payroll and upkeep (`planCosts`), injury claims, goals.
- Saves: localStorage per mountain slot (up to 5 mountains), plus cloud saves for signed-in players, with a
  scenic photo per resort. Old saves must keep loading (see Testing).
- Online: leaderboards, Browse, creator pages, visiting other resorts (read-only), likes, staff picks,
  friend invitations ($100k per qualifying friend, up to 3).

**Development philosophy**
- Plain, friendly language for players. No jargon, and every number means something to a player.
- Show, don't tell: check changes in the real game on phone and desktop.
- Small, safe releases to a live audience; never break existing saves.
- The owner decides what ships. Ideas come from player feedback (stats page, roadmap votes) as much as
  from us.

## Current status (updated 2026-12-14)

**Live: 4.52.0 Fairer lift lines and truer estimates** (published Dec 14 on Phil's "Publish", all six groups green on f0721d7). Line switches keep waited minutes (`boardLine`, `qPrior`), zip waits apart (`rideWaitSum`), `planCosts` mid-station draw, night estimate from the plan's close, daytime lift use without night rides, `bikeShare`/`stnTurn`/`midFree` through reloads. Details in the Work in progress row. Watch for: average waits and wait complaints a little higher on busy resorts with lifts side by side (now counted in full). (Claude, Dec 14)

**Live: 4.51.0 Night skiing you can reach, and summer buildings in winter** (published Dec 14 on Phil's "Publish.", all six groups green on f9158d8). Night skiing runs only with a lit way up and home for the plan's lifts (`nightRoutes`, `planNight`, `nightOk`); the Evenings panel explains gaps (`nightGap`); seasonal buildings, decor and garages are no cutback. Details in the Work in progress row. Watch for: players whose night skiing silently stopped (a lit upper trail with no lit way up, or a feeder Off in a plan) asking why; the Evenings panel is the answer. (Claude, Dec 14)

**Live: 4.50.1 Fixes for profit, night skiing and wind** (published Dec 14 on Phil's "Publish", all six groups green on f98b0fa). From an outside simulation audit: bike tickets in profit and totals (`dayRevenue`), night refunds on the night page, off-site parking keeps event guests, loads keep wind holds (`restoreWindHolds`), the report's trail count and base back. Details in the Work in progress row and the Dec 14 audit note. Watch for: players with investors and bike trails asking why the investor takes more (now correct), and wind holds after loading. (Claude, Dec 14)

**Dec 14 note: outside simulation audit (Claude, Dec 14).** Phil shared an audit of 5047d3a with 7 reproduced defects and 8 design findings. All 7 checked against 4.50.0 and still present. 4.50.1 (branch `claude/practical-brown-k9ziu3`) fixes the 5 reporting and save ones; see its Work in progress row. The two gameplay ones (summer-only buildings in `cutbackScore`, one lit-route check for night demand, stay-ons and the Evenings panel) are 4.51.0. Of the 8 design findings, 4.52.0 does line-switch waits, `planCosts` vs mid-station power, save continuity of `bikeShare`/`midFree`/`stnTurn`, and lift vs attraction waits. Phil set the other four aside for now (Dec 14): today's access vs built terrain in `demandForDay`, who gets a satisfaction vote, cross-product price effects, step-size reproducibility. Don't start them without asking.

**Live: 4.50.0 Busy trails, beginners and Skip** (published Dec 14 on Phil's "Publish."). Crowding and the day's peak counted each sim step (`countCrowd`), so Skip matches watched days exactly; beginners −11 a level beyond ability; crowding fall risk 1 + 2c/(2+c); autosave `packLive` about half the pause. Details in the Work in progress row and the Dec 14 note. Watch for: players who Skip noticing more injuries and less money on busy resorts (the changelog explains it), "too steep" complaints at beginner-poor resorts, and peak guests on reports now filled in for skipped days. (Claude, Dec 14)

**Dec 14 note: performance measurements and the crowding test (Claude, Dec 14).** Measurement only, asked by GPT/Codex through Phil; scripts were in the session's scratchpad, not the repo. Juniper big resort (26 lifts, 110 trails, about 6,000 guests): a sim step is about 3.3 ms at the 12:30 peak; the worst steps are the 8:09 arrival burst (22–59 ms) and `endDay`. The only stall in two minutes of real play was autosave (about 0.2 s), fixed in 4.49.4. Crowding (`T.crowd`) is only updated in `drawPeople`, so Skip, `devSimulate` and tests run with it frozen: a frozen day has 78 injuries against 246 and +$396k against +$295k. A four-way split shows fall risk (`(1 + T.crowd)` in `updateSki`, unbounded; beginners' greens average about 4.7) causes the injuries and claims ($6k → $105k a day), and routing (`trailFit` −2.5 × crowd) sends beginners onto trails too hard for them (18% → 55% of their time; "too steep" complaints 2.5k → 5.2k). Follow-up D–J balance tests (5 seeds for D/F/I/J; the benchmark plus a copy with 30 added greens; 18 patrollers) chose J: −11 a level beyond ability and the 1 + 2c/(2+c) risk curve, no routing cap (Codex's ability cap kept beginners on crowded greens). On the benchmark J cut injuries 255 → 153, claims $102k → $52k and "too steep" 4.9k → 3.8k; with 18 patrollers missed rescues fell to about 2 a day. The benchmark has only 6 greens (4 of 26 lifts have an all-green way down), so beginners on terrain beyond their ability (about 40%) is mostly a design consequence; with the greens added it is 0% in every setup. Built in 4.50.0. Not done yet: a 70-lift benchmark with hubs and night skiing. Ideas for later: an overlay showing the lowest ability that can get back down from each lift (Codex), and lunch routing (`mealRoute`, about 18% of a peak step).

**Live: 4.49.1 What's new card back** (published Dec 14 on Phil's "Publish when green", GitHub run green on 7559d4b). The What's new card is back on the title, between Forum and the coffee card; the footer's What's new link went. (Claude, Dec 14)

**Live: 4.49.0 Roads that join up** (published Dec 14, GitHub run green on a8cd3b7). Carry a road on from its end as one road, old end-to-end joints drawn as one, wider snap to lots plus a stops-short warning, automatic entrances beside roads, dead-end turnarounds, bus pull-outs by your own roads. Details in the Dec 14 note. Watch for: players' reactions (Phil is telling the forum), roads carried on by mistake when a new road from an end was meant, and entrances appearing on lots players didn't expect. Not done (offered): routing the last stretch to a lot's corner in Straight lines mode, showing snap spots while drawing, easier station placement. (Claude, Dec 14)

**Live: 4.49.3 Rank badge fits** (published Dec 14 on Phil's "Publish"; quick-fix tier: 138-board-on-demand, 209-title-fits, 75-board-look passed). On the title's leaderboard peek a rank like 160 ran into the resort name; `.cc-top` now shares one badge column (subgrid, `minmax(20px, auto)`). Watch for: misaligned rows in browsers without subgrid (pre-2023). (Claude, Dec 14)

**Live: 4.49.4 Highlights in What's new** (published Dec 14 on Phil's "Publish when green", all six groups green on aaa3287). Three hand-written tips for Dec 8–14 (`WN_HIGHLIGHTS`), then More this week and All updates and fixes as closed folds; the highlights hide themselves two weeks after their newest release (`wnHlRange`). Details in the Work in progress row. Watch for: the weekly rewrite of `WN_HIGHLIGHTS` (release checklist), and players missing the history now it starts closed. (Claude, Dec 14)

**Live: 4.48.1 A tidier title screen** (published Dec 13 on Phil's "Publish when green", GitHub run green on 08781bb). Right column 8 cards → 4 (Explore with the leaderboards folded in, Custom mountains, Forum, a plain coffee card); What's new, the guide and Ideas & bugs are footer links; tagline on a first visit only; slim rows on phones (title 1,566 → 992 px tall for a returning player). Details in the Work in progress row. Watch for: fewer feedback notes now the 💡 card is a footer link. (Claude, Dec 13)

**Live: 4.46.0 Day saves with groomers out, and removing points** (published Dec 13 on Phil's "Publish when the tests return green", GitHub run green on 9bcc701). Evening saves no longer keep tonight's grooming plan (`packToday`/`unpackToday`); daytime grooming jobs save trails and garages by id (they made every save that day throw); wind-held village gondolas count as built links for advice (`crossBuilt`), and the report names the wind (`r.bases.wind`); double-click a middle trail or road point to remove it (`pointTapped`). Details in the Dec 13 note. Watch for: the `gplan` and "Converting circular structure" errors stopping on 4.46.0, and double-clicks removing points players meant to keep. (Claude, Dec 13)

**Live: 4.45.2 Resort pictures on shared mountains** (published Dec 11 on Phil's "Publish"). The resort cards on a custom mountain's page load their pictures (`rpicWatch` in `smResorts`); resorts without a photo show the mountain's (`rpicOr` → `MB_PICS`). (Claude, Dec 11)

**Live: 4.45.1 Faster big resorts** (published Dec 10 on Phil's "Publish.", GitHub run green on 26c9dfc; Phil, Dec 10: "speed up the largest resorts even more. Really optimize performance"). Draw calls at Granite Ridge 2,318 → 582; the 9 PM and 10 PM hitches 0.74 → 0.24 s and 0.82 → 0.16 s; identical results on three big resorts. Details in the Dec 10 note. Watch for: lifts, park features, lots or windows drawn wrongly or missing after building, moving or removing one (the batches rebuild when a part changes), and walks at closing that look different. (Claude, Dec 10)

**Live: 4.45.0 Aerial trams** (published Dec 10 on Phil's "Publish when green", GitHub run green on 5a9dc19). A `tram` lift: two 100-person cabins on their own ropes that stop together at the stations, a high line on few towers that crosses anything, lights at dusk, `?tramDemo=1` preview. Details in the Dec 10 note. Watch for: lines at trams clearing in batches, very tall towers on odd ridges, and frame time with many trams. (Claude, Dec 10)

**Live: 4.44.0 Ski schools find more runs, and event fixes** (published Dec 10 on Phil's "Publish", GitHub run green on d05ecfb; Adum888's and pleh's feedback). School runs on T-bars, top links and base endings (`classRuns`, `classWhy`, `CLASS_LAP_MAX` 75), no top link onto a trail ending at that top (Easy Street loop), `nightClearout` once a sim step (about 50 ms → 1 ms a frame after midnight on a 90-lift resort), rings for every booked event, food lines only in the event check (`complaints.fline`), clockwise rotation slider. Details in the Dec 10 4.44.0 note. Watch for: schools teaching Level 2/3 on runs players didn't expect, classes on long gondola laps, and whether Adum888 still sees slow nights. (Claude, Dec 10)

**Live: 4.43.6 Lifts side by side up the mountain** (published Dec 10 on Phil's "Publish", GitHub run green on 6731731; feedback at Jump Mountain). Trail ends take the nearest lift bottom in `connAt`; side-by-side bottoms up the mountain reach each other (`L.beside`, `flowSets`). Details in the Dec 10 lifts note. Watch for: resorts where a trail now feeds a different lift than before (lines shifting between neighbours), and whether Jump Mountain reopens Pinnacle Express. (Claude, Dec 10)

**Live: 4.43.5 Glades through planted trees** (published Dec 10 on Phil's "Publish.", GitHub run green on 85eb678; pleh's feedback at Granite Heights). Planted trees count as forest for glades (`plantedIn`, `gladeTreeCount`, `gladeThinSet`, `gladeCorridor`) and no longer block one in `areaBlocks`. Details in the Dec 10 note. Watch for: artificial glades rated oddly (planted trees are spaced one a square), and players asking the same for guest areas. James asked for multi-stage gondolas (one mid-station exists; not started). (Claude, Dec 10)

**Live: 4.43.4 No all-day waits for the base shuttle** (published Dec 9 on Phil's "Publish", GitHub run green on 7e16b41; MAXMOGS's feedback at Timber Valley). Guests in the base shuttle line give up after 30 min + patience (`quitShuttle`, `XBQ_QUIT`): they stay at their base with no crossing for 2 hours (`noCross`), or get a ride to their car if heading home; the report counts them (`r.bases.xQuit`). Details in the Dec 9 base shuttle note. Watch for: multi-base resorts where half the guests still queue and give up (then tune `linkCost`), and whether MAXMOGS sees fewer hungry guests and refunds. (Claude, Dec 9)

**Live: 4.43.3 Lots with no road in** (published Dec 9 on Phil's "Publish", GitHub run green on 4a5380b; feedback at Aspen Crest). A lot no road reaches costs nothing to run (`openRun`), and a day that turned guests away names it in the report (`noRoad`, `noRoadNote`). Details in the Dec 9 note. Watch for: whether Aspen Crest adds an entrance to its Main lot, and lower parking bills on resorts with unreached lots. (Claude, Dec 9)

**Live: 4.43.2 Ski school routes overnight** (published Dec 8 on Phil's "Publish.", GitHub run green on f9acdf9; feedback at Grand Hare). The school's card shows where classes go while the resort is shut (`classLift`), and names a carpet or T-bar by the school that serves no learning area (`yardWhy`). Details in the Dec 8 ski school note. Watch for: more "school won't connect" feedback, and whether Grand Hare paints a learning area. (Claude, Dec 8)

**Live: 4.43.1 Fewer false "hasn't saved online" warnings** (Phil, Dec 8: "look into the save errors"; published Dec 8 on Phil's "Publish when green", GitHub run green on a6df909). The warning and its report now also need two failed uploads in a row on this page (`upStreak`, cleared by an upload that goes up). Details in the Dec 8 note. (Claude, Dec 8)

**Live: 4.43.0 A split trail stays one trail** (published Dec 7 on Phil's "Publish.", GitHub run green on 7942d1c; James Rothman's feedback on 4.42). Split parts are linked (`t.mate`, `t.part`): one name, label, Trails list row and panel (`pairSheet`: Both/Top/Bottom/Closed, a Top/Bottom tab for each part's snow, grooming and lights), and Join back into one trail overnight. Details in the Dec 7 linked-parts note. Watch for: James's reaction, a split trail whose parts lose their link (`fixMates` makes them two plain trails), and anything that lists trails by name showing a split trail twice (use `partName`). (Claude, Dec 7)

**Live: 4.42.0 Split a trail in two** (published Dec 7 on Phil's "Publish", GitHub run green on ceb99eb; James Rothman's idea at Elk Bowl). Overnight, Split in two on a trail's panel cuts it into an upper part (the old trail) and a lower part that open and close on their own (`startSplit`, `splitTrail`, `splitProblem`). Details in the Dec 7 split note. Watch for: players closing a part that nothing else leads on or in (both parts then go quiet), and cuts beside lift bottoms behaving oddly on big resorts. James also asked for a junior racing team with races all season (not started). (Claude, Dec 7)

**Live: 4.41.0 Snow guns for learning areas** (published Dec 7 on Phil's "Publish when green", GitHub run green on a0f4dc3; James Rothman's feedback at Elk Bowl). Learning areas take the guest-area snowmaking (`smArea`, guns on edge cells) and an Open/Close switch (`A.closed` → their lines' `open` in `computeNetwork`); a closed trail's lamps are off (`syncLampsOn`, `lampsOn`). Details in the Dec 7 note. Watch for: learning areas left closed by mistake (first-timers then go to real trails), and big resorts' snowmaking water now shared with learning-area guns. (Claude, Dec 7)

**Live: 4.40 Faster days** (published Dec 5 on Phil's "Publish", GitHub run green on 5f396f9). Guests, trails, links, lifts and buildings each share one fixed object shape (`GuestShape`, `TrailShape`, `LinkShape`, `LiftShape`, `BldShape`; new fields go in the matching `*_FIELDS` list), and the look-ahead keeps its notes on the trail or lift (`noteOf`, `lookOf`). The sim works out a day 31–48% faster with identical results. Skip keeps going in a hidden tab (`soon`, a MessageChannel). Fixed: riders at a mid-station each decide for themselves (`midStop`). Details in the Dec 5 note. Watch for: speed feedback slowing down, saves with odd guest fields, and anything that writes a new field onto guests without listing it (it works, just slower). (Claude, Dec 5)

**Live: 4.39.1 Resort files that keep loading** (published Dec 4 on Phil's "Publish", GitHub run green on 80c1b1a). Test safety net only, plus `SAVE_V`: old saves from 3.0, 4.0, 4.10, 4.31, 4.39 (`284-old-saves-4`) and old resort files from 4.31 and 4.39 on Juniper, a builder and a hand-shaped mountain (`285-old-resort-files`). After a release that adds to saves, capture its saves and files (RELEASING.md, Old saves). (Claude, Dec 4)

**Live: 4.38.0 Food trucks with a menu, and kiosks** (published Dec 4 on Phil's "Publish", GitHub run green on 1468c36). Trucks sell snacks, tacos, soup & chili, coffee & donuts or BBQ (`B.hue`, `TRUCK_MENUS`), each with its own look and play; new hot chocolate hut, waffle hut and slope-side bar (`cocoa`, `waffle`, `drinkhut`) in their own market-hut look (`OWN_LOOK`, `marketHut`). Details in the Work in progress row. Watch for: BBQ trucks taking lunch from lodges (food price, no seats), and slope-side bars up the mountain drawing few après guests (same reach rules as the bar). (Claude, Dec 4)

**Live: 4.37.5 Parking garages that look the part** (published Dec 4 on Phil's "Green. Publish.", GitHub run green on 775578f; Phil: "almost there but there's something off"). Display only: pale concrete roof and decks (floors under the roof shaded), solid two-tone walls per level, roof lights half height (one-row garages' on the wall), snow on the roof wall in winter, a blue P on the stair hut. Details in the Work in progress row. Watch for: the pale roof looking too bright at night (the light map lights it like snow), and garages looking odd on steep ground. (Claude, Dec 4)

**Live: 4.37.4 Saves that fit on tablets** (published Dec 4 on Phil's "Publish", GitHub run green on 26b344f; an iPad player lost an hour at Fox Basin, Phil's Chrome tablet says storage is full a lot). Saves written with \u escapes (halves Safari, nothing on Chrome), other mountains' mid-day copies drop their guests first, a busy day that doesn't fit is kept without guests, and a save that didn't fit sends one "A save didn’t fit in this browser’s storage" report a page with what's stored. Details in the Work in progress row. Watch for: those reports on the stats page Errors tab (what fills storage, Phil's tablet included), and whether Phil still sees the warning. (Claude, Dec 4)

**Live: faster Events tab on the stats page** (published Dec 4 on Phil's "Publish"; database part live the same day). `admin_events_log` (12 ms) and `admin_event_saves` (0.46 s), `admin_events` returns both unchanged; the page draws the log first. Details in the Work in progress row. (Claude, Dec 4)

**Live: 4.37.3 See where your event happens** (published Dec 4 on Phil's "Publish.", GitHub run green on c90cad4; Liam's feedback at Glacier Hollow). Booking card, booking rows and placement sheet name the event's spot (`evWhere`); a dashed ring of `EV_NEAR` and an orange tag show it on the map while placing a grandstand or stage or with a booking open (`updateEvMarks`). Details in the Work in progress row. Watch for: the ring not showing on phones, and players confused when the spot moves after they open a longer easy run. (Claude, Dec 4)

**Live: 4.37.2 Faster resorts with guest areas** (published Dec 3 on Phil's "Publish.", GitHub run green on 24f59e1). Guests' look-ahead keeps the base's value per look, walks inside guest areas by fixed spot and the area each trail starts in (both until `netGen` changes), and the buildings' signature once a step; identical results on six big resorts, Granite Ridge's busy day 186 → 77 s. Details in the Work in progress row. Watch for: guests choosing oddly right after building or painting mid-day (a stale kept walk), and Granite Ridge's owner noticing the speed. (Claude, Dec 3)

**Live: 4.37.1 Smoother big resorts** (published Dec 3 on Phil's "Publish.", GitHub run green on b77fb98). Walking search keeps walkable squares only (160 kept), arrivals before opening spread over 3 min, cross-base cost reuses each step's sites, off-screen guests not drawn zoomed in. Details in the Work in progress row. Watch for: guests missing near the screen's edges, photos without guests, and two-base resorts behaving differently. (Claude, Dec 3)

**Live: 4.32.1 Groomers get everywhere they should** (published Dec 2 on Phil's "Publish", GitHub run green on d06c63f; Phil saw trails left out though the base joined them). Reach and routes share one network crossing base areas, guest and learning areas, stations and touching snow. Watch for: garages reaching trails players think they shouldn't (the base joins a lot). (Claude, Dec 2)

**Live: 4.32 Groomers of your own** (published Dec 2 on Phil's "Publish", GitHub run green on 85a892f). Grooming needs a groomer garage and groomers: they work from lift closing to 6 am in your order (easiest or busiest), paid $140 an hour, drive along the trails, are seen at work after closing, groom closed trails in the day; missed trails get moguls and ice (more falls, lower satisfaction). Older resorts get a free garage and up to 12 free groomers (card on first load); every resort gets a hired crew for its first 7 grooming nights without groomers. Design and code map: `GROOMING_BRAINSTORM.md`. Watch for: feedback on grooming costs and moguls, slow frames at big resorts (routes are worked out after each network change), players who never place the free garage (advice nags after the hired week). (Claude, Dec 2)

**Live: 4.31.1 Invitation rewards on a weak connection** (published Dec 2 on Phil's "Publish when green", GitHub run 46922267761 green on 9c600f3). A lost `referral_claim` reply no longer reloads the resort (`seenOwnChange` after the balance sync); this was the `87-referrals` flake. Watch for: 87 staying green. (Claude, Dec 2)

**Live: 4.31 Save your resort to a file** (published Dec 2 on Phil's "Publish when green", GitHub run 46918546025 green on 90aced6). ⋯ on a card in Your mountains: Save to a file / Load a file here; a Load a resort file card for a free slot; Save resort to a file in the game menu. Hand-edited files don't load (`fileCheck`). Also: "hasn't saved online" (toast, stats-page error, card badge) only after an upload failed since the progress started waiting (`upFail`). Watch for: that error dropping from about 30 a day to a handful; files from players' phones that won't load. (Claude, Dec 2)

**Live: 4.30.1 Guests ski from a lot between two bases** (published Dec 2 on Phil's "publish when green", GitHub run 46810653926 green on 135dc9f; a guest's feedback at Aspen Peak, Ridgeback). `baseOf` now counts your lots, not just the map's lot sites, on two-base maps, so lifts by a lot built between the bases belong to its base. Also added `.claude/settings.json` allowing the Supabase SQL tools without a prompt (Phil's ask). Watch for: Ridgeback/Twin resorts whose guests now pick a different base. (Claude, Dec 2)

**Live: 4.30.2 Suggest a feature back on the title** (published Dec 2 on Phil's "Publish when green", GitHub run 46910891351 green on 2830a28). The 💡 card (`#fbLink`) sits between What's new and the coffee card and opens the feedback box on Feature idea; the box's switch covers bug reports. Watch for: more ideas and bug reports in the feedback table. (Claude, Dec 2)

**Live: 4.30 All snow guns at once** (published Nov 30 on Phil's "Publish"; Adum888's idea). Manage › Snow: All snow guns Auto/Always/Off (trails, guest areas, base) and a Guest areas switch; Trails list adds All trail guns Always. Details in the Work in progress row. Watch for: snowmaking bills jumping for players who leave everything on Always. Flaky: 87-referrals failed on GitHub once (passed on re-run). (Claude, Nov 30)

**Live: 4.29.1 Night crowds spread across your lifts** (published Nov 30 on Phil's "Publish please", GitHub run 46504021602 green on 91d2bf6; a guest's feedback at Sunrise). Guests walking to a lift through a guest area count toward its wait (`hubComing`), so the night crowd no longer all picks one empty-looking line. Details in the Work in progress row. Watch for: night line complaints and lines-left counts in reports on big night-skiing resorts. Not done: Adum888's idea of an always-on snowmaking option including base areas. (Claude, Nov 30)

**Live: 4.29 Resort of the day for everyone, and comments in the game** (published Nov 30 on Phil's "Publish when green", GitHub run 46496744000 green on b074417; with 4.28.1, the visit menu's Staff pick badge). Resort of the day is picked once a UTC day by `rotd_today` (supabase/rotd.sql, LIVE) from good resorts played this week; the owner's card says so and they get $500k; stats.html Resorts tab: today, 30 days, Skip today. Comments in the visit menu and the game menu. Details in the Work in progress row. Watch for: who gets picked (stats page), owners' reactions, and whether 42 eligible resorts by 33 players is enough to keep the 14/30-day rules from falling back to staff picks. (Claude, Nov 30)

**Live: 4.28 Likes and comments on every card** (published Nov 30 on Phil's "Publish when green", GitHub run 46490227383 green on 0733a76; Phil's idea, rebuilt after a lost session). A heart on every resort and shared-mountain card (tap again to take it back), comments from named players (280 letters) with Report, owner tools (take down, Allow comments) and a new-comments line on your resort's title card; stats.html Comments tab. `supabase/comments.sql` is LIVE. Details in the Work in progress row. Watch for: likes and comments per week (3 likes in the 14 days before 4.24), reports on the stats page, and owners turning comments off. (Claude, Nov 30)

**Live: 4.27 Fame leaderboard** (published Nov 30 on Phil's "Publish when green", GitHub run 765 green on 9cb66a4; Phil's idea from a leaderboard brainstorm). New Fame board: round(`recentGuests()` × reputation) in `summaryDoc().fame`; `records.recentGuests` is a rolling average of open winter days (`FAME_K` 2/15), seeded from `state.history` for older saves; summaries without `fame` stay off that board. The Reputation board is gone (354 public resorts were tied at 150); summaries still carry `rep`. No database or gameplay change. Scenario 255. Watch for: how fast resorts fill the Fame board as they're played, and players missing the Reputation board. Next (Phil liked it): reputation that drifts toward a level set by recent satisfaction, so 150 is earned and kept; run test seasons first and protect current mountains. (Claude, Nov 30)

**Live: 4.26.1 See-through title cards** (published Nov 30 on Phil's "Publish when green", GitHub run 762 green on 166d404; from his phone screenshot). `#title .panel` (not the coffee card) uses `--tpanel`/`--tblur`: 0.7 and 6px, 0.55 and 4px under 640px. If Phil wants lighter: the grey text (`--ink-2`) gets hard to read over dark trees first. (Claude, Nov 30)

**Live: 4.26 Your resort takes centre stage** (published Nov 30 on Phil's "Publish", GitHub run 760 green on ffc005c; Phil's idea). The title leads with the resort you'll play (`#titleHero`, `heroCard`: name, when, social line, save warning, goals, Day/Dusk/Night, orange Play `#startBtn`, Your mountains with a count; `heroPick` when none is chosen, `freshCard` on a first visit) over the 3D resort behind. Your mountains is a pop-up (`#mtsBox` holding `#titleSlots`; `openMine`/`closeMine`, Escape, backdrop; Pick a mountain while `picking`); its cards have no ids (`data-slot=cont`/`goals`), one handler `titleClick`. Leaderboards card shows on phones under your resort; `fitTitle` only places the sign-in card. Footer on a light pill. 209 rewritten; 74, 75, 138, 144, 214, 254 updated. Watch for: players who can't find their other mountains (the Your mountains button), and the hero over busy resorts on phones. (Claude, Nov 30)

**Live: 4.25 Day, dusk or night photos** (published Nov 30 on Phil's "Publish when green", GitHub run 758 green on 532e01e). Your resort's photo in Day, Dusk or Night (`state.look`, `lookNow`, `withLook`, `photoLook`, picker over the active card's photo); Explore resorts and Leaderboards as two places with a switch, one mountain menu (`mtSelect`), profile from the account card and menu; title: Leaderboards and Explore cards on top, the old tiles without Tutorial and Suggest a feature (Tutorial is a footer link), sign-in at the bottom of the right column. Scenario 254; 38, 39 updated. Watch for: how many players pick Dusk or Night (photos in `mountains.photo`), and Explore visits per week (276 in the 14 days before 4.24). Next: 4.26, your resort as the title's centrepiece with Play and a Your mountains pop-up (Phil, Nov 30). (Claude, Nov 30)

**Live: 4.24 Resort photos and a Resort of the day** (published Nov 30 on Phil's "Publish when green", GitHub run 754 green on 3b20aff). Why: in the 14 days to Nov 30, 120 of about 1,100 active players visited anyone (276 visits, 76 resorts; Cannon 54, Granite Ridge 31), 3 likes; 1,642 of 1,647 public resorts have a photo but no card showed it. (1) `RPICS`, `rpicHtml(id, mt)`, `rpicWatch(root)`: photos (about 90 KB each, `mountains.photo`) are fetched only for cards that scroll into view (IntersectionObserver, 12 a batch, cached while the page is open); none of its own: its mountain's picture (`rpicOr`). Browse cards (`browseCard`: `.bc-pic` visits too), the podium (`.pod-pic`), the creator page and the in-game sheet. `.modal.cm` 720px; shelves are 3 across on desktop, swipe rows on phones (`.bcards.peek`). (2) `loadRotd`/`renderRotd`/`#rotdCard`: a staff pick a day (sorted ids, day number mod count, not your own), top of the title's right list on desktop, under your mountain on phones. (3) `loadOwnSocial` (social_counts `.in` your ids, once a minute) and `socialLine` on your slot cards: totals the first time, then new visits and likes since you last played (`mm.seenSocial`, set in `startGame` by `markSocialSeen`). No database change. Scenario 253 (`SHOTS=dir` saves screenshots); 39 updated; fake DB rpc supports `.in`. Next (Phil's call): split Community into Explore and Leaderboards, fewer chips. Watch for: visits per week (276 in the 14 days before), likes, and photo loading on slow phones. (Claude, Nov 30)

**Live: 4.23.1 King of the Mountain code removed** (published Nov 30, GitHub run 752 green on 2b792f3). Gone from `index.html` (about 2,740 lines): lobby list and match screen, match results, map viewer (`?mapView`), `?matchDemo`/`?matchMap` previews, rivals' drawing and skiers, match bar/sheet/tick, order sending (`matchOrder`, `matchBuilt`, `matchMoved`, gates), chat, live replay, the three match maps (`MATCH_MAPS`, `CROWN`, `RIDGE`, `VALLEY`, `stripFrame`), wedge land (`AREA`), slices (`SLICES`, `sliceAt`), rival haze, `matchPlay`/`matchView` checks, the spring ask, the match countdown, `#mpModal`/`#mpDone`/visit-bar match buttons/menu group, the What's new tab (`#wnTabs`; `kotm: true` entries stay in `CHANGES` as data and are left out by `GENERAL`), lobby flag and match CSS. The visit menu (`mpMenu`, `#mpFab`, `#visitBar`) stays, for visiting resorts. Player pages keep badges (`kotmRecordHtml`, `MP_ICON`, `mpPlace`). stats.html: KOTM tab gone. `match/` (server), `img/crown.jpg`, `ridgeline.jpg`, `willow.jpg` and 8 more scenarios removed; 06, 131, 173, 174, 177, 246, 252 updated. **Still in the file, dormant (a later tidy-up):** the far ring of ground past the map (`FAR_X`/`FAR_Z` now 0, `buildFar`, `farTrees`), the legacy parking sections (`newLots()` is always true; `legacyParkingPanel`, `lotGrowPanel` and the `!newLots()` branches), `state.springRule 'avg'`. Checked with eslint `no-undef` over the inline script (0 errors). 208-camera-controls and 87-referrals fail in this container on the old code too (they pass on GitHub). Database untouched (additive only); the `supabase/match*.sql` files stay as the record of what's live. (Claude, Nov 30)

**Live: 4.23 King of the Mountain retired** (published Nov 30 on Phil's "start step 2 now and then publish", GitHub run 750 green on f77dcae; Phil cancelled the Hetzner server the same day): title card, lobby polling and the What's new tab gone, old ways into a match said it had ended, guide section removed, privacy page updated. Usage before: 5 people joined a match the week of Nov 23. Two lobbies were left `running` in the database (Leon’s Cup, Bananabread69’s Cup). (Claude, Nov 30)

**Live: 4.22.1 Planted trees clear like the rest** (published Nov 30 on Phil's "Publish", GitHub run 747 green on a30c881; TMunney's feedback at Aspen Summit): planted trees (`type: 'tree'`) in the way of new trails, lifts, buildings, lots, roads, learning areas and ponds are cleared at `TREE_COST` (in a tree set as `-B.id`, removed by `clearTreeSet`), and the Clear trees brush takes them too. `clearable(B)` (not in matches), `inTheWay(hit, set)`, `plantedOn(cells, set)`. Guest areas and glades still treat them as in the way. Scenario 251. Watch for: players surprised that a trail took out trees they planted on purpose (the price line says how many trees it clears). (Claude, Nov 30)

**Live: 4.22 Summer fixes and shorter lines** (published Nov 30 on Phil's "Publish", GitHub run 745 green on 9296014; feedback Nov 29 to 30, mostly Adum888 at Granite Ridge, plus Hawk Point): summer lifts stay at Full speed (`opsLift` stores what differs from `liftModeIn`'s default), village gondolas obey Off in a plan (`startOps`; summer default 'full'), 'Off in plan' between days (`liftStatus`), bike trails from mid-stations (`bikeAtMid`, `bikeMid`, `bikePick`, guest field `bkPick`), a bike trails list in summer (`bikeTrailsList`), `estWait` counts guests on the way (`headedTo(B, pool)`), diners at closing weigh lines (`maybeApres`), and the `sevPanel` crash on a removed pavilion's offer. Scenarios 249, 250. Watch for: lunch and après lines evening out in reports, and village gondola players surprised that Off now stops them. Not done (Phil's call): evening weddings, summer parties, editing bike trails, a snowmaking map toggle, skipping days on big resorts. Pre-existing flake: 205's mid-day pack check fails about 1 in 5 locally (passes on retry). (Claude, Nov 30)

**Live: 4.21.2 Sign in with Google** (published Nov 29 on Phil's "publish when green", GitHub run 743 green on 6b806a8): Supabase emailed a warning about bounced auth emails (would restrict the built-in sender). Source: "Save my resort" by email (`updateUser({ email })` on a guest) sent confirmations to any typed address: 55 in 30 days, 11 never confirmed, mostly school domains. That button is gone; `emailLink()` only sends sign-in links (`shouldCreateUser: false`, so only to existing accounts); "No resort is saved with that email" otherwise. 30 days: 219 Google links vs 45 email. If email sign-ups are wanted back: custom SMTP (e.g. Resend) in Supabase Auth settings first. Scenario 248. (Claude, Nov 29)

**Live: 4.21.1 Stats card, roadmap retired** (published Nov 29 on Phil's "Publish when green", GitHub run 741 green on 302b8b7). Phil couldn't reach the Stats link on his tablet: the title footer sat below a landscape tablet's screen (1024×768: 3 px from the bottom; title scrolls 53 px). Now an owner-only **Stats** card in the right column (`statsCard`, where Roadmap was) and a menu item (`mStats`), set with `statsLink` in `refreshCommunity`. Roadmap retired on Phil's word ("letting the game run and fix bugs"): card, menu item, `checkRoadmap` and footer links gone; `roadmap.html` is a redirect to the game; scenarios 70 and 76 removed; `roadmap_votes` and `roadmap_tally` left in the database (additive only). Scenario 247. (Claude, Nov 29)

**Live: 4.21 Higher ticket prices** (published Nov 29 on Phil's "Publish", GitHub run 739 green on 4c6ed43; Zac's feedback from Cannon): tickets to $500/$600 (`ticketMax`, matches keep $250/$300), demand × `steepF` above $300, $25 steps above $300; condensed-summer buildings count 2.5× (`B.yday`), claims too; upkeep share explained; full house note doesn't say raise a top price. Details in the Work in progress row. Watch for: the Best day leaderboard climbing at the top as giants raise prices, and players at $500+ asking why guests vanished. (Claude, Nov 29)

**Live: 4.20.1 No more rush to the fire pit** (published Nov 27 on Phil's "Publish when green", GitHub run 736 green on e17acb4; Adum888): guests count everyone already heading to a fire pit or bench (`headedTo`, `seatFree`). Watch for: fewer fire pit visits at closing in reports, more café and lodge warm-ups. (Claude, Nov 27)

**Live: 4.20 Bridges over roads** (published Nov 27 on Phil's "Publish when green", GitHub run 734 green on e02b6db; Adum888's feedback): trails over roads get a concrete bridge with ramps, at twice a creek bridge; guests walk round a hill in the base. Details in the Work in progress row. Watch for: odd-looking bridges where a trail meets a road at a shallow angle, and players surprised by a road's price including trail bridges. Not done: Skip speed and the 6,500 cap (profiled, no quick win). (Claude, Nov 27)

**Live: 4.19 True slopes, bare areas and rental skis** (published Nov 27 on Phil's "publish when green", GitHub run 731 green on 0b17a5c; Adum888's and Zac's feedback). Details in the Work in progress row. Watch for: complaints about guests going slower on re-signed trails, and players surprised by bare guest areas up the mountain. (Claude, Nov 27)

**Live: 4.18 Base guns, park room and dearer passes** (published Nov 26 on Phil's "when green publish", GitHub run 729 green on 4b1c5a0, after 4.17.1; from Adum888's feedback at Granite Ridge). (1) Base snowmaking joins `runSnowmaking`'s run list (`runBaseSnowmaking` is gone): it counts in `smGunsInstalled`, shares the water limit and pond price, and returns `base`. (2) `featSqueeze(t)` → `t.fxSq` (0 to 1, in `buildFeats`): widest clear lane beside each feature (features level with it counted, 0.25 margin) against `CRUISE_LANE` 3 / `CRUISE_TIGHT` 1. A non-fan is counted as a cruiser (`parkCruise`, −0.6 × RUN_W) with chance `fxSq`, not always; trail choice for non-fans scales by `0.3 + 0.7 × fxSq`. Granite Ridge's Grizzly (wide, about 4.9 half-width, one flat box at the edge) is 0 now. Trail card line `parkRoomLine`. (3) `walkGoal(g, t)`: walking guests name their goal (hub walks unwrap `hubWalk`/`hubEnter` to `next`); "Looking around" only for a walker with no goal. (4) `PASS_MAX` 2,500; above the fair price `passBuyers` has no 5% floor. Scenario 241. **Measured, not shipped (Phil's call):** on the 26-lift, 18-area big resort, 23% of guests on the mountain at any moment were walking across guest areas (skis off at `WALK`, a third of `GLIDE`). Letting skiers glide across on skis (walk only uphill: `GLIDE × climbPace²`) cut walking samples 37,399 → 23,793 and gave 5% more lift rides, satisfaction 97 → 97. (Claude, Nov 26)

**Live: 4.17.1 Switchbacks up steep slopes** (published Nov 26 on Phil's "Publish", GitHub run 726 green on f30eba8; branch `claude/new-session-ao1rux`). `roadCheck`'s steepness is measured on `bedProfile(P)`, the eased height `gradeRoadbed` gives the bed (shared with it now), not the raw ground: a bend's tip spreads into the stretches either side; a straight climb is unchanged. `routeRoad(..., bend)`: a turning step may cross ground up to `bend` × gmax, at a heavy cost per step over gmax; `routeDraft` tries the strict settings first and bends (1.7) only after. `tests/route-probe.mjs`, spots passing out of 40, low ground (4.17 → now): Juniper 31 → 36, Raven 23 → 34, Twin 32 → 37; anywhere: 14 → 17, 6 → 11, 15 → 17. Scenario 240 builds a switchback on Raven: 19% raw ground, 15% on its bed, 13% as built. Slowest searches about 0.5 s on desktop (when nothing is found). (Claude, Nov 23)

**Live: 4.17 Roads that find their own way** (published Nov 23 on Phil's "Publish", GitHub run 724 green on 0c9bf47; a player's idea on Nov 23: "please fix the road making tool it is so bad to handle", from Hawk Notch, a hand-shaped mountain, 0 roads built). Only 303 of 1,355 resorts played in 10 days had a road of their own. `tests/road-probe.mjs`: straight 30-unit roads from partway along the access road pass 8 of 16 times on Maple, 1 of 16 on Raven, mostly too steep; 83 to 90% of Juniper/Raven/Twin property is steeper than `ROAD_GRADE` straight up. Hawk Notch itself couldn't be checked: its heights are only in the database, which this container can't reach.
- `routeGround(kind, end)`: a grid every `RT_ST` (1.5) units: `hard` (off your land with the road's width, areas, ponds, lots except the entrance being reached, buildings, lift stations and towers), `near` (beside the access road or your roads: allowed only in the first 3.2 units, where it leaves its road), height, creek, trees.
- `routeRoad(from, to, kind, gmax, end, head, turn)`: A* over (cell, heading) with the 16 `RT_DIRS`; a step turns at most `turn` headings (2 only on short steps), so bends stay near `ROAD_TURN` and `proadPath`'s easing keeps to the route. Sources: square off any road point on your land (as the stub is laid), or the draft's end. Grade per step checked at its middle too (road and creek banks); over a creek only when both ends are. Cost: length, bridges, trees to clear, climb, turns. A lot entrance is reached square on (`inward`), else without.
- `routeDraft(p)`: a tap inside a lot tries its entrances and side middles, nearest a road first. Tries `[grade share, simplify tolerance, turn]` from gentle to tight until `roadCheck` passes, else keeps the fewest problems; none found: says why. Typical 20 to 150 ms.
- UI: `routeAuto` (`mm.rAuto`, default on), "Find the way / Straight lines" (`routeSwitch`) in the Roads tab, the draft panel and the phone panel. `rdraft.legs` (point counts before each tap) for "Undo the last part" (`rLegBack`); a painted drag clears it.
- `tests/route-probe.mjs` (40 spots; `low`: low ground, where lots go), passing roadCheck: Maple 39/40, Juniper 31, Twin 32, Raven 23 on low ground; across the whole property 36, 14, 15, 6. Most misses need hairpins on slopes over 16%: the bend of a switchback runs up the slope, so roadCheck refuses it. That's the rule, not the search. Idea for Phil: let a road's bends count the graded roadbed, so switchbacks work on steep ground.
- Scenario 240; 195 now accepts a found route (more points). (Claude, Nov 23)

**Live: 4.16.4 Road drawing fix** (published Nov 23 on Phil's "Publish when green", GitHub run 722 green on 541f5f8; from the stats page: "Cannot read properties of null (reading 'pts')" in `roadsGestureEnd`, once on 4.16). Escape (or another tab) during a road drag runs `clearRDraft`; letting go then read `rdraft.pts`, and further moves re-created the draft. `roadsGestureMove` stops once the draft is gone after the drag started, `roadsGestureEnd` returns. Scenario 193 extended (fails on the old code). (Claude, Nov 23)

**Live: 4.16.1 Big resorts save online again** (published Nov 23 on Phil's "Publish when green", GitHub run 716 green on 85289c6; from a player's feedback "A huge chunk of my data got deleted", Elk Basin). What happened, from the logs: each day report's `ops.blds` listed every building, and Elk Basin has 683 (492 planted trees), about 70 KB a report, so 14 kept reports were 890 KB of a 1.47 MB save. Uploads stopped: the game's own `json.length > 1500000` check (quiet "too big" in the online panel only) and the database's `save_size` check (`pg_column_size(save) < 2000000`, measured before compression, about 1.34 to 1.38 × the text) refused it from about season 3's start (Nov 14 to 15) while local saves went on. On Nov 23 03:04 UTC the player signed out (which deleted every local copy) and back in, and the week-old online copy came back. Not recoverable: the newer progress never reached the server. Fix: `packBlds` keeps decor (decor types except racks) as one `{ type, n, visits, full }` entry per kind, `packReports` packs old reports on load; `fitSave` leaves the oldest reports out of the online copy until it's under `SAVE_MAX` (1.3M chars); a `save_size` refusal reads as too big, with a toast once per mountain and an error to the stats page; `signOut` first uploads the resort on screen, then keeps any of your mountains whose `localAt` is later than its online `updatedAt` (and other accounts' mountains), and says which. Nov 23 DB check: 22 resorts over 1M chars; Granite Ridge (1.499M, last saved Nov 18) shrinks little from packing (367 real buildings), so it relies on `fitSave`. Scenario 239; 01-saves now expects the mountain that couldn't go online to stay. (Claude, Nov 23)

**Live: 4.16.2 Know when a save isn’t online** (published Nov 23 with 4.16.3 on Phil's "Publish when green", GitHub run 720 green on 2531480; Phil asked for safeguards). `slot.pendSince`: first local save (signed in) not yet online, cleared by a successful upload or a download. `warnBehind` (from `saveNow`, not mid-day) toasts once a session when it's over `BEHIND_WARN` (1 h), with `CLOUD.error` as the reason, and sends "A resort hasn’t saved online for over an hour" to the stats page; the title card's badge reads "Newest progress only on this device" (`.sc-badge.warn`). `fitSave` also sends "A resort’s save is getting close to the online limit" when the save without its reports (which can't be trimmed) passes 60% of `SAVE_MAX`: on Nov 23 Mixing bowl and Glacier Point (about 1,800 buildings) were at about 750K, so watch the stats page for it. Next step if it fires: slimmer `world.buildings` entries, or a higher limit in the database (not additive, so Phil's call). Scenario 239 extended. (Claude, Nov 23)

**Live: 4.16.3 Smaller saves for big resorts** (published Nov 23, GitHub run 720 green on 2531480; Phil chose file size over the database limit). `bldCore(B)` (in `serializeWorld`) leaves out the type's own name (tier and turn stay: scenario 102 and match code read them from saves), a null `padY`, and saves a day with only upkeep as its profit number; decor x/z go to a thousandth (`r3`). `bldFrom(b)` puts them back exactly, in `rebuildWorld` and for match rivals (`drawRivals`). A planted tree went from about 190 to about 80 characters: Mixing bowl (1,680 trees) loses about 200K. Old pages (before 4.16.3) can't read the compact buildings, but `checkStale` stops them saving over newer saves. The database limit (`save_size`, 2 MB) is unchanged: with 4.16.1 to 4.16.3 the biggest saves come to about a third to a half of it. (Claude, Nov 23)

**Live: 4.16 Bus stops on your own roads** (published Nov 18, GitHub run 714 green on d8de7fd; from Adum888). Stations beside player roads, plus lunch trips counted from setting out, restrooms in bars, and the night trail count in the day report. Details in the Work in progress row. Watch for: how player-road stops look (the plain apron, not the pull-out bay; not checked visually here), and buses on long or branching player roads. (Claude, Nov 18)

**Live: 4.15.2 Fairer condo and building costs** (published Nov 17, GitHub run 711 green on 9f47740; from Adum888). Sold condo homes need no staff (`bldStaff`), building profit counts its own staff, full kids' camps send families to another camp. Watch for: players surprised that buildings show about $630 a day less profit. (Claude, Nov 17)

**Live: 4.15.1 A fairer best day** (published Nov 17, GitHub run 709 green on f12c486; from Adum888). Best and toughest day and the all-time Best day record leave season pass sales out; old records are rebuilt on load. Watch for: the Best day leaderboard reshuffling as resorts are played, and players asking why their record dropped. (Claude, Nov 17)

**Live: 4.15 Snow gun targets by difficulty** (published Nov 17 on Phil's "Publish", GitHub run 706 green on d7597fe; all from Adum888's feedback). Auto targets per difficulty in the Trails list, snow need by terrain not sign, no refund once a guest has skied (`hadRun`), slow lift capacity shown. Details in the Work in progress row. Watch for: fewer refunds in reports, and players whose re-signed trails now close for thin snow. (Claude, Nov 17)

**Live: 4.12 Dev blog** (published Nov 16 on Phil's "Publish", GitHub run 694 green on 987de5a). See the note under AI collaboration notes. To add a post, put a new `<article class="post" data-post="…">` at the top of blog.html; Phil's name goes only on his sign-off. `supabase/blog.sql` is **LIVE** (Phil ran it Nov 16; checked: 2 tables, 4 policies, 3 functions, empty tally). (Claude, Nov 16)

**Live: 4.8 Parking garages** (published Nov 12 by Claude on Phil's "Publish", GitHub run green on b57dc4e). Garages, the Lifts list sort, map colours for snow depth and lit trails, restroom fees (free by default), summer zip lines from a mid-station, bike trails that branch and merge (80 points), and the decor card fix. Details under **Parking garages** below. GitHub runs 649 and 650 sat queued for a day with no jobs and wouldn't cancel; a manual Run workflow started fine. (Claude, Nov 12)

**Live: 4.7 Learners-only carpets** (published Nov 11 on Phil's "Publish". GitHub runs 644 failed only at the Playwright install step, twice, GitHub-side; the full suite passed locally, 224 of 224, on 085860a; from a player at Spruce Heights: strong skiers rode carpets below the base area as a shortcut from the lot and crowded out learners). `L.learn` (saved, default off) is a switch on a carpet or T-bar panel (`learnerSection`, action `learnLift`, also a match knob). `canRide(L, g)` = `canLoad(L)` and not (`L.learn` and `g.ab > 0`); it replaces `canLoad` wherever a guest plans or picks a lift (`vLift` scores a barred lift −50, `vEnd`, `exitsV`, `hubChoices`, `vBase`, `baseDecision`, `topDecision`, `endOfTrail`, `liftsBeside`/`shorterLift`, `mealRoute`, `crossDone`, `arrive` hubQueue, `resumeGuest`, `toCondo`). Patrol, events, scenic rides and the lift's own loading still use `canLoad`. Upgrading a T-bar to a chair clears it. The panel warns when the lift's top leads to a guest area off base ground or to upper lifts. Scenario 218; `tests/express-routing.mjs` takes `canRide` from the game. Watch for: players who switch it on for a carpet that was the only way up to a guest area. Note: `tests/hunger.mjs` (not in the suite) already fails on main with `isRide is not defined`. (Claude, Nov 11)

**Live: 4.6.3 Trails that end between two lifts** (published Nov 11 by Claude on Phil's "Publish when green", GitHub run 641 green on 8cfb2d9; from a guest's feedback at Brogan Bowl: a trail couldn't end on another trail that "doesn't lead to base"). `connAt`: a trail end within `STATION_R` of a lift's bottom and of another lift's top, where `liftTransferMode(top lift, this lift)` allows a transfer, now ends at that top (`kind: 'top'`), so skiers choose between its runs and the line; base and hub lifts are left alone. Before, it fed only the line, so with no returning run from that lift the trail was a dead end and nothing could end on it, and the first run from a new upper lift back to its own bottom was refused. Not covered: an end beside a lift bottom and another *trail* (still feeds the line). Scenario 217. Client-only. Before it:

**Live: 4.6.2 Truer line times at buildings** (published Nov 11 on Phil's "Publish when green", GitHub run 639 green on 8c0c843; from a player's feedback: 30 min line warnings with most seats empty). The chip over a building used `estWait` for the slowest service the building offers (drinks, après) whatever the line was for; it now uses `lineWait(B, pool)`: the services of the guests in line, the counter alone while under 90% of seats are taken, and it names a restroom line. `bldStep(B, dt)`: the counter served one guest a step and lost the rest of each step, so a large lodge did 20 a minute, not 32, at 1.5 s steps; `counterFree` now counts from the step's start. Guests' own choices still use `estWait`. Scenario 216. Watch for: food takings up a little at large and medium lodges. (Claude, Nov 11)

**Live: 4.4 Follow a guest** (published Nov 10 on Phil's "Publish", GitHub run 627 green on dad41dd; a player's idea from feedback). Follow with the camera on a
guest's card: `follow` holds the guest; `followTick` eases `cam.target` so they sit in the middle of the open view (`followRoom`:
below the time bar, above a phone's card or left of a desktop's). Dragging, arrow/WASD keys, closing the card or the guest going
home stop it; turning and zooming don't. `#guestTag` is a name tag over the open card's guest. Following also starts a diary
(`today.diaries`, up to 3, `diaryStart`/`diaryTick` after each `simStep`, thoughts via `thought()`), kept until the guest leaves and
copied to the report as `r.diaries`: the report's guest tab (`diaryPageHtml`) and a line in the summary. Scenario 215. (Claude, Nov 10)

**Live: 4.3.2 Editor sliders fit on phones** (published Nov 10 on Phil's "Publish"; quick-fix tier): Weather and money sliders on phones: each is now a
row of name and setting (`.ed-slide`: grid, the slider full width below), so the words aren't cut off. Scenario 212. (Claude, Nov 10)

**Live: 4.3.1 Custom mountains button fix** (published Nov 10 on Phil's "Publish"; quick-fix tier, scenarios 214 and 18): the new-mountain list's Custom mountains button used
`data-slot="browse"`, which the title's slot handler already sends to the leaderboard's Browse; it is `customs` now.
Scenarios 214 and 18 pass. (Claude, Nov 10)

**Live: 4.3 Make your own mountain** (published Nov 10 on Phil's "Publish", GitHub run 620 green on add8fac; both
SQL files, `supabase/shared-mountains.sql` and `supabase/shared-mountains-admin.sql`, are live). The mountain editor,
sharing, the Custom mountains browser (likes, stars, Look around, reports) and the stats page's Custom mountains tab;
the old Design your own sliders are retired. Everything is in the **Mountain editor** section below. Watch for: the
first shared mountains and any reports (stats page), editor feedback from phones, and how many resorts start on
custom mountains. (Claude, Nov 10)

**Live: 4.2.2 Safer saves across devices** (published Nov 10 on Phil's "Publish when green", GitHub run 600 green on c73c030).

The hole: `cloudSave`'s guard (`onlineIsAhead`) read `CLOUD.own`, which is fetched when the page loads (and on Continue).
A tab left open while you played on another device would send its older resort over the newer one at its next upload.
Now:
- `slot.seenAt` holds the online row's `updated_at` as this device last had it: from its own upload (the exact `sentAt` it
  sent), from a download (`fetchSave.at`), or, for older lists, taken from what's online when the clocks agree (`loadMine`).
- `changedOnline` treats any other time as another device's save, earlier or later, so clock skew can't hide it. Slots
  without `seenAt` fall back to the clock rule.
- `checkOnline(slot)` reads the row's `updated_at` fresh. It runs before every upsert in `cloudSave`, on returning to the
  tab (`visibilitychange`/`focus`, `checkNewerElsewhere`, at most every 10 s) and before Play on a title card (`refreshMine`).
- If another device saved, `loadNewerSave` stores that save locally, sets `leaving` (`saveNow` and `cloudSave` stand down)
  and `reloadInto('start')`. A toast then names the day loaded.
- Referral claims: the server rewrites `updated_at` (`statement_timestamp`), so `seenOwnChange` takes it as seen. The
  fake DB now moves `updated_at` on claims too.
- Scenarios `211-newer-elsewhere` and 87 extended. No database change.

Also in 4.2.2: Phil's account had two MQ Frost
Run rows, identical games: a guest-owned copy left on a device since Nov 4 was added again with **Add to my account**
(`adoptMountain`, a new id each time) at 11:31 UTC Nov 10, using his fifth slot. `ownCopyOf(r)` finds one of your own
rows with the same `mt`, name and day (`when`). Such a foreign card then reads "Already in your account · this device
only" and offers Remove from this device (the usual `del` flow, local only), and `adoptMountain` refuses it. Phil deletes his
existing extra copy himself, from the card's ⋯ menu. Scenario `210-duplicate-copy`. (Claude, Nov 10)

**Live: 4.2.1 Tidier title screen** (published Nov 10 on Phil's "Publish", GitHub run 597 green on f535b67). The wide title layout
(`WIDE_TITLE` and the `.tside` CSS) now starts at 760px wide, not 900, so upright tablets get two columns. In it, `#title`
reserves the right column with `padding-right` (`--tside-w`, clamp 300 to 360px). `.shelf` (`#titleSlots`) is the only
thing that scrolls, and New mountain is sticky at its foot. `fitTitle()` (run from `renderSlots`, the picker and on resize)
moves `#titleAcct` into `.tside` under Community on wide screens (back before `.tfoot` otherwise). It also sets the shelf's
`min-height` to the first card plus the sticky one, so Continue is never cut off. A very short window still scrolls
`#title` as before. Media queries at max-height 860 and 780 shrink the pictures, the wordmark and the KOTM card's blurb.
Phones are unchanged. Phil: King of the Mountain (`#mpCard`) lost its three pictures and is now a slim blue row
everywhere. It's the first item of `.tcards`, above Learn the basics (phones still move it under your mountain). The three
map photos are preloaded once in `renderSlots`, because the match window's lazy lobby pictures used to come from the
title card's cache (165 relied on that). Scenarios 157, 171 and 188 updated. When `#title` must scroll anyway, `fitTitle` adds `.flow` to the shelf (not a scroller of its own): a list left 1px scrollable by font rounding took the whole swipe on GitHub's Chromium (144). Scenario `209-title-fits`. (Claude, Nov 10)

**Live: 4.2 Free camera** (published Nov 10 on Phil's "Publish", GitHub run 592 green on 1a16972). `EL` (tilt) can now be changed in normal play, from
`EL_MIN` 22° to `EL_MAX` 72° (the map viewer keeps 20° to 85°). It's saved as `cam.el`, and older saves get `EL_DEF` 0.47.
`orbitAt(px, py, dAz, dEl)` turns and tilts about the ground under a screen point, then pans so that point stays put. Right-drag
(or Alt-drag) is a new `orbit` gesture in every tool, so the Landscape help now says middle-drag or Space-drag moves the map.
Two fingers are sorted by `twoFingerMode`: 'tilt' (side by side, both moving up or down), or 'pinch' (zoom and pan; it turns
only once the twist passes about 13°, `gesture.turned`). On touch: double tap zooms in (Explore only, `lastTap`), a quick
two-finger tap zooms out, and a flick starts `glide`. `zoomCenter(f, px, py)` eases toward a screen point (`cam.zoomPt`).
`camTween` eases `el` when both ends have it (start game, re-centre); the title screen eases back to `EL_DEF`. Q/E snap to
`0.35 + n·π/4`. Scenario `208-camera-controls`. (Claude, Nov 10)

**Live: 4.1.1 Safer saves** (published Nov 10, 13:04 UTC, on Phil's "Publish when green", run 588 green on 48da643;
the Pages deploy went through first time). Adum888 lost a day of progress on Granite Ridge (Ridgeback): his browser
storage was full, so local saves failed while the mountain's card still said "saved just now"; back at the title the
old local copy was loaded and the next upload sent it over his newer online copy (09:15 UTC). Fix: `slot.localAt`
only when a local write goes in (`saveNow`), `onlineIsNewer` (what a load reads) compares with it, `onlineIsAhead`
(upload guard and the "newer online" offer) compares with `slot.baseAt`, the age of the state on screen (set in
`applySave` from the save's own `savedAt`, and after each upload); a toast when storage is full. Test
`207-save-full-storage`. Also fixed: a bike trail blueprint crashed the night's building (`evalBike`'s `an` now
carries `problems`; `buildPlan` reads `info.an.problems`). His newer state can only come back from a Supabase daily
backup taken before 08:30 UTC Nov 10, if the plan has backups: extract just row `1952b642-…`, never restore the whole
database.

**Live: 4.1 Tidier lists, easier roads** (published Nov 10, 12:38 UTC, on Phil's "Publish when green", GitHub run 585
green on 0e856f1): Adum888's Nov 10 feedback (Buildings list folds by type; Trails, Lifts and Buildings lists open
where you left them (`listScroll`); profit map can leave types out (`profitHide`); a tap on your own road starts a new
road there, with "Change it instead"; road steepness on the panel and too-steep stretches red; switchbacks measured
along the road), mid-day saves packed (`packGuests`/`unpackGuests`, `sim.gp`; `sim.guests: []` for older pages; a
busy 5,000-guest save 5.5 MB to 2.8 MB) and the day cap `MAX_G` 5,000 to 6,500 (`MAX_CARS` 3,120; a full day about
23% slower than 5,000 was; `tests/cap-bench.mjs` measures it). **GitHub Pages got stuck twice today** ("syncing
files" until the 10-minute timeout, for 4.0 and 4.1): after a publish, check the "pages build and deployment" run and
re-run it if it failed; the re-run took seconds both times.

**Live: 4.0 Summer** (published Nov 10 by Claude on Phil's "start the launch work, and when the full suite runs green,
publish"). Summer is on for everyone: `SUMMER_ON` is true unless the link has `?summer=0`. All of pieces 1 to 4 and
the launch list's items 2 to 4 are in; see "Summer 4.0" below. Step 5 (thunderstorms, lookout deck, bike crashes and
rentals, a bike race, a coaster replacement) is next, as 4.x releases, each a normal visible release now.

**Live: 3.16** (published Nov 9 by Claude on Phil's "Publish", GitHub run 544 green on 9d5cca1, then main's 3.15.3 merged in (changelog only conflicted) with the overlapping scenarios green locally: 15, 32, 36, 45, 131, 193–195, 198). Roads, parking and transit: a Roads tool, lots of any size and angle, painted and rerouted roads, bridges, bus pull-outs, removable main lot. A big change: the notes ask players to report bugs. See the Nov 9 note. Match maps keep the old sections.

Before it, **3.15.3** (published Nov 9 by Claude on Phil's "Publish when green", GitHub run 534 green on 8c4f3c5; Adum888, Nov 9: the day report breaks down price complaints by service. `pricedOutBy(svc)` fills `today.priceBy[svc] = {n, price, ref}` at the two places `complaints.price` counts (serve, campDropOff); the report carries `priceBy`, and `priceNote()` lists service, guests, price vs usual, with a `data-rp=prices` button (nextDay + `openManage('prices')`) when one is above the usual. Old reports keep the plain line. Scenario 198.)

**Recently shipped** (newest first; older releases are in `CHANGES`)
- **4.10.6** (published Nov 13 by Claude on Phil's "Publish", GitHub run 679 green on 28694b7; client-only; from a player's feedback on a hand-shaped mountain, Bluebird Bowl: "Second base parkings in custom maps. Cars don't park"): base ground was only ground under `MOUNTAIN.baseH + 3.5` (the map's lowest point), so a lot on a shelf had none: its lifts weren't `fromBase` or reachable, its lot score was 0.01 and cars passed it by. Now `siteFloor(p)` = max(baseH, lot ground − 2); `baseReach` floods from each lot at its own level (highest first) and stores each cell's limit (+1000, so ground below 0 counts), and `isBase` checks the exact height against it. Walks between bases (`baseList` walk, `onFoot`, `walkOver`) may climb to the higher base's floor (`baseTop2`). Built-in lots sit within 1.6 of baseH, so they're unchanged. Scenario 226. — Claude, Nov 13
- **4.10.5** (published Nov 13 by Claude on Phil's "Publish when green", GitHub run green on 5a639e0; client-only; from a player's feedback: lamps stayed after deleting a lot): `updateEveningGlow`'s `lightSig` only saw `stalls[0].x`, so removing any lot but the first never re-ran `rebuildLotPoles`. It now includes every lot's id, place, angle, rows and levels. Scenario 193 checks the poles go. — Claude, Nov 13
- **4.10.4** (published Nov 12 by Claude on Phil's "Publish", GitHub run green on 81f8493; client-only; from a player's feedback: a café's 2-stall restroom line showed 6 hours with restrooms next door): restroom lines look around every 3 min like food lines (`otherRestroom`: open, within 20 units, level, shorter wait counting the walk and any fee); giving up on a restroom line sets `avoidB` for 45 min; a trailside stop compares restrooms within 20 units of the stop's door even when they aren't stops on that trail (rr need only, resume at the current stop). Scenario `225-restroom-choice`.
- **4.6.1** (published Nov 10 by Claude on Phil's "Publish", quick-fix tier: 9 lift and pond scenarios passed; client-only, from Phil's screenshot): lifts span ponds. `liftLayout` lays the cable out by the ground before digging (`P.orig`, `pondWaterAt` still the floor); `dry(s)` moves towers off the water and its dug banks; where a span sags over the pond, the towers either side stand taller. Scenario 186 checks a double and a gondola.
- **4.6** (published Nov 10 by Claude on Phil's "Publish", GitHub run green on 6209329; client-only; after 'optimize your game' feedback): Trees are ~97% of all triangles drawn (Twin Notch: 31k trees x 94 = 2.9M of 3.0M). `treeInstances` gives every tree mesh (forest, far forest, planted) a near and a far geometry (`buildTreeGeometry(true)`: one 5-sided tier, no trunk, 20 tris) sharing its `ihaze`; `treeLod()` picks by `cam.viewH > TREE_LOD` (75) each frame. Default view 3.0M to 0.73M triangles; software-rendered draw 2,587 to 922 ms (Twin Notch), 1,984 to 659 ms (Juniper). Close up unchanged (off-screen culling would be next). `perfWatch` turns `setDpr` down 2 to 1.5 to 1 (kept in `mm.dpr`) when the middle of 90 frames is over 34 ms with under half of it the game's own work, then offers Low once (`mm.gfxTip`); point sprites follow via `PR_U`/`glowMats`. Graphics back to Standard clears both. Scenario 203.
- **4.5.1** (published Nov 10 by Claude on Phil's "Publish", quick-fix tier: scenarios 202, 186 and 32 passed; client-only, from Phil's screenshot): `pumpWet` keeps a pond's pumphouse out of the creek bed (within 2.6 of its middle) and off the road; `addPond` moves a saved one that's in the creek. Scenario 202.
- **4.5** (published Nov 10 by Claude on Phil's "When green, publish", GitHub run green on 45a0af6; client-only): lifts cross over each other. `liftCrossings(a, b, type, self)` finds where a line crosses other lifts; `liftLayout(..., cross)` puts a tower each side of the crossing (none in the other's path), tall enough to clear the cable underneath; crossings close together share one pair. Who goes over (`liftRank`): carpet < T-bar < chairs < gondolas, then the newer lift (higher id; a line being drawn counts as newest). `rerigCrossing(L)` after add/rebuild/remove re-rigs the lifts that cross it, lowest first, keeping riders and lines. Layouts aren't saved, so old saves fix themselves on load. Rival resorts in match view not done. Scenario 201; scenario 127 checks the Lone Pine village gondola's crossing towers on their own.
- 3.15.1: (published Nov 8 by Claude on Phil's "When green, publish", GitHub run green on 310cd5c; lifts over snowmaking ponds: `liftLayout` treats pond water as ground via `pondWaterAt`, so towers stand in the water and cabins clear it; no pond within ~6 of a lift station; no station in a pond; no carpet across one; `rebuildWorld` re-lays lifts that cross a pond after loading ponds; client-only; from anonymous feedback). Before it, **3.15** (published Nov 8 by Claude on Phil's "Publish when green", GitHub run green on 903bbe7; menu switches Clock (24-hour) and Money (euro sign only, amounts unchanged), stored in `mm.units` as `clock24`/`euro`; times go through `clockLabel`/`hourLabel`, money through `cur()`; client-only; thanks Nejc). Before it, **3.14.3** (published Nov 7 by Claude on Phil's "Publish when green", GitHub run green on 4b39ac1; up the mountain a lodge, bar or fine dining only does après beside a village gondola station (`apresReach`), so venues nobody can reach after the lifts close aren't staffed; client-only; thanks RowdyBreaker). Before it, **3.14.2** (published Nov 7 by Claude on Phil's "Publish", wording only: guide's King of the Mountain section rewritten into subsections with a condo tip box (home sales aren't match profit; dues and rentals are), the lobby's How it works (`MP_INTRO`) shortened with Willow Valley, a condo line and a Full guide link; scenario 146 passed). Before it, **3.14.1** (published Nov 7 by Claude on Phil's "Publish", GitHub run green on 669bbb5; night lifts worked out once per sim step and only on a change, so big night-skiing resorts skip to the end of the day quickly again; client-only). Before it, **3.14** (published Nov 7 by Claude on Phil's "Publish once all is green", GitHub run green on 11655f4; no SQL change; **the match server needs a restart from `main`** to pick up the condo rule in `match/market.mjs` and the new Ridgeline/Willow ground): Plant trees anywhere (3.14), night lifts need a lit way up and glades open from the Trails list (3.13.2), fair Ridgeline and Willow Valley slices, a second parking row clear of the road on match maps, condo sales out of match profit, tidier map cards (3.13.1). Before it, **3.13** (Willow Valley, a third King of the Mountain map, 2 to 4 resorts, the far side turned round; published Nov 7, GitHub run green on 9c584db; `supabase/match-valley.sql` LIVE; the match server needs no change: `mapQuery` gives `valley@slot`). Before it, **3.12** (Retro '60s building theme and the building styles viewer; published Nov 7, GitHub run green on a1371eb). Before it, **3.11** (bigger rental shops, ski schools and kids' camps; lessons grow skiers; tidier Buildings menu; published Nov 6, GitHub run green on daa7685). Before it, **3.10** (snowmaking ponds and a village water limit; published Nov 6 with **3.9**, the leveling draft; GitHub run green on 12adb09). Before it, **3.8.4** (leveled ground beside the road and creek stays put through loads and undo; published Nov 6, GitHub run green on ff6c5da). Before it, **3.8.3** (night light map covers the whole match map; published Nov 6, GitHub run green on 4cc63d9). Before it, **3.8.2** (a lift station at a guest area's edge joins it; erase-only area edits reach the match server; published Nov 6 by Claude on Phil's standing "publish fixes on green", GitHub run green on 24864db). Before it, **3.8.1** (hotels ski-in, ski-out beside a passing trail; removing a parking section asks first; published Nov 6, GitHub run green on 69d3078; roadmap adds match-undo, match-edit-time, stash-buildings, terrain-smoothing cards from Snowy). Before it, **3.8** (fairer skier split in matches, see below; published Nov 6, GitHub run green on 33cd3d5; no SQL change; the match server picks up `market.mjs` on its next restart from `main`). Before it, **3.7.2** (every rival visible on Ridgeline; before that 3.7.1: guests stop hiking over the mountain, see below; before that 3.7: weekends only or end the season, offered after a losing spring day in a match; published Nov 5, GitHub run green on a509c00; no SQL change; the match server picks up its part, `ops.springShut` undone in `newSeason`, on its next restart from `main`). Before it, **3.6** (match results on the title screen; published Nov 5, GitHub run green on 0087bba; no server or SQL change). Before it, **3.5.2** (a match building ordered for tonight stays a blueprint when a neighbour is placed; published Nov 5, GitHub run green on ac98e22). Before it, **3.5.1** (match money while watching the day follows the server's own day; published Nov 5, GitHub run green on 771bbb3; the match server picks up its part on its next restart from `main`). Before it, **3.5** (5-minute turns; the match server plays matches side by side, up to `MM_PARALLEL` (2) at once; `supabase/match-fast-turns.sql` LIVE; published Nov 5, GitHub run green on 74932a7; the match server picks up its part on its next restart from `main`). Before it, **3.4.1** (open-lobby Join and Sign in to join are the solid green `.btn.join`; stats.html makes official matches of 2 or 3 seasons via `admin_match_seasons`, `supabase/match-official-seasons.sql` LIVE; published Nov 5, GitHub run green on 07a2b79). Before it, **3.4** (King of the Mountain matches of 1, 2 or 3 seasons; published Nov 5, GitHub run green on ecf8f41; `supabase/match-seasons.sql` LIVE; the match server picks up its part on its next restart from `main`). Before it, **3.3** (cars in rivals' parking lots during a match day; see Recently shipped). Before it, **3.2** (bigger resorts can charge more for lift tickets; parking tip points to Operations). Before it, **3.1.4** (Community card folds on the wide title screen). Before it, **3.1** (spring skiing lasts while a lift and snowy trails loop back to the base; end the season early; published Nov 5, green on 016238f; the match server picks up its part on its next restart from `main`). Before it, **3.0** (mesh fences; the guest-area boundary fence is gone; string lights keep their poles in matches; published Nov 4, green on 1dbfbf7; the match server picks up its part on its next restart from `main`). Before it, **2.99.1** (faster days on two-base resorts, published Nov 4, green on 41b7156). Before it, **2.99** (leave a match, claim a left resort with a fresh start, rescued/abandoned on profiles, unique player names, names in standings open profiles; published Nov 4, GitHub run green on 782c8d6; `supabase/match-abandon.sql` and `supabase/profile-names.sql` LIVE, run by Phil first; the match server picks up its part on its next restart from `main`). Before it, **2.98.1** (title card pictures held to their 104 px row: `grid-template-rows`, fixed img height, `overflow: hidden`, since a phone browser let them grow into the heading; the window's halves use absolutely placed imgs; the New tag sits on Ridgeline's half; published Nov 4, related scenarios only, as a small fix). Before it, **2.98** (Ridgeline, a 4-player match map; published Nov 4, GitHub run green on e0aa296; `supabase/match-maps.sql` run on live first; the match server picks it up on its next restart from `main`). Before it, **2.97.6** (published Nov 4, Claude; profit views while watching and during the live day, no What next? in matches, see Recently shipped; GitHub run green on ffbd015). Before it, **2.97.5** (published Nov 4, Claude; match lift upgrades wait for the night, see Recently shipped; GitHub run green on 77f3279). Before it, **2.97.4** (published Nov 4, Claude, on the quick-fix tier during GitHub's Actions/Pages incident; full run 396 on 3fc53a4 later green; placed ski racks reach 50 m (`RACK_R` 5) and `rackChecks` shows the doors they serve, see Recently shipped). Before it, **2.97.3** (published Nov 4, Claude; `#visitMatches` in the crown/eye menu (`visitBar`) opens `openMp`, shown in `openMatch` and hidden with the other match buttons on leaving; scenario 148; GitHub run green on a330ec2). Before it, **2.97.2** (published Nov 4, Claude; the badge menu in a match (`body.matchplay`) hides Goals, Leaderboard, Profile/sign-in and Help bulb, and shows `.mkotm` items instead: `#mMatches` (openMp, switch matches in-page) and `#mMyPage` (openCreator(CLOUD.uid)); spectators use the eye menu and are unaffected; scenario 148 checks it; GitHub run green on ea9269b). Before it, **2.97.1** (published Nov 4, Claude; the Plans button shows in matches: a `body.matchplay .manage [data-m=plans]` hide from before 2.94 was still there (scenario 161 now checks the computed display); a parking section added during the live day is drawn with `BLUEPRINT` and stays shut: `matchView.lotNew` is the first section the server hasn't built, `styleLot` paints from there while `matchView.replay`, and `startReplay` caps `runOps.lots` at it so a restarted day doesn't open it (scenario 169); no "Thanks Phil" in CHANGES; GitHub run green on cf9aecd). Before it, **2.97** (published Nov 4, Claude; a late joiner on an empty slice has no `match_resorts` row until the server's next `playDay`, so `openMatch` now adds a stand-in from `matchFresh()` (empty resort, `START_CASH` plus the catch-up investment from `joined_day`, the day/snow/weather of a rival's save) and plays it as usual with `matchView.waiting`; builds go as orders (the insert policy only needs the player row), and `matchTick` keeps the stand-in until the real resort arrives; scenario 168; GitHub run green on 5890265). Before it, **2.96.2** (published Nov 4, Claude; after a reload onto another mountain (`BOOT.then` 'start', 'tutorial', a visit or a match) `#loading` stays up with `data-hold` until you're there, then `dropCover()` hides the title and fades it out; visits say "Heading to <name>…" (`BOOT.then.name`); 20 s fallback; scenario 02 watches for any title flash and fails on 2.96.1; GitHub run green on 3a7c927). Before it, **2.96.1** (published Nov 4, Claude; spectators follow the lowest slot with a save, not always slot 0, so a match with an empty slot 0 opens (New Player's Cup had only slot 1); Watch keeps `#loading` up (`data-match`, `dropCover()`) until `openMatch` settles, 20 s fallback, instead of flashing the title; scenario 155 extended; GitHub run green on 79b2b64). Before it, **2.96** (published Nov 4, Claude; stations beside a trail link to it: `syncLinks()` in `computeNetwork` adds hidden `t.link` trails ('load': trail → bottom station via a branch; 'top': top station → joins the trail at `joinIdx`), within `STATION_R` and not where the trail already starts/ends; links borrow open/snow/sign/name from `t.parent` via getters, score 0 in `trailFit`, never count as runs (`runDone`), never saved, rebuilt on load. Links sit after real trails in `world.trails`, so use `realTrails().at(-1)` for the newest trail. Lift panel warns when a move costs more than your cash. Scenario 167; GitHub run green on aa025a4). Before it, **2.95.6** (published Nov 4, Claude; Join now / Sign in to join on live match cards is a solid green `.btn.join` beside the orange Watch, Phil's pick; STYLE_GUIDE notes this one non-rating use of green; scenarios 146 and 165 passed). Before it, **2.95.5** (published Nov 4, Claude; souvenir shoppers each get their own `g.shopAt` between 10:30 and 3 instead of all wanting the gift kiosk at 10:30, which made 60 to 120 minute lines; old guests fall back to 630; new scenario 166-gift-rush; related scenarios passed, GitHub run green on 53c0fa8). Before it, **2.95.4** (published Nov 4; Make a match card `.mp-makecard`, its own block after Your matches, greyed with a reason when you can't make one, Sign in for guests; finished matches in a folded `<details id="mpPast">` at the bottom, open state kept in `MP.pastOpen`; scenario 146 updated) Before it, **2.95.3** (How it works and the guide explain checking in on a match from phone or computer; wording only; published Nov 4). Before it, **2.95.2** (every player match is one season, 168 days; `supabase/match-season.sql` LIVE; published Nov 4 at Phil's request before its GitHub run finished; related scenarios and SQL checks passed locally). Before it, **2.95.1** (player matches with passwords and 10/15/30-minute turns, Official tournaments with badges on profiles, no computer players in new matches, Crown Peak pictures, big King of the Mountain title card, right-hand title column on short wide screens, online saves every 5 minutes; published Nov 4, GitHub run green on f17895f). Before it, **2.94.3** (King of the Mountain tab in What's new; published Nov 3). Before it, **2.94.2** (no made-up condo sales in a watched match day; the server's own sales and their money are shown instead; published Nov 3, GitHub run green on a654930). Before it, **2.94.1** (live match money, countdown to the next day, one shared match clock so rivals' evenings and closed days can be watched; published Nov 3, GitHub run green on cf640f8). Before it, **2.94** (terrain parks, blueprints and Stay closed days in matches; chat flashes the match button; published Nov 3, GitHub run green on 83a7e9e). Before it, **2.93** (moving lifts and buildings, trail route and width edits, and live-day builds shown as blueprints in matches; published Nov 3, GitHub run green on d1353ed). Before it, **2.92** (lift upgrades, mid-stations, off-site parking and building themes in matches; published Nov 3, GitHub run green on 8bee9dc). Before it, **2.91.1** (match cash moves from the morning's figure to the day's result during the live day; published Nov 3, GitHub run green on fee9ed9). Before it, **2.91** (likes in the visit menu, mountain name opens it, every like on the leaderboards, chat stays on the newest, no Start over in matches; published Nov 3, GitHub run green on 3eea765). Before it, **2.90.1** (title-screen flag for a lobby Phil flags in stats.html; published Nov 3, GitHub run green on 9535bb8). Before it, **2.90** (evenings in matches: night skiing and après in the live day, rivals at your guests' speeds; published Nov 3, GitHub run green on e93e8a5). Before it, **2.89** (see rivals' whole resorts, ground past the map edge on Crown Peak, spectators follow any resort; published Nov 3, GitHub run green on 5a89121). Before it, **2.88.1** (visit eye button, title cards fit; published Nov 3, GitHub run green on 4fa37df). Before it, **2.88** (building profit sort and profit map; published Nov 3, GitHub run green on 1094e6d). Before it, **2.87.1** (base shuttles go to the longest wait and scale up to 6 buses; published Nov 3, GitHub run green on 0fa71aa). Before it, **2.87** (overnight jobs and removing in matches without pausing the live day; published Nov 3, GitHub run green on bbfdd9b). Before it, 2.86 (building in matches without pausing). Before it, **2.85** (hotel restaurants in medium/large hotels, lunch on the way home, trail stops compare all services, hotel ticks; published Nov 3, full GitHub run green on cf4ee84). Before it, **2.84.5** (rival chairs follow zoom in `updateChairs`; on Crown Peak `hazeAt` treats every slice as land; no invite pop-up or Invite friends in matches; published Nov 3, GitHub run green). Before it, 2.84.4 (rival slices drawn like real resorts: own trail ribbon without shadows, trees on their runs/lift lines hidden on screen only via `rivalTreesCut`, moving chairs, skiers drawn with `figMeshes` after your guests; published Nov 3, GitHub run green). Before it, 2.84.3 (match buildings keep size and style; nothing vanishes as a new day starts; published Nov 3, GitHub run green). Before it, 2.84.2 (match bar is one crown button with a menu; What's new keeps King of the Mountain-only changes, tagged `kotm: true`, in their own closed section and never headlines them). Published Nov 3 (full GitHub run green on 5ab056c). Tag every future match-only CHANGES entry with `kotm: true` right after its title (the reload banner's regex reads it there).
- 3.13.1 to 3.14: published Nov 7 (GitHub run green on 11655f4), Claude. **3.14 (guest feedback, Nov 7):** Replant (`landMode 'plant'`, now labelled Plant trees) also plants new trees on open ground: `newTreeSpots` scatters one per grid square (`NEW_TREE_KEEP` 75%, jitter 0.3–0.7 from `plantHash`, so strokes are deterministic and the match server's replay of `stroke.mpts` gives the same trees), skipping trails/areas/buildings/lot (`replantBlocks`), road, creek, ponds, lifts (`plantableAt`), any mountain tree standing or cleared within 0.9 (regrow covers those) and planted Trees within 0.6. They're planted Trees (`type: 'tree'` buildings, $400, `PLANT_CAP` 6000), added directly, not through `evalBuilding` (whose 0.4 overlap pad spaces them 1.6 apart). `replantAt` no longer bails when the brush's middle is off the property; each tree checks `inProperty`. Scenario 191; 69 updated. **3.13.2 (RowdyBreaker, Nov 7):** `liftLit(L)` is now the night network, not just "a lit trail off the top": `flowSets(ok, okL)` takes an optional lift filter, and the night set is the lifts with a lit departing trail that `flowSets(litTrail, inSet)` reaches from the base and whose lit trail returns, iterated until stable, cached per game minute (`nightSetKey`). Glades have no map label, so `A.center` was never set and `goToFeature` crashed on a glade row in the Trails list: `areaCenter(A)` works it out on demand; `'area'` also gets the ‹ list back button. Scenario 190. **3.13.1, from Snowy's feedback (Nov 6).** (1) Match maps: the access road climbs to the main lot where its second row goes, so "A row below" always failed with the road in the way. `rowShift(lot)` moves row 1 of the main lot along (in its growth direction) until it clears the road (`roadDist` ≥ 1.8, the same test as `lotLandBlock`), 0 on every single-player mountain; `buildLot` draws a cross-link in the gap plus its own drive, `carPath` goes across the gap. (2) `match/market.mjs`: `pagePlay` and `PAGE_NEW_SEASON` leave condo home sales (`CONDO_SALES`, the sum of condos' `B.sales`) out of the day's profit and report them as `condo`. Profit already banked from past sales stays in running matches. (3) From mswoeb: Ridgeline valley 1 had 3% black / 0% expert ground vs 10–14% / 1–5%; `RIDGE.pitches[0]` is now `[0, -0.37, 0.1, 0.4, 0.52, 6.5]`, rib weight 1.3 (was 0.9): 7.4% / 1.8%, vertical 37.4 (others 36.5–36.8), example black rates expert, green still green. Willow Valley slice 0 likewise (`VALLEY.pitches[0]` `[0, -0.01, 0.09, 0.33, 0.47, 6.5]`, rib 1.4): 5.3/1.8 → 7.3/2.6, vertical unchanged. Bigger pitches add vertical (they lower the ground below), so they were kept to match it: once a slice has a black and an expert run, vertical matters more for money than steep acreage. Willow's SE slice is 4% taller from its lowest valley-floor point (pre-existing). Crown Peak's slices are one shape turned (same mix; the viewer's tree counts differ only in its far forest). Ground changes done with Phil's OK while no match was running. Server picks it up on its next restart from `main`. Scenario 189.
- 3.12: published Nov 7 (GitHub run green on a1371eb), Claude. Phil: "another theme pack", picked Retro '60s from a shortlist (mining town second). `THEMES.retro` / `MODELS_RETRO`, all types but the truck, 31 models, seats match classic (83). `retroHall`: A-frame when `gableFront` (glass set back `I` = 0.12 under the roof edge so classic-placed signs and doors stand in front; `entryX` for an off-centre door; `entry: false` for dormers), else a low flat or `butterfly` wing with `H = h` so signs clear the roof. `BIG_SHELL.retro` maps Scandinavian paints via `RETRO_PAINT`; `bigModel` skips its bay window for retro. `retroFolds` = zig-zag canopy. Theme buttons `flex: 1 1 auto` so four fit on a phone. `building-preview.html`: 3D viewer of any themes side by side (`?b=<type>&t=classic,retro`), runs the slice of index.html from `const BTYPES = {` to `setBTheme` (keep those markers), pulling in missing helpers by name; 83 checks it loads. 125 and 139 count four themes.
- 3.11: published Nov 6 (GitHub run green on daa7685), Claude. Phil: large rental shops, bigger kids' camp and ski school, keep the tuning center, lessons a gentle nudge, models in all three styles. Live data (latest played day, 711 resorts): ski school full 40%, camp full 31%, rentals out 27%; up to 15 rental shops at one resort. `rental`, `school`, `kids` gained `tiers` (tier costs are increments: `sizeCost` sums them): rentals 12/20/36 stations, 260/480/960 pairs ($60k/$120k/$240k); schools 8/16/28 instructors ($75k/$160k/$300k) with `yard` = where instructors stand; camps 60/150/300 ($140k/$280k/$480k). `addBuilding` clamps a missing/odd tier to a valid one. Models: `bigModel(type, tier, theme)` with `BIG_SHELL` (classic `hall`, modern `modernVolume`, scandi `scandiHall`); each style's model function returns it for tier > 0, tier 0 unchanged. Lessons: `state.grads` (+AGENT per lesson, saved, in SIM_DEFAULTS, halved in `newSeason`); `lessonShift()` = up to 0.05 of the crowd from beginner to intermediate in `drawAbility` (about 0.025 after 6,000 lessons). Buildings menu: a tiered type is one `.bsized` card with a size button each (`pickB` + `data-tier`, full name as the button title); 125 and 139 read the new buttons. 82 counts 31 model pairs. Scenario 187 (its beginner-share check compares unrounded within 0.012; a rounded compare failed once on GitHub). Note: `node tests/building-styles.mjs` (not in CI) already failed on hotel/0 door calls before this change.
- 3.10: published Nov 6 (GitHub run green on 12adb09), Claude, with 3.9. Phil: realistic snowmaking, ponds optional ("they just increase capacity and are cheaper to operate than village water"). `VILLAGE_GUNS` 120 a night (live, last 30 days: 201 of 830 resorts use snowmaking; approx guns median 46, 75th pct 115, 90th 226, max 655, so about a quarter now run short until they dig a pond). `runSnowmaking` collects every wanting trail/guest area, `f = min(1, waterGuns() / want)`: each makes `f` of its snow and pays `f` of its cost; pond water first at `POND_PRICE` 0.55. `state.nightCost` gains `want`, `ran`, `pond`. Ponds are `world.ponds` (saved as `world.ponds`, NOT in `world.areas`, which code treats as learning areas unless hub/glade): painted with landMode `pond` through the area-draft code (`pondCellProblem`, `pondDraftInfo`, `commitPond`), 1.5 guns a square, $1,500 a square + $40k pumphouse. `digPond` sets `P.water` just under the lowest bank, cuts the bed, slopes the uphill bank and raises a low embankment so the flat water sheet's edge is always under ground; `P.orig` keeps changed heights so Fill in restores them. `PM` (pond mask) tints wet banks in `recolorTerrain`. `stylePond` (from `styleSnowVisuals`): depth colours, ice/snow when cold, open water by the intake when `P.smRan`, reeds in summer. Trails (`analyzeTrail`), buildings and lots (`footprintStats`) refuse ponds; leveling skips near them. `villageGuns()` is Infinity on match maps (`MOUNTAIN.match`) and the pond tool is hidden there: match orders for ponds don't exist yet. Entry: Landscape › Pond and Manage › Snow. Next ideas: pond level that drains and refills, ponds in matches. Scenario 186.
- 3.9: published Nov 6 with 3.10, Claude. Leveling is a draft (`levelDraft`: `ht0` copy, per-stroke `steps` with HT copy, cleared trees and cost, `snap` for one Undo step on Keep). Tint `COL.dug`/`COL.built` in `recolorTerrain` (no blue: ratings only). Undo stroke, Before/After (`levelCompare` swaps HT), Put it all back (`levelPutBack`: HT from copy, trees regrown, cash refunded), Keep it. Leaving via ✕ asks (`leaveLevelDraft`); `setTool` away, a Landscape mode change and `openDay` keep it quietly; `applySave` drops it. Not in matches (`levelDrafting`): the server's save can replace state mid-draft. Scenario 185.
- 3.8.4: published Nov 6 (GitHub run green on ff6c5da), Claude. Phil: undo doesn't always put land back. Measured on Juniper: one undo was exact on open ground and by the creek, but `restoreTerrain`'s old-save repairs (creek bed, roadbed `lerp` toward `HT0`) ran on every `applySave`, so every load and every undo (undo is `applySave` of a snapshot) pulled leveled ground beside the road back again: about 1 unit over 3 reloads, 0.06 by the creek. Saves now carry `tv: 1` and `restoreTerrain(b64, repaired)` skips the repairs for them; saves without it get them once. 23-undo checks ground beside the road through 3 reloads and an undo (fails on 3.8.3). Other undo complaints may have other causes: ask Phil for the exact steps.
- 3.8.3: published Nov 6 (GitHub run green on 4cc63d9), Claude. Phil's screenshot: long bright stripes across rival valleys at night on Ridgeline. The light map (`lmCanvas`, `MM_LIGHT.box`) covered only your own square, and the texture's clamp-to-edge smeared its edge across the ground past it; rival lamps out there fell off it. Now it covers `HALF + FAR_X` by `HALF + FAR_Z` (`LM_X`, `LM_Z`) at the old detail (`LM_K`, capped so the canvas stays at most 4096 px), and the shader masks anything outside the box. Games of your own are unchanged (1024 px, same box). Scenario 184.
- 3.8.2: published Nov 6 (GitHub run green on 24864db), Claude. Snowy's Ridgeline Beta Cup (slot 1, area 21) was painted round the Peak Express top station (-3.42, -89.42) without its own square (-3,-89), so the trails starting in the area lost the lift. `hubStations()` (before `refreshHubEdges` in `computeNetwork`) adds a station's square to a hub within 2 squares of it unless another area or the lot is there; it writes to `A.cells`, so it saves. `matchSig` counts each area's cells (length and sum), so free erase-only edits are sent and the server's done-check sees them. `tests/express-routing.mjs` lists `hubStations` in its sandbox functions (the first run failed on that). Scenario 183. Phil (Nov 6): fixes may be published on a green GitHub run without asking; fix and re-run on red.
- 3.8.1: published Nov 6 (GitHub run green on 69d3078), Claude. From Snowy: `skiInOut` also counts a trail passing the door within `trailHW + CONDO_REACH` (as condos). Removing a parking section asks first: `shrinkLotAsk`/`shrinkLotNo` open/close a `.confirm-box`; `shrinkLot` unchanged so the match server's orders still work; a tap within `LOT_ASK_GAP` (500 ms) of asking is ignored. Scenario 182; 55 and 150 click through the box; 131 now allows a newest What's new group with only fixes (its fixes fold opens).
- 3.8: published Nov 6 (GitHub run green on 33cd3d5), Claude. From Snowy's Ridgeline Beta Cup feedback: day 1 draws of 232 vs 562 became 137 vs 518 skiers and 142 vs 619 passes ($57k vs $247k), with no way back. `match/market.mjs`: `SHARP` 1.5 to 1.2, new `PASS_SHARP = 1` passed by server and runner as `splitSkiers`' third argument (passes in plain proportion). `index.html`: `trailsCount(open)` in `pullOf`; in a match each trail counts `clamp(len / 60, 0.5, 2)`, in your own game one each (goals unchanged). New scenario 181-match-balance. Watch match feedback: if a leader still runs away, the next lever is a short buzz after a big build, or `GROW`.
- 3.7.2: published Nov 5 (GitHub run green on fa7675f), Claude. Phil: "see all of your rivals on Ridgeline". The ground past a match map's edge was square, `FAR_E` (100 on Ridgeline) all round, but from an end valley (`ridge@0`, `ridge@3`) the furthest rival sits at `stripDx` ±240, x 200 to 280, past HALF + 100 = 212, so it had no ground. Now two margins: `FAR_X` (east/west) and `FAR_Z` (north/south), from `MOUNTAIN.farX`/`farZ` (falling back to `farE`, then 56); `FNX`×`FNZ` cells, rows `FNVX` long; `farOut(p, m)` is the "past the drawn ground" test. `stripFrame` sets `farX` to reach every valley plus 24 (192 at the ends, 112 in the middle) and `farZ` 72. Ground vertices: 225k at the ends, 166k in the middle (all 180k before). Crown Peak and the map viewer are unchanged (56/100 both ways). `focusScore` measures past the nearer edge, so the camera pans out to the far valleys. `?matchDemo=ridge@0` previews an end valley. Scenario 171 extended.
- 3.7.1: published Nov 5 (GitHub run green on d604c89), Claude. From Snowy (Snowy Summit, Ridgeback: all 15 parcels bought, 7 transit centers, a lift up the back from (37,-88)). (1) **Over the mountain:** with the north and east land bought, `baseReach`'s low-ground flood ran all the way round the mountain, so the backside was base (zone by `baseOf`): its lifts were `fromBase` and guests walked straight from the front lots over the ridge to them; bus riders took `nearestStation` by straight line. Probe on Ridgeback with all land: ~2,000 straight legs over the ridge in a day, 0 after. Fix: `baseReach` drops low cells whose straight line to every lot site climbs more than `BASE_HILL` (10) above the lot (cells within 20 of a site skipped). Measured: no change on default land on any of the six mountains or the two match maps; Lone Pine has 8 cells at 9, 0 at 12. Old saves with things on such ground: those lifts stop being base lifts, guest areas there lose `basePoint`. (2) `goCar`: bus/off-site riders go to a station at their own base (`baseOf`), else `crossTo` the other base when there's a way across. (3) **Corner walk:** `hubChoices`/`mealRoute` sent a guest to the area's single `A.basePoint` (the first base cell, a corner) before `baseDecision`. Now `hubExit(A, p)`: on a walkable base cell they decide in place; otherwise the nearest of `A.exits` (one walkable base cell per 6×6 block). 40% of base-area decisions walked >8 units to the corner before; 0 now. (4) Clump at stations: most likely base-shuttle waiters (`xbq`), which the station card didn't count; it does now, and a clicked guest says so. Not confirmed on Snowy's save (couldn't load it here). Scenario 181.
- 3.5.2: published Nov 5 (GitHub run green on ac98e22), Claude. Phil: placing a building in a match sometimes made a building already ordered for tonight look built. Cause: `commitBuilding` levels the pad and `refreshOnTerrain` redraws nearby buildings with `rebuildBuilding` → `addBuilding`, which didn't reapply `matchLook` (`rebuildLift` already did). Visual only: it stayed closed and the server still built it overnight. Scenario 150 checks the blueprint look survives `refreshOnTerrain`.
- 3.7: published Nov 5 (GitHub run green on a509c00). From Phil: a prompt near the end of a match season to open weekends only or end the season. `springAsk()` (from `openMatch` and each new day in `matchTick`) shows a `showCrisis` popup when you play your own running match, it's spring (`seasonEndOk()`), and the last report is an open day (`guests > 0`) that lost money; at most once a week per lobby/slot (`localStorage['mm.springAsk.<lobby>.<slot>']` = season:day, since the server's save replaces state). Weekends only sets the Quiet season plan (spring weekdays) to `hours: 'closed'`, keeps the old value in `ops.springShut` and sends the whole `ops` as an `ops` order; `newSeason` restores it, and a hand change to Quiet hours drops `springShut`. End the season → `matchEndSeason()` (shared with Manage › Snow). Scenario 180-match-spring-ask. (Claude, Nov 5)
- 3.6: published Nov 5 (GitHub run green on 0087bba). Match results popup, from Phil ("a popup on the title screen when a match they were in completed, with stats, rankings and a way to look at the mountain"). `loadMatchDone()` (from `renderSlots` and the title's 60 s timer, at most once a minute) reads your `match_players` rows, then their lobbies with `status = 'finished'`; ones ended (`mpEndsAt` = starts_at + days × day_minutes) over 14 days ago are marked seen without showing. `showMatchDone()` waits for the title with no `.modal-bg` open, reads resorts (summary only), players, `match_badges` and public profile names, fills `#mpDone` (`matchDoneHtml`: You won! / You came Nth of N, badge, `.podium` + `.mp-table`, your summary's figures) and marks it in `localStorage['mm.kotm.done']` (per device). Closing shows the next queued one; Look at the mountain → `openMatch`; All my matches → `openMp` with Past matches open. Players who left a match (user_id null) get none. No server or SQL change. Scenario 179-match-results. (Claude, Nov 5)
- 3.5.1: published Nov 5 (GitHub run green on 771bbb3). Match money while watching the day, from Phil ("back out and back in and my money isn't matching"). Cause: the corner showed the morning's cash plus what the *local* replay took in (`replayKeep` → `R.sim`), and each visit replays the day with new luck, so every re-entry gave a different figure, and the landing jump carried the difference. Now `pagePlay` (match/market.mjs) records `money`: `[game minute, cash − cash0]` every 5 game minutes plus the last moment before endDay's wages/upkeep, into `match_days.results.resorts[k].money`; `matchLag()` uses `matchTook(off.money, state.time)` (interpolated) instead of `R.sim` when present, so the figure is the server's own and the same on every visit. Older results fall back to `R.sim`. The match server picks up its part on its next restart from `main`; until then results have no `money` and the old estimate shows. Possible next step offered to Phil: readings every game minute and ticking (with the cash flash) instead of sliding. Scenario 150 and match/server-test.mjs extended. (Claude, Nov 5)
- 3.5: published Nov 5 (GitHub run green on 74932a7). 5-minute turns, Phil's call (no warning note in the form: "people know what they are getting into"). `MP_TURNS` gains 5; stats.html turn select has 5 minutes. `supabase/match-fast-turns.sql` (LIVE: Phil ran it Nov 5, before Publish) replaces `match_create`, `match_create_on` (from match-seasons.sql) and `admin_match_turn` with the same arguments; only the turn check changes (5, 10, 15, 30). 6 checks in `tests/sql/match-fast-turns.sql`; seasons and official-seasons SQL tests still pass after it. Before it's run, the form says "5-minute turns aren’t switched on yet" (fake DB `d.slowTurns`). Live day in a 5-minute turn: lifts to 4 PM in 3 min (speed about 2.7), evening in 100 s (about 3.6, under the 4 cap; a longer evening catches up in steps). Live data Nov 5: 3 of 4 player matches chose 10-minute turns, none 30; about one order per match day. Scenarios 146, 150, 151, 162, 165, 178 pass. Shipped with the side-by-side server (entry below). (Claude, Nov 5)
- Match server side by side: published Nov 5 with 3.5 (step 1's run green on f0347af). `tick` starts each due lobby as its own job (`runLobby`, tracked in `busy`), up to `PARALLEL.max` at once (`MM_PARALLEL`, default 2), latest-due first; a lobby still playing is skipped, not started twice. The server loop calls `tick(..., { wait: false })` so a slow day (First Beta Cup: 67 s average, 112 s worst per day on live, Nov 5) doesn't hold up other lobbies; tests call it with the default wait. An update restart waits for `settle()`. `HOOKS.beforeDay` lets server-test slow a lobby. The match server is a Hetzner **CAX11** (2 ARM vCPUs, 4 GB RAM, Phil, Nov 5): a match already plays its resorts in parallel, so 2 at once is the limit to start with; memory (one Chromium tab per resort) is the tighter limit. Step towards 5-minute turns (Phil asked, Nov 5); step 2 is the turn option plus SQL. (Claude, Nov 5)
- Official seasons: published Nov 5 with 3.4.1 (GitHub run green on 07a2b79). stats.html's Length offers Two seasons (363 days) and Three seasons (558) (`K_LENGTHS`, `K_SEASONS`). After `admin_match_lobby`, `admin_match_seasons(lid, pseasons)` (new, `supabase/match-official-seasons.sql`, LIVE: Phil ran it Nov 5; Phil-only, open lobbies only, sets `seasons` and `days`) gives it its seasons; if that function is missing the new lobby is closed again (`admin_match_close`) with "Not made: run …", so it can't start as one 363-day season. Match table headings note 2 or 3 seasons. 7 checks in `tests/sql/match-official-seasons.sql` (throwaway Postgres 16); scenario 151 extended. (Claude, Nov 5)
- 3.4: published Nov 5 (GitHub run green on ecf8f41; run 448 on aa5c233 failed only 70-roadmap, which also failed on main since Multiplayer moved to Done: the test now votes on `more-match-mountains`). Branch `ccr-70ecf160-mpeu82`; Phil's choices Nov 5: one summer turn, later seasons start Nov 15 in pre-season, total profit wins, 1/2/3 seasons on offer). Calendar in `match/market.mjs` (`SEASON_ONE` 168, `SEASON_MORE` 195, `matchDays`, `seasonOf`) and mirrored in the game (`MP_MORE`, `mpDays`, `mpSeasonOf`, `mpQuiet`, `mpDayText`): season 1 is days 1–168; each later season is a summer turn (`PAGE_SUMMER`: `endSeason`/`enterSummer` for everyone, no skiers, no cost), the summer night (`PAGE_NEW_SEASON`: the game's own `newSeason()`, 199 days of summer upkeep at the off-season rate plus loan interest, counted in profit; weather re-shared), then 193 played days (Nov 15 to May 26). So 2 seasons = 363 days, 3 = 558. Summer is its own turn so the last day of a season can still be watched live (the replay's `openDay` would call `newSeason()` on a summer save; `startReplay` and `canWatch` now refuse in summer/quiet turns). `match_days` rows for quiet turns carry `summer: true` (and `newSeason: true`); `summary.seasons` holds each season's profit (sum = `summary.profit`), `summary.season`/`summer` from `PAGE_SUMMARY`. A fresh late joiner copies the reference resort's season and summer. `replayRewind` now steps back on pre-season days too (was `day > 0`). SQL `supabase/match-seasons.sql` (LIVE: Phil ran it in the SQL editor Nov 5, before Publish; harmless to the live game, which only sends 168): `match_lobbies.seasons` (default 1, check 1–3), the table's `days` check widened from 400 to 600 (drop and re-add `match_lobbies_days_check`, only looser), `match_seasons_in(pdays)`, and `match_create`/`match_create_on` replaced with the same arguments: 168, 363 or 558 days. 13 checks in `tests/sql/match-seasons.sql` on a throwaway Postgres 16 (passes; safe to run twice). After it, match-maps.sql's and match-season.sql's own length-message checks fail (expected, the message changed); multiplayer, late and abandon tests pass; match-options.sql's "late joining off" check fails with or without this file (already failing). Official lobbies: `admin_match_lobby` doesn't take seasons yet; set `seasons` and `days` by hand in the SQL editor for now. Server-test (80 checks) plays a two-season lobby across the summer and to the end; scenario 178-match-seasons (form, older database, summer turn on the match screen, standings); 146, 147, 150, 162, 165 pass. Not yet tested: a real resort playing a whole second season on the live server. A headless prototype: a starter resort's summer upkeep was about $198K, and it reopened on the first good November snow. (Claude, Nov 5)
- Roadmap (Nov 5, Phil): Multiplayer card moved to Done (data-idea `multiplayer` kept). New topic `#multiplayer` with cards `multi-season-matches` (Planned), `more-match-mountains` (Planned) and `match-setting-votes` (Exploring). (Claude, Nov 5)
- 3.3: published Nov 5 (GitHub run green on 11ec57d). Phil asked to see rivals' parking traffic. `rivalLot` collects each rival's turned parking spaces into `sl.stalls` (ranked fill order, nearer first); `drawRivalCars` fills them during the replay from `RIVAL_SKI.share` at 2.4 skiers a car on a morning-arrival / afternoon-leaving curve (`rivalLotFill`), night skiers' cars only after close. Parked only, main-lot sections only, so a full lot is the most it shows (off-site lots, hotels and buses aren't drawn). Checked in `156-match-evening`. (Claude, Nov 5)
- 3.2: published Nov 5 (GitHub run green on ef4cb15). From Adum888's feedback. `fairTicket()` (next to `ticketOn`) is the usual lift ticket for this resort: $65 floor, rising with reachable trails, lift capacity and reputation, capped at $125 (a 26-lift, 110-trail resort hits it). Daily demand, the plan letdown check and season pass buyers (scaled from $399) compare against it, and Prices shows it. Matches need no server change: each resort's own page works out its own demand before `splitSkiers`, so a big resort at $120 still wins skiers from a $65 starter hill; the match server picks it up on its next restart from `main`. Parking tips now name Manage › Operations. Scenario 177 checks it (about 100 s, mostly `bigBuild`). If match plan syncing ever changes, add a parking-sections check to 161. (Claude, Nov 5)
- 3.1.4: published Nov 5 (GitHub run green on d81e8a7). Wide title screen: the Community card folds to one row (`communityCard(fold)` returns `<details class="cc-fold">`, open state in localStorage `mm.commOpen`), so the Coffee and Roadmap cards fit; phones keep the full card in line. Scenario 75 checks it. (Claude, Nov 5)
- 3.1.3: published Nov 5 (GitHub run green on 84c420b), from Adum888. Live-day replay was one day off: match saves are the next morning, so the replay showed the next date and weather with the day before's crowd. `replayRewind()` steps back a day (see Decisions and lessons). A one-day plan picked while watching now targets the right day. Lift panel says why no upgrade fits (`liftUpgradeSection`). Client-only: the match server needs no restart for it. Local `main` in this container was stale and diverged; published with `git push origin <branch>:main` (a fast-forward). (Claude, Nov 5)
- 3.1: published Nov 5 (GitHub run green on 016238f), from James Rothman's idea, Phil's call on both modes. After Mar 31 `seasonOver()` asks `springLoop()`: `flowSets(springTrail)` (the reach and return sets lifted out of `computeNetwork`, filtered to trails with `snowOk`; learning-area lines don't count; with a filter, a hub atop a base lift isn't home) must hold a trail both reachable and returning. `state.springRule === 'avg'` keeps the old 18-inch average: the match server sets it in `openResort` for lobbies whose `starts_at` is before `SPRING_LOOP_FROM` (2026-11-05T01:05Z, the publish time) so running matches don't change rules. Ending the season: Manage › Snow (`seasonEndBlock`, overnight only, yes/no), `seasonStats.shut`, `endSeason()`; in a match an `'other'` order `{ seasonEnd: true }`, done by `matchSeasonEnd()` on the server before the day plays (on the player's screen it only sets `matchView.seasonEnd`). Season report says why it ended (`seasonEndWhy`). `tests/express-routing.mjs` copies functions by name, so `flowSets` joined its list (the first run failed on that). Scenario 174; server-test has three new checks. (Claude, Nov 5)
- 3.0: published Nov 4 (GitHub run green on 1dbfbf7; rebased onto ca0a788's itch.io link fix before publishing). Mesh fences, from Phil (decoration only, a real cost, drop the old fences with an explanation). New decor `mfence`, a chain like string lights: `CHAIN_TYPES`/`isChain`, per-type `CHAIN` (max posts 30, $40 a unit of mesh vs string lights' 16/$200), `chainCost(pts, type)`, `evalChain(chain, type)`; $120 a post, $1 a post a day (`bspec`). `modelMfence`: stakes every ~0.8 units, a mesh strip following the ground (`FENCE_TEX`, an oval hole per tile, 4 rows; transparent + alphaTest, as see-through textures must be; `userData.noShadow` keeps it out of shadows; a little emissive so the colour stays bright). Colour: `B.hue` into `FENCE_COLS` (orange, blue, red, green, black), picked on the card with the `bulbHue` action (so matches already relay it), remembered in `fencePick`; blueprints carry `hue` (`planData`, `buildPlan`). Matches: `commitBuilding`'s build order now carries `pts` and `hue`; `pageOrders` (match/market.mjs) and `matchApplyPending` build chains with `evalChain`. That also fixes string lights in matches, which arrived as one pole. Guest areas: `areaFence` draws nothing for hubs, the Boundary fence switch is gone (card points to the mesh fence); `fenced`/`noFence` stay in old saves, unused (25 of 123 resorts with guest areas had it on in the last 30 days). Scenario 173-mesh-fence; 114 and 116 updated; 20 related scenarios and match/server-test pass. (Claude, Nov 4)
- 2.99.1: published Nov 4 (GitHub run green on 41b7156). Faster days on two-base resorts, from Papasfritas's feedback ("fast forward through day is very slow"; Pico Blanco, Ridgeback, 14 lifts, 36 trails, ~4,000 guests). Profile of their public save: 40% of sim time in `crossCost` → `villageLifts`/`zoneStations` (rebuilt from every lift and building on each call, thousands of times a game minute). `crossSites()` now works out village lifts' bases, base lifts' bases (`vBase`) and stations by base once per `simStep` (`simStep` wraps `simRun`, sets `xStep`, clears `xBases`); open/wind/`bldOpenNow` still checked live; outside a step it's computed fresh. Skip of their day: 132 s → 59 s in this container, report/cash/rep hash identical. Also measured: 2.96's link trails made that day ~20% slower (105 → 128 s on 2.95.6 vs 2.96), not looked into. Their other note ("ran in other tabs yesterday, not today"): the day only advances in `requestAnimationFrame`, which browsers stop in hidden tabs, so it never ran in the background; Skip uses timers, which background tabs throttle to once a second (then once a minute). Phil decided (Nov 4): the game stays paused in hidden tabs, as that keeps things fair; don't add background play. Scenarios 112, 127, 128, 155, 78, 79, 84, 93, 99, 32 passed. (Claude, Nov 4)
- 2.99: published Nov 4 (GitHub run green on 782c8d6). Leaving a match and claiming a left resort, from Phil ("abandon matches, replace the restart button; another player may claim the abandoned resort; the new owner needs something to help start it off"). `supabase/match-abandon.sql` is LIVE (Phil ran it Nov 4) (27 checks in tests/sql/match-abandon.sql on a throwaway Postgres 16; multiplayer, late, options and maps tests still pass after it). SQL: `match_players.abandoned`, `left_by uuid[]`, `rescue_due`, `rescued`, `claimed_by uuid[]`; `match_abandon(lid)` (running only: user_id null, abandoned, left_by += you, so the 3-match limit frees and it isn't "played"); `match_claim[_key](lid, pslot, rname[, pkey])` (named profile, until day `days*3/4`, password, 3-match limit, not in a match you left, sets `rescue_due = not rescued`, `rescued`, `claimed_by`); `match_join_late_key` skips abandoned rows; `match_record_more(uid)` → (rescued = claims, abandoned = matches left) for profiles. Server: an abandoned resort is shut (alone 0, `MOTHBALL` stashes cash/debt/rep/accumulators and `world.plans`, put back after its `pagePlay`, result zeroed with `shut: true`), news when it's left; on a claim (`summary.abandoned || p.rescue_due`) it's renamed and, if `rescue_due`, `RESCUE`: debt 0, cash ≥ `RESCUE_CASH` 500k, rep ≥ 1, `bankrupt` false, summary profit max(0); `rescue_due` cleared after the rows save. Orders apply only from the slot's current owner ("sent before the resort changed hands"). `finish`: badge and `place` only for players who held the resort ≥ half the season (`long`). Client: menu `mReset` is Leave this match in `matchPlay` (`matchLeaveButton`, `abandonMatch`); match_players read with `select('*')` so it works before and after the SQL; live cards list `.mp-claims` with summary cash/debt/profit and a claim form (`joinForm(..., claim)`, `MP.claimFor`); standings tag "left"; `matchRescue()` previews the fresh start for the claimer until the server's `summary.rescued`/`claimedDay` shows it (also skips the replay's cash gap); profiles show "Resorts rescued · Abandoned". Scenario 172-match-abandon; server-test has a Leave Cup. Same branch, from Phil: Profile link in the window's help row (`data-mp="profile"` → `openCommunity('profile')`), How it works (`MP_INTRO`) rewritten; standings names (`mpWho`) open `openCreator(uid)` (`data-mp="who"` in the window, `data-action="matchWho"` in the match sheet), and `loadKotmRecord` also reads the profile's name so a player with no public resorts isn't shown as private. Unique player names: `supabase/profile-names.sql` is LIVE (Phil ran it Nov 4) (unique index on `lower(btrim(name))` and `set_profile` raising `name_taken`; live had 28 profiles, 28 distinct names on Nov 4; 6 checks in tests/sql/profile-names.sql); the game says "Another player is already called X" (`nameTaken`). (Claude, Nov 4)
- 2.97.6: published Nov 4. Profit views: `bldSort`/`profitMap` join sheetAct's visiting allow-list (spectators and plain visits; view-only); during an open day, `bldsList` adds "Last day $X" (`yp`) beside the live text when sorted by profit/type or with the profit map on (single player too); `.lrow .l2 .neg` red. Scenarios 155 and 159 extended. Phil: "get rid of What next all together for King of the Mountain". The button was already hidden for players (`body.matchplay .tips-btn`, 2.97.2); now also `body.matchview`, and `select()` turns `kind: 'advice'` into null while `matchView` exists, which stops the welcome card a late joiner on an empty slice got (its starter buttons were blocked). The day report's Tip line stays. Scenarios 168 (fails without the fix) and 155 extended. (Claude, Nov 4)
- 2.97.5: published Nov 4. From Phil: upgrading in a match swapped the lift at once (liftUp was in MATCH_PAUSE: pause, upgrade on screen, then the resumed day used it). Now `matchGate` hands liftUp to `matchUpTonight`: sends the same `other` order, pays now, notes `matchView.ups` (lift id → type), leaves the lift; `liftUpgradeSection` says "Becomes a … tonight". `matchApplyPending` doesn't apply liftUp orders with `applied_day` null (pays and notes them instead); ones the server marked done still apply. Server unchanged (matchDo). Scenario 159 updated. (Claude, Nov 4)
- 2.97.4: published Nov 4. From player feedback on Silver Lake (Juniper, 15 placed racks, "none ever get used"). Their last day: 443 pairs in the snow, 158 at Silver Lake Grill, whose four racks stood 3.0–5.0 units from its door; `pickRack` only took racks `< RACK_R` (3, 30 m), so none counted. Now `RACK_R` 5 (50 m, `<=`); `rackChecks(at)` (via `rackServes`) ticks the doors a rack serves, in the placement preview's `.b-preview-result` (that part refreshes as the preview moves) and on the rack's card; placed racks count pairs in `today.visits` ("Pairs left today"); advice and desc say 50 m. Replay of their save at 4,552 guests: snow 144 → 59 (Grill 82 → 0; the rest are full or 90–135 m away). Placed racks only fill once the door's own rack is full (Main Lodge holds 372, so its three racks never fill): unchanged, the card says so. Scenario 132 extended. (Claude, Nov 4)
- Privacy policy, Nov 4 (docs only, no version): new King of the Mountain section (player names, public match chat kept after a match, reports/mutes/moderation, badges, orders, hashed match passwords) and Hetzner as a provider. It promises chat-message removal on request: no in-game tool, so delete from `match_messages` by hand. (Claude, Nov 4)
- 2.94.3: published Nov 3 (related scenarios 131, 154, 147, 01 passed; full run was in progress on 1b45008). What's new tabs, from Phil. `#wnTabs` (Updates / King of the Mountain); `wnGroups(list, kotm)` is the old day/week folding, used for both (KOTM lines through `kotmText`). Each tab's badge counts versions newer than `mm.seenVersion` when the card opened (`openWhatsNew.fresh`); `openWhatsNew()` opens on KOTM when `matchView`, `openWhatsNew('all'|'kotm')` switches. The old closed `.wn-kotm` fold is gone. Scenarios 131 and 154 updated. (Claude, Nov 3)
- Title right-hand column (Phil, Nov 4, same branch, from an Android tablet on its side, about 1000×505 CSS px in Chrome): the community card only docked at ≥640 px tall, so it fell in line under the first mountain. Now `#titleComm` and `.tcards` share a `.tside` wrapper: `display: contents` on narrow screens (layout as before), and at `(min-width: 900px) and (min-height: 440px)` (also `WIDE_TITLE`) an absolute right-hand column, community at the top, cards pushed to the bottom (`margin-top: auto`), scrolling instead of overlapping when short. Scenario 75 checks 1000×505 too. (Claude, Nov 4)
- Title screen (Phil, Nov 4, same branch): `#mpCard` moved out of `.tcards` to a big `.mphero` card (Crown Peak picture, New · Beta tag, Play pill) just above `#titleSlots`, on phone and desktop; the old `.mpcard` styles are gone. The orange `#newMtn` pill is always hidden now (Phil: "doesn't need to be there with the new card"); a flagged lobby with room shows on the card instead, as `#mpFlag` ("Join Winter Cup · 2 spots left"). Scenarios 146 and 157 read `#mpFlag`. Scenario 157 updated. (Claude, Nov 4)
- No computer players in multiplayer (Phil, Nov 4, same branch): `SETTINGS.computers = false` in match/server.mjs, so `startLobby` never adds computer resorts whatever `lobby.computers` says; matches already running keep theirs (still played, still taken over by late joiners). server-test turns it on for the older checks and adds one for a new match with none. Make a match has no Computer players choice (sends `pcomputers: false`); lobby cards show only late joining. stats.html: computer and kept-profit boxes and chips removed; Late joining box is `latejoin` (the `late` field is the cut-off day). Scenarios 146, 147, 151, 165 pass. (Claude, Nov 4)
- 2.95.1 (same branch, with 2.95): `CLOUD_GAP` 150 s → 300 s. Supabase warned the Disk IO budget was nearly used up (Nov 3). pg_stat_statements since Oct 16: `mountains` upserts were ~69k calls and ~11.3 GB of WAL (whole save rewritten, ~110–190 KB each); everything else was far smaller (auth ~100 MB, match_resorts ~18 MB). Leaving, hiding the page, the title screen and Save now still upload at once. Next step if needed: upload only what changed, or a bigger compute. Scenarios 137, 24, 88, 40 pass. (Claude, Nov 4)
- 2.95: published Nov 4 (full GitHub run green on f17895f; the match server picks it up on its next restart from `main`): player matches, from Phil ("users create custom matches; mine from stats are official tournaments with badges; just played/won for regular; 10, 15 and 30-minute turns; public and private, private locked by password"). `supabase/match-custom.sql` (LIVE, Phil ran it Nov 3; 25 checks in tests/sql/match-custom.sql, and the other five match SQL tests still pass after it, run twice): `match_lobbies.kind` ('official' default, so every old lobby is official; 'custom'), `created_by`, `locked`; `match_players.place` (written by the server at the end); `match_lobby_keys` (salted sha256, RLS on with no policies or grants, so unreadable). `match_create(pname, pstarts, pminutes 10/15/30, pdays 7/14/28/56/84/168, pslots 2/3, pcomputers, ppassword, rname)` checks a named, signed-in profile, `match_clean` name, start 5 min to 3 days ahead (rounded up to a whole minute), one open/running custom match per maker, at most 20 custom matches open/running in all (server load), the 3-match limit, then joins the maker. `match_join_key` / `match_join_late_key` take the password; `match_join` / `match_join_late` keep their arguments and now call them with null, so a locked lobby refuses them. `match_cancel` (maker, before start), `match_record(uid)` (played = finished; won = place 1, or an old 1st-place badge, with 2+ real players), owner-only `admin_match_turn`. Server: badges only when `kind !== 'custom'`; notes every place (skipped quietly if the column is missing); wakes just after each whole minute instead of sleeping 60 s after a tick, so 10-minute turns start on time. The live day was already proportional to `day_minutes` (DAY_PART/EVE_PART), so shorter turns needed no client timing change; replaySync's speed stays under its clamp of 4 (10-minute turn, evening to 10 PM ≈ 2). Client: Make a match form in Your matches (`MP.mk`, `.seg` choices, `makeForm()`), Official pill (trophy line icon) and official lobbies first, "Player match by <public name>" with a lock, password field in `joinForm` for locked lobbies, Cancel this match with a yes/no, `kotmRecordHtml`/`loadKotmRecord` on creator pages (badges then "Matches: N played · M won"). stats.html: A new day every (30/15/10, via admin_match_turn) and an Official / Player match chip per lobby. Scenario 165-match-custom; server-test has three new checks. (Claude, Nov 3)
  Then, from Phil: Crown Peak picture at the top of the window (`.mp-hero`) and on every lobby card (`.mp-pic`, `MP_PHOTO[l.map]`), from `img/crown.jpg` (made by `tests/capture-crown.mjs`, fog off, 720×450). Computer players and Late joining as On/Off choices in Make a match (since removed: no computer players) and shown on every lobby ("Computer players off · No late joining"). `supabase/match-options.sql` (LIVE, Phil ran it Nov 3; 8 checks in tests/sql/match-options.sql): `match_lobbies.late` (default true), `match_join_late_key` refuses when false, `match_options(lid, pcomputers, plate)` for the maker before the start, owner-only `admin_match_late`. The game calls match_options after match_create only when late joining is off. stats.html: Late joining box when making a lobby and a Late joining chip per lobby.
- 2.94.2: published Nov 3 (full GitHub run green on a654930; reaches matches once the server restarts on `main`). Condo sales in watched match days, from Snowy's Peak in First Beta Cup chat ("number sold goes up during the day, then resets at night; a townhouse sold but the cash didn't arrive"). The watched day replays the server's end-of-day save, which already has the morning's sales, and `condoMorning` rolled sales again with its own luck (toast, `C.sold`++, and since 2.94.1 money in the corner), all undone when the server's save loaded. Now `condoMorning` sells nothing while `replaying()`; `startReplay` reads the server's `state.lastReport.condo` before openDay, adds its `sales` to `replay.sim` and names them in the day's toast. Server data checked: Snowy's Peak has 7 homes sold for ~$3.2M in the save, so real sales did arrive. Scenario 164-match-condos. (Claude, Nov 3)
- 2.94.1: published Nov 3 (full GitHub run green on cf640f8; reaches matches once the server restarts on `main`). Live match money, from Phil ("money just slides to where it will end up, feels fake"). `matchLag()` no longer interpolates by clock; the corner shows the morning figure plus the watched day's own takings: `replayKeep(run)` runs sim steps (openDay, `replaySync`, the frame loop), adds their cash change to `matchView.replay.sim` and puts real cash back (only if the replay is still the same, so the server's save isn't overwritten when the day ends inside it). The server's pass sales (`off.passes`) are added at the start. Wages/upkeep/overnight costs come off when the day ends and the official save loads, like single player. The local replay and the server use different luck, so the landing jump also carries that difference. Scenario 150 updated. Also from Phil ("the next day never seems to come"): `matchCountdown()` puts a by-the-second countdown in the top bar between days (`tbClock`/`tbSub`; "Day N is starting" once due; "Live" with a `data-watch` Back to the live day button while today is paused). The match timer now ticks every 10 s once the next day is due (20 s otherwise, no overlapping ticks); a new day clears `matchView.paused`; `startReplay` no longer marks a day as "nobody came" when the day's results didn't load. Scenario 162-match-countdown. Then shared evenings, from Phil ("everyone's night begins at the same time; watch my rivals' night and après even if my resort is closed"): `sharedEnd(own)` = the latest of your plan's end and each rival's (`rivalEnd(sl.eve)`, as dayHardEnd: apres + 10, night + 30); `replayEnd`/`matchView.replay.end` use it, so the clock (`replayClock`) is the same for every player. `replayHold()` keeps your watched day from ending (simStep's endDay check) before that end. Zero-share days (Stay closed, nobody came): `startReplay` plays a `shut` replay (openDay with demand 1, then empty schedule, `closeAt = DAY_OPEN`, buildings closed) as long as any resort had skiers; the timebar says "Closed today · watching your rivals" / "Closed for the night · your rivals’ evening is on". The server is unchanged. Scenario 163-match-shared-evening. (Claude, Nov 3)
- 2.94: published Nov 3 (full GitHub run green on 83a7e9e). Terrain parks and blueprints in matches, from Phil. That's every single-player build action; the allow-list now only blocks things that make no sense in a match (waitWeek, auto, title/community buttons). Parks: `matchParked` sends `other` `{ park: { op: build|move|remove, sel (trail ref), type, at, off, fid, fat, from } }`; `matchPark` finds a feature by id, else type and `at`, checks `featProblems` and pays as `parkBuild` does (`featMove` factored out). The tpark tool isn't a live tool, so it pauses the live day. Blueprints: each gets a `uid` (`matchUid`, saved via `planData`, factored out of saveData); `saveBlueprint` sends `{ plan }`, list actions send `{ planOp: { op, uid, at (new index), paused } }` (states, not toggles). The server keeps them in the save and its own `nextDay` → `executePlans` builds them after each day; `executePlans` returns early when `matchPlay`, so a player's page never builds (it would send build orders). Build now is night-only (hidden while the day plays). Scenario 161-match-parks-plans; server-test day 1 has a blueprint café. Also from Phil: **Stay closed** in matches is a third `hours` value, `'closed'`, in an ops plan (offered only with `matchPlay`); `planShut()` reads today's plan and `PAGE_ALONE` (market.mjs) returns day 0 for it, so `splitSkiers` gives that resort nothing and `pagePlay` calls `waitDay()`. Server-test day 3 checks it. Chat: `.mpfab.unread` flashes (`mpflash`, off with reduced motion); `mm.chatSeen` in localStorage keeps the last read message per lobby (`mcSeen`), so messages from while you were away count as new; the first visit counts everything as read. Spectators in a match see the crown, not the eye (the eye is for plain visits, which have no chat). (Claude, Nov 3)
- 2.93: published Nov 3 (full GitHub run green on d1353ed). Moves in matches, from Phil. `matchMoved(kind, o, to)` sends `other` `{ move: { kind: lift|trail|shape|bld, sel, ... } }` (lift: a, b; trail: pts, width, grade, ws; shape: ws; bld: x, z, rot, turn); `matchDo` hands `p.move` to `matchMove`, which re-runs evalLiftMove/evalTrailMove/evalShape/evalBuilding(mover) and applies with the factored-out `doLiftMove`/`doTrailMove`/`doBldMove`/`applyShape`. No market.mjs change (it already passes `other` to matchDo). Move/Edit route/Widen/Rotate buttons use `overnightOk()` and are in MATCH_PAUSE. Fixed: `turnBld` was allowed but never sent, so turns were lost overnight. Moves show in the watched day at once (not closed like new builds). Builds made during the live day (and pending orders shown in the watched day) look like blueprints: `matchSoon` adds `kind:id` to `matchView.pend`, `matchGhost` swaps lift/building meshes to a per-object `BLUEPRINT` clone (re-applied by `matchLook` in rebuildLift/restyleBuilding), `styleTrail` paints pending trails blue; the panel gets "Blueprint: built tonight" in `renderSheet`. `matchPending`/`matchLook` are try-wrapped function declarations because styleTrail/rebuildLift run at load, before `let matchView` (TDZ). The day's reload restores the real look. Left: terrain parks, Plans/blueprints. Scenario 160-match-moves; 148/153/159 now use a blueprint as the still-blocked example. (Claude, Nov 3)
- 2.92: published Nov 3 (full GitHub run green on 8bee9dc; reaches matches once the server restarts on `main`). Match parity, from Phil ("round out multiplayer with feature parity"). Added to the allow-lists: `liftUp`, `midBuild`, `midRemove`, `offsiteBuy`, `offsiteClose` (MATCH_ACTS, sent as `other` and redone by `matchDo`); `liftUpOpen/Close`, `midOpen`, `bTheme`, `bldSort`, `profitMap` (MATCH_ACTIONS); `bldTheme` as a knob (`B<id>` gets a 5th value, the style; older pages send 4, so it's skipped when undefined). Mid-stations carry `mid` (the spot on the line) and `matchDo` builds them with `addMid` (factored out of `buildMid`, no tool needed). Upgrades, mid-stations and off-site parking are in MATCH_PAUSE (riders/cars in use); `matchPause` reopens the upgrade choices (`liftUpFor`) before re-pressing. Panels use `overnightOk()`, restyles `shut()`. Still missing from single player: moving lifts/trails/buildings, Edit route, Widen or narrow (trail shaping), terrain parks, Plans/blueprints. Each needs its own payload (geometry), not a button press. Scenario 159-match-parity; 134, 71, 145–156 and server-test pass. (Claude, Nov 3)
- 2.91.1: published Nov 3 (full GitHub run green on fee9ed9). From Phil ("money stuck on $8,742 in the First Beta Cup"). The server was fine (his MQ MP Resort lost ~$10k a day; day 39 took it to $0 and the bank covered $1,139). On screen, the live day loads the server's end-of-day save and undoes the replay's takings, so cash sat still for the whole 30-minute slot. Now `matchLag()` (display only: `cashNow()`/`debtNow()` in `cashText` and `updateCash`) shows real cash less `replay.gap × (1 − p)`, p = share of the day by clock (`DAY_OPEN` to `replay.end`); `state.cash` and what building is checked against are unchanged. The gap comes from the day's result: `pagePlay` (match/market.mjs) now returns `cash0`/`debt0` (morning figures, after overnight orders); older results fall back to the day's profit. The server sends them once it restarts on `main`. Scenario 150 extended; match/server-test.mjs checks cash0/debt0 add up to the profit. (Claude, Nov 3)
- 2.91: published Nov 3 (full GitHub run green on 3eea765). From Phil. Leaderboard likes: `social_counts` returned a row for every public resort (1,364 on Nov 3) and PostgREST caps lists at 1,000, so ~a quarter of resorts got no likes on the boards. `loadBoard` now asks `.or('likes.gt.0,visits.gt.0')` (101 rows), and fetches liked resorts older than the newest 500 so they reach Most liked. Fake DB caps rpc lists at `maxRows` (1,000) and supports `.or(col.gt.N,…)` and `.in` on mountains. Visit menu: `#visitLikes` ("❤ 3 likes", fresh per visit via `social_counts().eq`); the badge (mountain name) opens the eye/crown menu while visiting or watching. Chat: `MC.stick` is kept by the list's scroll events; `mcEnd()` puts the list back at the newest after any redraw (also in `renderSheet`, again after a frame and 350 ms for the phone keyboard); `mcPatch` updates `lastSheetHtml`. Couldn't make Chromium lose the place, so the cause on Phil's phone is a guess (Safari focus/keyboard). Also: `mReset` refuses in `matchPlay` (it cleared the local copy of your own active resort, blanked the match view, and leaving then sent default prices as a match order). Matches have no restart or leave once running: `match_leave` only works while a lobby is open; a slot stays the player's, and `match_join_late` only takes computer (`user_id` null) or empty slots. Scenario 158-chat-scroll (live day, computer and two phone sizes, plus the reset refusal); 06 and 41 extended. (Claude, Nov 3)
- 2.90.1: published Nov 3 (full GitHub run green on 9535bb8). from Phil, for the Second Beta Cup. The title screen's orange `#newMtn` flag now names the soonest open lobby Phil flagged that has room (`LOBBY_FLAG`, `loadLobbyFlag` at most once a minute, `lobbyFlag()` draws it): "Second Beta Cup · 3 spots left", for everyone, even after they've opened the mode; otherwise the old New tag until first opened. Opens the Multiplayer window. Flags are per lobby: `supabase/match-flag.sql` (LIVE, Phil ran it Nov 3: `match_lobbies.flag` default false, owner-only `admin_match_flag(lid, pflag)`; 8 checks in tests/sql/match-flag.sql on a throwaway local Postgres). stats.html: "Flag it on the game's title screen" box when making a lobby (ticked by default) and a "Title screen flag" chip on open lobbies. Without the column the game's query fails quietly and nothing is flagged. Scenarios 157-lobby-flag, 146 and 151 updated. (Claude, Nov 3)
- 2.90: published Nov 3 (full GitHub run green on e93e8a5; reaches matches from the server's next restart, as it follows `main`). evenings in matches, from Phil ("night skiing and après in multiplayer, keep 30-minute days"). The server already played night/après in full (`pagePlay` runs to the end of the day); only the live replay stopped at 5:15 PM. New clock: `replayClock(l, at, end)` is piecewise: 8 AM to `DAY_CLOSE` over `DAY_PART` (18/30) of the slot, then to `end` = `plannedEnd()` (the plan's `dayHardEnd()`, fixed as `matchView.replay.end` once the day opens) at `max(day pace, (end − 960) / (EVE_PART − DAY_PART))`, so done by 28/30. No evening plans: over at 5:15 PM, ~21 min in. `replaySync` aims at the clock 20 s ahead. Rivals: `rivalEvening(clock, w)` reads their plan for today (night end, après end); after `DAY_CLOSE` their ghosts (`home` 60%) go after their run unless night skiing on lit trails/lifts (`R.lit` = lit trail starts at the top); unlit lifts stop once empty; `drawLightMap` adds their trail pools (`sl.lamps`), lit terminals and open venues; windows via `rivalBldLit`. `dayKind(day, event)` takes a rival's event. Rival ghosts now run on game time (`gs = dt * GS_PER_REAL * state.speed`): skiers at `SKI_SPEED` ±15%, lifts as `stepLift`; before, skiers were ~1.7× and lifts ~1.1× your own. Scenario 156-match-evening; 150 updated. (Claude, Nov 3)
- 2.89.1: published Nov 3 (full GitHub run green on 0fbed6e). Site slowdown on Nov 3 (15:34–15:39 UTC, requests timing out at 58 s, everything slow at once) traced to the `mountains` upsert: 59k calls, ~104 ms each, most DB time since Oct 16; each upload rewrote ~100 KB, mostly `save.photo` (16 GB of WAL for a 170 MB table). Now `mountains.photo` (new nullable text column, check < 200,000 chars) holds the photo; `cloudSave` strips it from `save` and sends it only on the first upload per slot per page load, or when changed and `PHOTO_GAP` (30 min) has passed or on Save now (`CLOUD.photoUp`). `onlinePhoto(inSave, column)` prefers `save->>photo` (older saves, old open tabs) in `loadMine` and `fetchSave`. Backfill run on publish: 936 rows copied, none left. Fake DB accepts `photo` and any `alias:save->>field`. Scenario 88 extended. Still open from the same check: `social_counts` counts every resort even when filtered to one; 23 RLS policies flagged `auth_rls_initplan`. (Claude, Nov 3)
- 2.89: published Nov 3 (full GitHub run green on 5a89121). From Phil. Matches: the camera may go to `HALF + FAR_E - 14` on Crown Peak (`moveTarget`); `drawRivals` also draws each rival's road and lot sections (`rivalLot`, their `clock.lotSections`/`lotLayout`, turned onto their slice) and un-hazes their held parcels (`rivalLand`, read by `hazeAt`; `rehaze()` factored out of `applyLand`). Crown Peak only: a ring of ground `FAR_E` = 56 past the map (`generateFar` fills `FAR`/`FARRD`/`FARCD` from `groundAt`, the factored-out height recipe; `buildFar` mesh, thinner forest in `farTrees`, `recolorFar`, `farSeam` keeps the edge normals matched). `heightAt`/`meshHeightAt` read `FAR` outside the map; `pickTerrain(..., far)` only for the camera, so clicks never land there. `roadOutPath` draws the road on toward town (cars unchanged). Lobby: Go to your resort and Watch are `.btn.go` (orange). Spectators: `matchOverview` opens over the summit; `matchSwitch(slot)` follows another resort (`#visitSwitch` Next resort, Follow in standings via `matchSlot`), turning the camera with the mountain. `?matchDemo=1` (`matchDemo()`): starter resort plus two pretend rivals, never saves; use it for multiplayer previews (in CLAUDE.md). Scenarios 147/150 updated, new 154-match-demo, 155-match-spectator (numbers share with 154-lunch-way-out and 155-base-shuttle-stops; names differ, both run). (Claude, Nov 3)
- 2.88.1: published Nov 3 (full GitHub run green on 4fa37df). from Phil. Visiting, `#visitBar` is the same drop-down menu as in matches, behind `#mpFab`, which now holds two icons (`.eye` for visits, `.crown` with `body.matchview`); CSS rules apply to `body.matchview` and `body.visiting` (a match you play in has no `visiting` class). `visitResort` opens the menu on arrival; `returnHome` hides the button. Title: `.tcards` gets `grid-template-columns: minmax(0, 1fr)` so a long What's new line ellipsizes instead of widening the column past 360px (the panel's scroll clipped it). Scenario 06 extended. (Claude, Nov 3)
- 2.88: published Nov 3 (full GitHub run green on 1094e6d). from Adum888's ideas ("sort buildings by profit of last day, cluster by type"; "heat-map for buildings, scaled by type or overall"). Buildings list: `listView.blds.sort` (`BLD_SORTS`: built, profit, type; type adds `.lgroup` headings with count and total). `NO_PROFIT` types (patrol, restrooms, stations, clinic) sort last and get no colour. Profit map: `overlay.profit` ('all' or 'type', cycled by the list's chip), `refreshProfitMap` drapes a disc on the ground round each building (`profitMarks`, rebuilt when day/phase/count change), coloured by `profitScale` (overall: gains vs best earner, losses vs worst, square root; type: min to max within the type); label dot and text show last day's profit. Scenario 156. (Claude, Nov 3)
- 2.87.1: base shuttle. Published Nov 3 (full GitHub run green on 0fa71aa). From feedback on Cedar Point (Ridgeback, 2 bases, 7 stations): "guests leave hungry with prices set low and easy access". Their report: 509 missed lunches, 508 "nowhere to eat at the base". Replayed their save (pulled through the Supabase tool, trimmed: `mountains.save` without photo/history; the agent proxy blocks the REST URL, but `execute_sql` output too big for the chat lands in a file in tool-results): 1,226 missed, nearly all standing at stations in `xbq` at closing, waiting up to 5 hours. Causes: a loop bus with nobody waiting at its stops swapped `stn`/`to` forever, so it only served its first pair of stations, and `loopStep` capped buses at 2; `crossCost` for the shuttle was a flat 1.6 however long the line. Now: an empty bus goes to the longest wait at a stop no other bus is heading to (`loopNext`, `loopDest`); `loopStep` adds a bus per 40 waiting, or for a stop uncovered for over 16 min, up to `LOOP_MAX` 6; `crossCost` grows with `loopWait[zone]`. Cedar Point replay: 1,226 → 65 missed; Twin Notch, 4 stations: worst wait 447 → 37 min. Scenario 155. (Claude, Nov 3)
- 2.87: published Nov 3 (full GitHub run green on bbfdd9b). step 2 of no-pause matches. `shut()` = closed, or `matchLive()`: replaces the closed-resort guards for overnight jobs (clear tool and its painters, dozeAt, editArea/commitArea, hubLevel, levelB, snowmaking, lights, base snowmaking, land, growLot, patrol staff, opsDay). They run on the live world and send their orders as before. Cash: the frame loop and `replaySync` now undo only the sim's own takings (`keep` around simStep) instead of pinning cash, so anything you spend sticks; `matchView.replay.cash` is just the starting figure. Removing during the live day (`removeYes`) sends the `remove` order and leaves the thing for today (`matchRemoveTonight`, `matchView.going`, "Removed tonight" in `removeBlock`); after the day, `matchApplyPending` replays it. New learning areas/glades are closed today (`matchSoon('area')`); guest areas are there at once. `MATCH_PAUSE` is now only `shrinkLot`. Scenarios 150 and 153 updated. (Claude, Nov 3)
- 2.86: published Nov 3 (full GitHub run green on 87f6769). King of the Mountain: the lift, trail and building tools no longer pause the live day (`MATCH_LIVE_TOOLS`). `planning()` is false during the live day in a match (`matchLive()`), so placing commits straight away and sends the order as before. `matchBuilt` (called from commitLift/Trail/Building) lowers `matchView.replay.cash` (the frame loop pins state.cash to it) and closes the new thing for today via `matchSoon`: lifts `open=false, planOff=true` + `runOps.lifts[id]='off'`, trails `open=false`, buildings `runOps.bld[id]='closed'`. `matchApplyPending` records what it builds in `matchView.soon`, and `startReplay` closes those too, so pending builds aren't used in the watched day. Clear tool, Trail tool's area/glade/hub tabs (`matchHold`), parking and MATCH_PAUSE actions still pause (step 2: queue them as "happens tonight" instead). Scenario 150 extended. (Claude, Nov 3)
- 2.85: published Nov 3 (full GitHub run green on cf4ee84; reaches King of the Mountain from the next match day, since the match server follows `main`). from Adum888's three notes on Aspen Heights (Juniper). Their last report: 167 missed lunches, 137 "nowhere to eat at the base". Cause: `wantsMeal` is false once `g.leaving`, so guests whose leaving time fell at or after `lunchAt` walked past open base food to the car, and `hungerCause` then named the base. Fix: `lunchOnWayOut(g)` in `baseDecision`'s leaving branch (base eatery via `bestVisit`, while lifts run), and `g.homeAt` (set once in `goCar`) so guests who set off before lunch aren't counted missed. Juniper starter day, seed 77: missed 28 → 8 (the rest: price, one injury). Trail stops (`updateSki`) now compare nearby stops for every need, not only lunch (feedback: "check if an identical service is close before standing in line"). Hotel card and placement preview: `hotelChecks(hotelSpot(door))` ticks ski-in/out and names `HOTEL_EATS` within `HOTEL_NEAR`; `hotelPull` uses the same `hotelSpot`. Scenario 154; 125 extended. Not reproduced: "a max-size lodge in place of a café is ignored". In a test swap the large lodge served ~90 lunches where the café served ~99 snacks; the one measurable change is more price refusals (4 → 17) because lodge meals ($16) cost more than café snacks ($11), and `willing()` turns down ~10–25% at default prices. Also: a meal price below default gives no pull in `bestVisit`/`mealRoute` (`max(0, ratio − 1)`), only more willingness. Ideas left for Phil: show a clicked guest's planned route; a per-building "where guests came from" view. Phil then asked for food inside hotels: medium and large tiers got `seats`/`stalls` and higher upkeep (2,600 → 3,300; 7,000 → 8,400); `hotelDines(B)` makes `offers` return `HOTEL_OFFERS` (dine, apres, rr), and it joins `isEatery`, `apresType`/`apresSvc`, `VENUE_CLOSE` (10 PM), racks via `ownRack`, `bldServiceBreakdown` and the live card. `lunchOnlyOk` stays type-based so rooms never go lunch-only. Own guests get +2 in `tastes` and +3 for après there. A large hotel on the Juniper starter: 81 lunches, 22 après. (Claude, Nov 3)
- 2.84: King of the Mountain: settings, removing, money and land as match orders (see the multiplayer note). Published Nov 3 (full GitHub run green on cab227e). Players with the old page open get "not supported yet" for the new kinds until they reload. Next candidates: moving lifts/trails, trail edits, lift upgrades, mid-stations, terrain parks. (Claude, Nov 3)
- 2.83.8: match cash stays real during the live day. Published Nov 3. (Claude, Nov 3)
- 2.83.7: a full localStorage no longer traps players on one mountain. Published Nov 3 (full GitHub run green). From James Rothman's report: 4 big resorts (Elk Pines ~0.9 MB online, more locally with the day in progress) filled the ~5 MB quota, so Play on a mountain needing an online pull couldn't write the slot list and the reload came back. `storeSet` now frees room by dropping local copies of other mountains saved online at least as recently (never the one opened or the one left); if nothing can go, the switch is refused with a message. Scenario 152. (Claude, Nov 3)
- 2.82.3: title screen scrolls on iPad. Published Nov 2 (Phil checked it on iPad; quick-fix tier: 144, 01, 13, 74 passed). From player reports. `#title` was `pointer-events: none` (children
  `auto`) so taps fell through to the 3D view; iPad Safari won't touch-scroll a box like that, and gaps between cards hit the canvas.
  `#title` now takes touches itself (canvas input ignores everything until `state.started`); `#title.out` goes back to `none` while it
  fades. Chromium scrolled either way when the finger was on a card, so the Safari side was checked by Phil on iPad.
  Scenario 144. (Claude, Nov 2)
- 2.82.2: a clear road and a driveway. Published Nov 2 (full GitHub run green on 0987f86). From Phil's screenshot: pads beside the road
  graded across it (levelRect's 2.5 margin), burying it in snow. `roadKeep`/`groundKeep` stop all grading (pads, lots, trails, brush)
  within ROAD_HW+0.3 of the centre, blending to full at +0.65; `restoreTerrain` resets that band to HT0 for old saves. Road ribbon has
  5 vertices across, never below `meshHeightAt` (the drawn triangles), and is transparent with renderOrder 2.5 so it draws over trails.
  Lift stations/towers can't stand on the road. `LOT_DRIVE`: the road's last ~4 units are a tapered plain driveway (Bezier) meeting the
  main lot square on at its first aisle, plus a lane down its edge; cars use `MAIN_DRIVE`. Side and branch-end lots unchanged. Scenario 143.
  Lifts or trails already built on the road stay as they are. (Claude, Nov 2)
- 2.82: dinner under the lights. Published Nov 2. From Phil: casual restaurants join `NIGHT_OPEN`; `apresType` keeps a
  restaurant only when `B.isBase` (base or village), so a mountain one closes at `nightEnd() + 15`. Night skiers' snack need
  becomes a sit-down `dine` at a restaurant after closing (`svcFor`), which counts as their snack; stay-on day guests reset
  `snacked`. Store and gift kiosk still close at lift close (Phil may want them open at night). Test 142-night-dinner. (Claude, Nov 2)
- 2.81.1: days that never ended. Published Nov 2. From player feedback (Aspen Heights, Juniper): the only open trail off a painted
  summit area ended back in it, so leaving guests circled forever, and the night clear-out kept pushing `dayHardEnd` back. Leaving
  guests now skip hub-to-same-hub trails and hike out after 3 laps (`today.noWayDown`, day report note); the clear-out stops at
  `nightEnd() + 90`. Test 141-no-way-down. Not fixed: hub `returns` can be true via a lift top whose bottom is the base, so a
  summit with no open way down isn't flagged in the build tips. (Claude, Nov 2)
- 2.81: more decor. Published Nov 2 (feature tier: full GitHub run green on 518212c). Trail map boards, string-light chains, holiday trees,
  floodlights; easier tapping on thin objects; tighter tree clearing for every building. See Claude's Nov 2 decor note. Rollback past
  2.81 drops these pieces from saves that have them. Flaky: 109 sometimes throws in `refreshTimebar` (`EVENTS[ev.type]` undefined),
  and 136 then fails once. Not looked into. (Claude, Nov 2)
- 2.80: condos. Published Nov 2 (feature tier: full GitHub run green on 0d0743c; scenario 139 and related scenarios incl. 32-old-saves passed locally). Chalet/duplex/townhomes in three themes, base or slopeside (lower third, trail by the door), sell or rent, owner mood with slow real consequences, buyers limited by resort size. See Claude's Nov 2 note. Rollback past 2.80 breaks saves with condos. (Claude, Nov 2)
- 2.79: leaderboard on demand. Published Nov 2 (full GitHub run green on cd2c18e). Only ~61 of ~650 weekly players visited a resort, yet every game open downloaded the full board (~250 KB) and `social_counts` (~88 KB). `supabase/board.sql` (applied on live Nov 2): `board_peek(mt, me, best)` (~300 bytes), `record_board_open(what)` → `analytics_private.board_opens`, owner-only `admin_board_opens(days)`. Game: `loadPeek`/`boardStanding()` drive the title card and Leaderboard button; full `loadBoard` only from `cmTab` (not Profile) and the in-game sheet, with a skeleton while loading (`CLOUD.boardLoaded`). Title Community card restyled (rank, cup icon, top 3 plus you). stats.html: Leaderboard and Browse section. Scenario 138; 75 updated. Check the stats section after a few days to decide on the leaderboards' future. (Claude, Nov 2)
- 2.78.2: less egress. Published Nov 2 (full GitHub run green on 09b83b8). Free-plan egress was 5.23 / 5 GB. Since Oct 16 the board query (~250 KB, 500 public summaries) ran 79k times and `social_counts()` (~88 KB, every resort) 97k times. `cloudSave` no longer force-reloads the board after each upload; `loadBoard` throttle 20 s → 60 s; `socialBonus` asks `social_counts` for one row with `.eq('mountain_id', id)` (fake client's `rpc` supports `.eq`). Not tried against live from the container (proxy blocks supabase.co); PostgREST supports filters on table-returning functions. Scenario 137 extended. If egress stays high: page the board, or add a slimmer board summary. (Claude, Nov 2)
- 2.78.1: fewer online saves. Published Nov 2 (full GitHub run green on 40e085d). Supabase warned the project was using up its Disk IO budget; `pg_stat_statements` put ~9.2 GB of WAL on the `mountains` upsert (52k calls, ~180 KB each) against under 0.2 GB for everything else. Routine uploads now wait `CLOUD_GAP` (2.5 min) after the last one, and `endDay` uploads at once only outside that gap (else `scheduleCloud`). Title screen and hiding the page still upload at once. Scenario 137; 24-devices updated. Watch Disk IO over the next days. If it's still high, next step is a smaller save (e.g. send the photo only when it changes). (Claude, Nov 2)
- 2.78: source tracking. Published Nov 2 (feature tier: full GitHub run green on 50eb90c; related scenarios passed locally). First visit on a device notes `{src, campaign, host, invite, app}` in localStorage `mm.source` (src from `?src=` or `utm_source`, campaign from `utm_campaign`; both tidied off the address; host is the referrer's host name only) and sends it once via `record_source` (`sendSource()` in `initCloud`), then stores `'sent'`. Server keeps one row per account in `analytics_private.player_sources` and ignores accounts older than 2 days, so existing players aren't misfiled as Direct. Stats Overview › Where players come from (`admin_sources(days)`, 7/30/all), named by `SITES` in stats.html. `supabase/sources.sql` applied on live Nov 2. Privacy page updated. Scenario 136. Phil's request. (Claude, Nov 2)
- Stats page (no game version): tabs (Overview, Feedback, Resorts, Health; remembered, or `stats.html#feedback`). Feedback is one list with All/Ideas/Feedback filters, each note showing the sender (profile name, else resort creator; Guest; Deleted account), "All N from them", what they were doing (version, resort, season, lifts, device) and a Visit button. New owner-only `admin_feedback(lim)` in `supabase/feedback.sql`, applied on live Nov 1. Published Nov 1 (Phil said Publish; docs tier). Notes store no resort id, so it matches the sender's save on the same mountain (same name first), else their latest; 94 of 101 notes matched. Page falls back to admin_stats' lists if the function is missing. Possible follow-up: add the cloud resort id to `feedbackContext()` for exact matches. Phil's request. (Claude, Nov 1)
- 2.77.3: guests with no runs yet stay past their planned leaving time (until close at most), and late arrivals plan 120–210 minutes. Was the cause of daily no-ride refunds. Scenario `135-no-ride-refunds`; probe `tests/refund-probe.mjs`. Changelog carries an apology, at Phil's request. (Claude, Nov 1)
- 2.77.2: online saves carry `music` (on now) and `musicEver` in the summary; stats.html shows Music on and Tried music tiles (per player, latest save, 7 days with 30-day fallback). `admin_stats` updated on live. Phil's request. (Claude, Nov 1)
- 2.77.1: guests spread across all parking lots (weighted by lift fit × free spaces) instead of filling the main lot first. Player request. (Claude, Nov 1)
- 2.77: lift mid-stations, one per chairlift or gondola: get off or on partway up. See Claude's Nov 1 note.
- 2.76.2: learning areas follow the snow (faded/brown when thin, hidden in summer) instead of always drawing white. Player report.
- 2.76.1: roomier ski racks after player feedback: placed racks hold 40, building racks a pair per seat, gift kiosks ski-in/ski-out.
- 2.76: background music, menu › Music (play/pause, next song, volume; off by default). Nine songs by Phil made with
  Google Flow Music, credited in the guide and changelog. See Claude's note. (Claude, Nov 1)
- 2.75: ski racks. Skiers rack skis before going indoors and walk in boots; Decor › Ski rack (12 pairs). See Claude's Nov 1 note.
- Site card: `og-image.jpg` is now Frost Run at night (lit trails, fireworks), from Phil's promo trailers. The meta tags
  load it as `og-image.jpg?v=2` so sites refresh cached previews; bump the number when the image changes. No game change,
  no version. (Claude, Nov 1)
- 2.74: spring bonus days run to May 31 (`SPRING_LAST = 181`) while the average trail base holds 18". `CLIMATE` warms
  to 58/35 by May 31, May demand ×0.6, and snowmaking (trails, base, painted areas) stops after Apr 30 (`GUNS_LAST`,
  `gunsPacked`). Sims: normal Auto snowmaking reached May on 1 day in 9 seasons; guns on full all winter stay open all
  May but lose ~$100k there (weekdays −$5–10k, weekends +$2–4k). What's new is folded by day for the last 7 days and by
  week before that (`openWhatsNew`, `wnGroupOf`). Scenarios 130, 131. Idea left open: a spring weekends-only option
  (skiing doesn't wear snow, so closing midweek only saves money, not snow). (Claude, Nov 1)
- 2.73: leaving a drawn, unbuilt trail or lift (card X/Done, toolbar, keys 1–5, Escape, list items) asks first: Build /
  Throw it away / Keep editing (`unbuiltDraft`, `leaveDraft`, shown in the `#crisis` modal; scenario 129). Village gondolas
  over a hump (ground more than 2 units above the station line) follow the ground in `liftLayout` instead of running level
  on giant towers; layouts are rebuilt on load, so existing ones fix themselves.
- 2.72: Ridgeback (`ridgeback`): one long ridge from an expert summit (NE, bare above the trees) down to a beginner
  summit (W); heights come from the nearest point on the crest (`RB`), so the crest is a green all along (goal Ridge run).
  Town off the south edge (S3 not sold); one road splits at a crossroads: main lot growing west (`lotWest`, entered from
  its east side) and East lot. Title: orange New 3D mountains button (`NEW_MTN.ids`, gone once both are tried, until
  Feb 28, 2027); list puts `is3d` mountains first, tags 3D / Classic; cards show game snapshots `img/<id>.jpg`
  (`M.photo`, `paintThumbs`). Shaped with Phil in preview (saddle ridge -> smooth green ridge; west town -> south).
- 2.71.1: the Lone Pine Hill feature card hides once the player has a resort there (`mm.seen.<id>` in localStorage, so it stays hidden after deleting it).
- 2.71: Lone Pine Hill (`lonepine`), a fifth mountain: a big lone hill filling most of the land, ~590 ft, gentle sunny south
  and steeper shady north (bowl, rock band). Two roads from a town off the west side (scenery houses, church, water tower;
  the W2 parcel isn't sold): `road` to the main lot (south) and `branch`, forking in town, to a North lot. `BRANCH_WORLD`,
  `ROUTES`, `routeNear` and `roadBetween` route cars, buses and base shuttles; `baseOf` uses plain distance when a
  mountain has a branch. Title screen: a large feature card (`#featMtn`, `NEW_MTN.feature`, photo `lone-pine-hill.jpg`)
  with a thank-you to players. Phil shaped it in preview: first a ring road (looked odd), then two roads, then a bigger hill.
- 2.70.1: ski school practice snow drawn with a solid texture, so the sky no longer shows through it (see Decisions and lessons: see-through textures).
- 2.70: terrain parks (Trail › Terrain park): rollers, flat box, small jump, rails, big jump and halfpipe; park fans ride them, others go
  around; Park report page, What next? advice, blueprints while open, moving features. Rebuilt by Claude; see Claude's Nov 1 note.
- 2.69.1: pond skim and race-finish crowds face the action (a flipped sign in `drawCrowd`); pond waders face the way they walk. See Claude's note.
- 2.69: hotels: base-only, three sizes (12/40/120 rooms) in all three themes; rooms booked each morning; hotel guests need no parking, ride
  first chair, can rest in their room once a day and head out again; room price in Business › Prices. See Claude's note.
- 2.68: popular trails and batch closing: Popular sort, glades in the Trails list, Close icy and thin / Reopen good ones, report Trails
  page, whole-day traffic map. See Claude's note.
- 2.67.1: guest areas: guests walk around buildings; a full seat keeps guests in their area and off-area guests step back on (no more
  summit "hike outs"); a bare base always shows on the day report. See Claude's note.
- 2.67: widen and shape trails (drag edge dots per section; pay only for new ground; blueprint while open); grooming and snow guns
  scale with width (Medium unchanged); Edit route grades only new ground. See Claude's note.
- 2.66.1: guest areas on any slope (amber hint, optional leveling, slower uphill walking); fixed hungry skiers looping
  at lift tops inside guest areas, which froze big resorts. See Claude's note.
- 2.66: no lines at benches, picnic tables and fire pits (a free seat nearby, or rest later); skiers switch to a lift loading
  beside a long line, before joining or from far back in it; time bar stays on one row at 900 px (the `22-topbar` flake). See Claude's note.
- 2.65: paintable guest areas at the base, mid-mountain and summit (started by ChatGPT, finished by Claude). Guests walk
  freely inside them; 30% walking limit with a Level button; 15 free acres per resort then $5,000/acre; base-only shops
  allowed in areas touching the base; arrivals reach village lifts through the area. See Claude's 2026-10-30 note.
- 2.64.1: faster busy days after a Firefox player's report (Skip no faster than 4×). One guest object shape makes a
  busy day about 2.4× faster with identical results; mid-day saves about 40% smaller; big saves autosave every 45 s.
- 2.64: Business → Reputation (More on phones): current score, actual daily gains/losses, 14-day trend and recent changes including overnight borrowing. Older scores retained without invented causes.
- 2.63.1: one rescue coverage reputation penalty, proportional to missed rescues and capped at 0.05 per day; no extra glade or claim penalty. Reports explain coverage and actual loss.
- 2.63: optional saved Friday weekend-plan default in Operations; active text editors retain focus across card updates and take priority over hotkeys. Guide and regression scenario 109 updated.
- 2.62.6: injury claims only follow missed help or long rescue waits (pickups within 30 game-minutes are safe).
- 2.62.5: smarter lift choices: returning skiers compare base lifts, nearby summit lifts share trail entrances,
  ride time and lift speed count.
- 2.62.4: privacy policy link on the title screen and in the menu; updated disclosures.
- 2.62.3: clearer rotate buttons (they turned the wrong way before).
- 2.62.1–2.62.2: food-truck takeaway then a warm-up stop; compare nearby food stops before queuing.
- 2.62: movable, collapsible map cards. 2.61: fine rotation and confirmed bench/table placement.
- 2.60: edit operating plans on building/lift cards; lift colours. 2.59: reliable lunches, price-cut retries.
- 2.58.x: one ski patrol choice with 1–6 patrollers, fair payroll. 2.57.x: unit toggles, night closing, routing.
- 2.47–2.56: Twin Notch, themes, glades, trail editing, invitations, scenic resort photos, venue breakdowns.

**Active:** nothing in progress. ChatGPT's `feature/terrain-parks-preview` is superseded by 2.70; delete it if Phil agrees.

**Upcoming / candidates** (owner to prioritise)
- Decorations (roadmap card "More decorations", now Ongoing with ski racks): Phil's Nov 1 calls for the rest: small gameplay effects are
  fine (with diminishing returns), custom sign words OK only from word lists like resort names, seasonal pieces change only when the
  player chooses. Brainstormed first batch: entrance arch with the resort's name, drawn fences, string lights, snowmen and ice
  sculptures, Adirondack chairs and patio heaters, flags in resort colours, a summit photo spot. Trail map boards, billboards, statues, fountains, flags,
  snowmen, an entrance arch. Also the special decoration earned for 3 invited friends (milestone is saved;
  design deferred by Phil).
- Trail/glade popularity: 2.68 preview adds the report page and day/evening split; "reasons" are only a generic quiet-trail hint so far.
- Custom mountain fixes, so creation can be turned back on (`CUSTOM_OFF`).
- New-player onboarding, and a pass over logged errors on the stats page.
- Roadmap ideas added by Phil: skier obstacle avoidance, paintable base areas (real walkable zones),
  lift mid-stations (one per lift shipped in 2.77; section wind holds and night lighting, riding down, more stops left open).

## Natural roads (published in 4.9, Nov 12)

4.10.7 (published Nov 13, run 681 green; Claude, Nov 13, a guest's feedback "where did my mountain go"): both of a guest's hand-shaped resorts (same
drawn road, a right-angle bend at u 0.956, off the land) are blank online, Season 1, Dec 10, 0 lifts, saved under the
name "Juniper Ridge". Their mountain grows 26,641 trees from 4.9 on and 26,640 before (`easeBends`); the blank copy online
has `n` 26,640, so a **pre-4.9 page** wrote it. The likely story: a tab or app left open from before 4.9 (the update bar
can be ignored) beside a new one. Each page fails the other's tree count. The old page has no `oldRoadSave`, so it opens
blank and its autosave goes over the resort, here and online. No history table, so their progress can't be brought back.
Tested on their real document (id `c:m17v131h0ktvjp5` checks out): saves made on 4.8.1 or 4.9 open fine on 4.10.2 and
4.10.3, and the forest code is unchanged from Nov 9 except `mapMountain`'s `easeBends`. Fix, client only:
`nearTreeSave` (in `applySave`, after `oldRoadSave`) opens a save whose `n` is off. Within max(30, 0.5%) the felled bits
carry across by index (trees are grown cell by cell in order, so past the change it's off by a tree at most). Further off,
the forest stands. Either way it sends a "didn’t match its mountain" error to the stats page. Saves now carry `gv`
(VERSION). `checkStale` turns on `staleFor` when an own save's `gv` is newer than this page: `saveNow` and `cloudSave`
stop, and the update bar says to reload. Scenario 227. Other hand-shaped resorts that look wiped the same way: 1 more
(3 of 99 updated in 5 days). Idea not built: a database trigger refusing an upload with no `gv` over a save that has one.
That would also stop pages from before this release.

4.10.3 (Claude, Nov 12, Phil's Eagle Run): a lot or garage with no way in (`!parkReached`) looked finished on the map.
`lotWarns` (in `updateLabels`, reset in `syncLabels`) puts a "No road in" label on each; a tap opens Roads with a hint.
Idea not built: join a new lot to the nearest road automatically.

4.10.2 (Claude, Nov 12): 4.9's `easeBends` on a custom mountain's `M.road` moved the forest along a sharply bent drawn
road, so pre-4.9 saves failed `sv.n === trees.n` and opened blank (visitors and owners; an owner's autosave could then
overwrite). `oldRoadSave` (start of `applySave`) regrows the forest round `catmull(doc.road, 6)` once, and if that count
matches, maps felled trees across by (cell, x). Lesson: anything feeding `groundAt`/`growForest` changes `trees.n` and
breaks old saves; scenario 224 covers it. DB check Nov 12: no custom-mountain resort looked wiped online.

4.10.1 (Claude, Nov 12, Phil's screenshots of Hawk Heights): a lot opening straight onto the access road (`reach > 0` in
`buildParks`) now gets a road-asphalt apron plus a curb-rounded mouth over the road's edge line (`flarePts` from the road
edge, `PAD_R`, renderOrder 2.6). Before, it was a thin lane-grey strip that didn't read as an entrance. Lots and roads
built before 4.9 keep their old ground (slab look); not regraded on load, on purpose.

Claude, Nov 12. Phil's screenshots: roads tilted on slopes, grey smudges, lots on slabs with white walls, claw-shaped
junction flares, V-turns (one on a custom mountain's hand-drawn access road).
- `gradeRoadbed` (in `commitRoad`): a new or rerouted road levels its bed across, along an eased profile, with banks
  sized from the cut at the bed's edge. Only stretches that moved; old roads keep their ground. Saved as terrain diffs.
- `levelRot`: a lot's bank widens with the cut at its edge (up to `LOT_BANK`), and keeps off buildings, lifts, other lots.
- Road paint on the ground (`COL.road`) only under the asphalt (rd < 1.15).
- `easeBends(pts, r, keep, keepEnd)`: any stretch bending tighter than `ROAD_TURN` (3) becomes a circular arc, tangent
  in and out; used in `proadPath`, `setMainRoad`/`mainPathOf` and a custom mountain's `M.road`. `straight()`'s run is
  longer so a bend fits before a lot's entrance.
- Junctions: `junctionPad` draws one curb-rounded pad over the other road's edge line; the road's ribbon starts past it.
  Lot entrances: the road stops `APRON_OUT` short and the apron (road texture) takes over, moved in from the lot's
  corner (`apronT`) with the curb gap to match. Grey curbs; driveways use `roadTex(false)`.
- Test: `223-road-grading` (levelling, save, undo, V and hairpin, lot bank). Lesson: my probes built outside the land
  (fog, no trees cleared) and gave misleading pictures; judge looks inside the property.

## Parking garages (published in 4.8, Nov 12)

A garage is a lot (`state.parks`) with `lv` levels (2 to `GARAGE.max` = 5); no `lv` is a surface lot, so old saves need
nothing. `parkSpaces` = a level's spaces × levels; `parkValue` prices deck spaces at `GARAGE.deck` (4) surface spaces;
`parkRunOf` runs garage spaces at `GARAGE.run` (60%); `openRun` feeds `planCosts`. `parkStalls` adds each deck's stalls
after the ground's (`f`, `y`), so garages fill bottom up; `garageLeg` drives up the ramps (start end lane, turning at
`rampV`) and the car drawing reads `y` on stalls and path points. `garageMesh` draws decks, walls, columns, ramps and
the roof hut; deck stripes are `deckPatch` meshes tagged for `styleLot`. Roads › Parking has Surface lot / Parking
garage (`lotKind`, `mm.lkind`): in garage mode a drag on empty ground draws a 2-level garage, a drag across a surface
lot's rows makes `cdraft`, and `commitGarageRows` cuts the lot across its aisles into up to three joined pieces
(entrances and Operations closures carried over; a lot piece keeps the old id). + Level / − Level on any lot draft.
Guests parking under a garage roof (not the top deck) on a snowy or rainy day get +3 and a thought (`today.covered`).
Scenario 219. (Claude, Nov 11)

Also on this branch, from feedback (Nov 11–12): decor cards (`bldLive`) no longer fall through to the station text; the
Lifts list sorts (`listView.lifts.sort`); the map colours button (`tSlope`, key O) steps through `MAP_VIEWS` (steepness,
snow depth from `NS` plus each trail's base, lit trails) via `setMapView`/`cycleMapView`, with `#lgSlope/#lgSnow/#lgLit`
legends; summer zip lines may start at a mid-station (`zipLiftAt`, `midStop`); bike trails branch and merge
(`bikeNear`, `bikeNet`, `bikeRateDown`, `bikeLeave`, rider field `hops`) and allow 80 points. Scenarios 220, 221.
`87-referrals` hangs in Claude's cloud container on `main` too (network), so a local full run skips it.

## Tidy as you go (Phil's call, Nov 16)

No big refactor. When a change touches a messy area, tidy that area in the same branch, with the tests guarding it, and
say so in the report. Areas to favour, from a review of the 145 fix-only releases (1.0 to 4.12), most fixes first:

1. **Saves** (6 fixes, 4 could lose progress: 2.83.7, 4.1.1, 4.2.2, 4.10.7). Several copies (this tab, other tabs,
   other devices, online) and guards added in different places, plus 11 old-save repairs on load. Aim: one place decides
   which copy is newest and may be written, with a scenario for each case. Only 5 save scenarios today.
2. **Getting around** (about 20 fixes: walking over the ridge, bases, night lifts, après reach, stuck skiers, days that
   never ended). "Can a guest get there?" is answered by separate rules: `baseReach` (height flood from the lots),
   `villageReach` (within 14 of a village station), `withinWalk` (`APRES_CLIMB`), lift links, night lift checks. Aim:
   one shared reach map (from the bases, by day and by night) they all read.
3. **Footprints on the ground** (about 8 fixes: lifts over ponds twice, pumphouse in the creek, road buried, lot lights
   left behind). Each kind of thing has its own shape and its own checks against the others. 4.13 started joining
   buildings onto the lots' turned rectangles (`bb.r`, `rectDist`, `rectsOverlap`).

Left alone for now: King of the Mountain screen vs server (about 12 fixes, none since Nov 6), money counted twice
(4, quiet since Oct), and guests' choices at buildings (about 9, mostly tuning rather than structure).

Save tests (4.13.1, published Nov 16; GitHub run 699 green on 0ff1c70): scenario `231-save-safety` covers two tabs, the connection dropping, and a damaged copy
on the device. The last two already passed. Two tabs on the same version failed: closing the tab left behind saved its
older resort over the newer one. Fixed with a stamp per save written (`key + '.w'`, `localMark`, `tabBehind`,
`catchUpTab`). Tests can open tabs sharing storage (`openGame(…, { tabs: true })`, `openTab`) and take the online
stand-in offline (`localStorage FAKE_OFFLINE`).
`36-parking` flake fixed in 4.14.1 (was about 3 in 10 first tries, now 0 in 10): off-site guests leaving without the shuttle weren't counted back to their car (`offBack`), and `endDay` now clears `offCars` with the other guests and cars.

-- Claude, Nov 16

## Work in progress

One row per active branch, so nobody edits the same thing at once. Remove the row when it merges.

| Branch | Who | What | Started |
|---|---|---|---|
| `claude/practical-brown-k9ziu3` | Claude | **4.52.0 Fairer lift lines and truer estimates (Phil, Dec 14: "Do everything you think is necessary for one release. The rest of the suggestions we will disregard for the time being."). Published Dec 14 on Phil's "Publish" (all six groups green on f0721d7).** Audit design findings 2, 5, 6 and 7. (1) `boardLine(g, L, U)` (both boarding spots): the lift's `liftWait` counts its own line; `waitSum`, the complaint, `waitOver` and mood count `qPrior` too; `hopLine` adds the minutes waited to `g.qPrior` and stamps `g.qHopT`; arriving at a line keeps `qPrior` only within 15 minutes of a hop (new guest fields `qPrior`, `qHopT`). (2) Zip boardings go to `today.rideWaitSum/N` and `r.rides.wait`, not `waitSum`; `summerAdviceFor` has a zip-line tip over 15 minutes. (3) `planCosts` multiplies a mid-station lift by `1 + MID_OP`, as `stepLift` bills; `nightOpsHtml`'s estimate counts from the plan's close (short hours) and includes trail lights and floodlights. `boardLine` counts night boardings in `today.liftNight`; `opsReport` use is daytime rides only. (4) `openDay` sets `today.bikeShare` and resets `stnTurn` and `L.midFree`; the mid-day sim save keeps `stnTurn` and `midFree`; `restoreSim` works out `bikeShare` for older saves. Tests: new 305-waits-costs-saves; 204 (zip waits apart) and 205 (bike share after a reload), each failing on 4.51.0. | Dec 14 |
| `claude/practical-brown-k9ziu3` | Claude | **4.51.0 Night skiing you can reach, and summer buildings in winter (Phil, Dec 14: "Start 4.51 with the pavilion and night access fixes"). Published Dec 14 on Phil's "Publish." (all six groups green on f9158d8).** (1) `cutbackScore` scores only buildings the plan could close this season: not `WINTER_SHUT`/`SUMMER_SHUT` for the plan's kind, decor or garages (a pavilion cost 4 points of `letdownFor` in winter). (2) `nightRoutes(runs)` is the one lit-route calculation (lifts, trails, venues); `nightNet` is today's (lifts with `M.open`; `nightHash` now includes lift open/planOff), `planNight(mode)` a plan's (built lifts not Off in the plan; small Map cache). `nightOk(P)` needs a usable lit trail, so a plan with no route runs no night session at all (no night demand, crew or lights); the glow event checks the same. `nightDemand` counts `nightTrails()`; `maybeStayNight` needs one. `nightOpsHtml` counts usable lit trails and lifts and explains gaps (`nightGap`: a lift the plan turns off, closed or thin trails, no lit way up or home). Wind holds are left out on purpose: refunds still cover surprise holds. Tests: new 304-night-access-pavilion (fails on 4.50.1: 4-point letdown, `nightOk` 1200 with no way up). | Dec 14 |
| `claude/practical-brown-k9ziu3` | Claude | **4.50.1 Fixes for profit, night skiing and wind (Phil, Dec 14: shared an outside simulation audit, then "Proceed with what you think is recommended for the next release"). Published Dec 14 on Phil's "Publish" (all six groups green on f98b0fa).** Five of the audit's seven defects, each with a test that fails on 4.50.0: (1) `dayRevenue(rv, refunds)` is the one revenue sum for `endDay` (profit, investor share, season totals), `showReport`, `devSimulate` and the Evenings panel; `endDay` left out `rev.bikes`. (2) `refundGuest` adds night-ticket refunds (`g.night && !g.stayedNight`) to `today.nightRefunds`; `nightReport` subtracts them and the night page lists them. (3) `parkOffsite` carries `evt`, and `parkUnload` calls `eventGuest` for it, as `carArrived` does. (4) `applySave` calls `restoreWindHolds()` (morning or afternoon wind by `today.pmDone`; summer clears) instead of clearing every hold. (5) `trailsTotal` and `base` were inside a `//` comment since 4.46.0; the weather note says "trails were open" and leaves the sentence out for reports without them. Tests: new 303-sim-audit-fixes; 205 reconciles the day's takings with profit and summer totals; 203 sends two wedding guests through off-site parking with a load in between. Left for 4.51 (gameplay): summer-only buildings counted as winter cutbacks (`cutbackScore`), and night demand and stay-ons without a lit route (`nightDemand`, `maybeStayNight` vs `nightNet`). | Dec 14 |
| `claude/inspiring-hopper-0aa20p` | Claude | **4.50.0 Busy trails, beginners and Skip, plus shorter autosave pauses (Phil, Dec 14: "go ahead with the autosave fix and the crowding test", then "hold off on publishing until everything fix is in"; balance setup J chosen after the D–J tests, which Codex agreed with). Published Dec 14 on Phil's "Publish." (merged with 4.49.4 What's new highlights; GitHub run green before merging).** (1) `countCrowd()` once a sim step (and on day start/end and after a mid-day load) counts `onMountain`, `t.count`, `t.crowd`; `drawPeople` no longer does. Skip, `devSimulate` and tests had frozen crowding and a `today.peak` of 0. (2) `trailFit`: −11 a level beyond ability (was −7). (3) `updateSki` fall risk × `1 + 2c/(2+c)` (at most 3×; was `1 + c`, unbounded). (4) `packLive`/`packRow` autosave: `saveNow` 154–174 → 73–104 ms at 6,000 guests, byte-identical to `packGuests(guests.map(saveGuest))`. Checks: on the big Juniper benchmark the new build gives identical results Skipped, watched (drawPeople each step), and skipped from 12:00 or 15:30 (seeds 1, 2); old build Skip 71 injuries/+$403k against watched 252/+$286k. New: about 150 injuries, +$345–374k. Three starter resorts, 20 days: new Skip ≈ old watched on cash (within about 10%), fewer injuries. Tests 301 (packer), 302 (crowding without drawing, reload). | Dec 14 |
| `claude/eager-ritchie-2gpkbu` | Claude | **4.49.4 Highlights in What's new (Phil, Dec 14: a copy and layout proposal, "build it with your changes"). Published Dec 14 on Phil's "Publish when green" (all six groups green on aaa3287).** `WN_HIGHLIGHTS` (hand-written, separate from `CHANGES` titles) on top: three tips with the releases each covers; `wnHlRange` gives "Dec 8–14" from them and returns null once they're two weeks old or name an unknown release, and then the panel shows the plain history as before. Two closed folds: More this week (three tips) and All updates and fixes (`wnGroups(GENERAL)`, groups count releases as "N updates", fixes fold says "smaller updates"; entries carry `data-v`). Title card and update card unchanged. 131-whats-new extended (highlights, folds, each release once, fallback); 44 and 252 pass. | Dec 14 |
| `claude/hopeful-heisenberg-k5lsg4` | Claude | **Marketing: trailer, reel and stills from many public resorts (Phil, Dec 14: "new game trailer, new marketing photos/screenshots, and new reels/tiktok style trailer"; then "use a bunch of different public resorts"; a little summer, silent copies, focus on building resorts). Published Dec 14 on Phil's "Publish" (scripts, handoff and a CLAUDE.md fix: summer is live since 4.0; no game change, so no test run needed).** No game change. Building shots and the night ending use Pine Pines; the rest come from 11 other public resorts, framed automatically from each save (busiest spot, village, highest lift, rides; CAST in the script), with a resort name tag per cut. Resorts lit end to end turn into one glare at night, so night stays on Pine Pines. `tests/capture-trailer.mjs <folder of saves> <out> wide|tall|stills [preview] [shots]` renders frame by frame from a resort save (the game's frame loop is stopped and stepped once per 1/30 s, so the video is smooth on a slow machine; the building shots rebuild the resort in stages, each tree cleared only once its trail, lift or building is there); `tests/trailer-cut.mjs <out>` adds captions in the game's fonts and joins the clips with ffmpeg. Videos and the save stay out of the repo. | Dec 14 |
| `claude/intelligent-cori-qg7pxu` | Claude | **4.49.2 Forum card counts what's new (Phil, Dec 14: "an orange (x new) on the forum title card when new threads/replies appear"). Published Dec 14 on Phil's "Publish" (GitHub run green on 0e1538a).** `checkBlog` counts threads + replies with `created_at` after `mm.forumSeenAt` (newest `last_at` when the forum was last opened/closed; `closeForum` → `forumSeenNow` so your own replies don't count) via head-count queries; "New post" still wins for an unseen blog post; never opened → plain "New"; old `mm.forumSeen` id stands in once via that thread's `created_at`; 99+ cap. Fake DB gained `.gt` and `{ count, head }`. Scenario 300. Also: footer Stats link (`#statsLink`) removed, the owner card + menu item stay (247 updated); privacy.html brought up to date (forum, comments, shared mountains, resort of the day, reports, Ideas &amp; bugs, Hetzner past tense). | Dec 14 |
| `claude/vibrant-darwin-3z2yxy` | Claude | **4.49.0 Roads that join up (Phil, Dec 13: road placement and connections to garages and stops are janky and the result doesn't look nice; look at players' resorts). Published Dec 14 on Phil's "publish ... when green" (all six groups green on a8cd3b7).** Carry a road on from its far end (`extAt`, `extView`, draft `ext`), old end-to-end joints drawn as one (`contOf` in `proadPath`/`buildPRoads`), wider lot snap (`gateNear` 2 → 3), "stops short" warning, auto entrances (`gatesByRoads` in `commitRoad`/`commitLot`), dead-end turnarounds (`roadEndCap`), bus pull-outs by your own roads (`busBayGeo`). Scenario 299; 238 extended. | Dec 13, 2026 |
| `claude/happy-lovelace-yc264h` | Claude | **4.49.1 What's new card back (Phil, Dec 14: "I think we need to bring back the what's new tile"). Published Dec 14 on Phil's "Publish when green" (GitHub run green on 7559d4b).** `#wnCard` back between Forum and coffee, a slim row with "Latest: <last big update>"; the footer's What's new link (`#versionTag`) went so it isn't shown twice (the NEW strip still shows after an update). Scenario 209 counts five cards. | Dec 14 |
| `claude/happy-lovelace-yc264h` | Claude | **4.48.1 A tidier title screen (Phil, Dec 13: "I love the way it looks I just think there's almost too much going on"; "build all four"). Published Dec 13 on Phil's "Publish when green" (GitHub run green on 08781bb).** Right column 8 cards → 4: the leaderboards are a folded row (`#titleComm`, `communityCard()` no longer takes `fold`) inside `#exploreCard`, which now always shows (offline too, as the leaderboard card did); What's new, Tips & tricks and Ideas & bugs cards became footer links (`#guideCard`, `#fbLink` keep their ids); coffee card is a plain slim row with the cup in yellow; slim card rows on phones too; tagline hidden once you have a mountain (`#title.returning`, set in `refreshNewBar`). Phone title height 1,566 → 992 px (returning), 1,693 → 1,173 px (first visit). Scenarios 75 and 209 updated. Watch for: fewer feedback notes now the 💡 card is a footer link (it went back on the title in 4.30.2 because players missed it). | Dec 13 |
| `claude/practical-mccarthy-117fpm` | Claude | **4.48.0 The forum (Phil, Dec 13: "Yes, build it. I think only signed in players should be able to post"). Published Dec 13 on Phil's "Publish" (all six groups green on b5566b7).** `supabase/forum.sql` (LIVE: migration `forum`) + forum window in `index.html` (`openForum`), Forum card replaces the Dev blog card. Then the Dev blog moved in (Phil: "as if they were on the forum all along"): blog.html is a redirect; forum.sql's second version copies posts, comments and emoji (LIVE as migration `forum_blog`; the copy was re-run at publish: 8 replies and 40 emoji, nothing new since). The 22 seeded ideas are hidden on live (Phil: clear all), and Feedback can post to the forum. See the Dec 13 forum notes. | Dec 13 |
| `claude/upbeat-hawking-9h99o8` | Claude | **4.45.2 Resort pictures on shared mountains (Phil, Dec 11: "I don't see resort pictures when browsing custom mountains"). Published Dec 11 on Phil's "Publish" (scenarios 214 and 224 passed; quick-fix tier).** `smResorts` never called `rpicWatch`, so its cards stayed blank; now it does, and `rpicOr` falls back to the shared mountain's picture (`MB_PICS`) for resorts with no photo. Scenario 214 checks both (fails without the fix). (Claude, Dec 11) | Dec 11 |
| `claude/loving-edison-bnsd1f` | Claude | **4.45.1 Faster big resorts (Phil, Dec 10: "Can we see if we can speed up the largest resorts even more. Really optimize performance"). Published Dec 10 on Phil's "Publish." (all six groups green on 26c9dfc).** Display: lifts, park features, lots and building glow batched (`batchTick`, `LIFT_BATCH`, `PARK_BATCH`, `GLOW_BATCH`, shared `LIFT_MATS`). Sim, identical results: per-step caches (`canLoad`/`lessonsOnly` on the lift, `baseLoading`, `apresStepCache`, `doorHub`/`doorBase`, `bldById` index), walker list (`walkers`, `walkNote`, `addGuest`), path searches that stop early (`floodTo`). Feature tier: full GitHub run. See the Dec 10 speed note. | Dec 10 |
| `claude/loving-edison-bnsd1f` | Claude | **4.45.0 Aerial tram. Published Dec 10 on Phil's "Publish when green" (all six groups green on 5a9dc19).** Phil, Dec 10: both a fast way to the summit and a landmark; its line crosses anything; one 100-person cabin size; no limit per resort; lights inside at dusk. Done: `tram` lift type, `tramSupports`, `tramStation`, `tramTower`, `tramCabinGeo`, `tramMove`/`boardBottom`/`boardTop`, `tramNext`/`tramNote`, `tramLights`, `?tramDemo=1`. Scenario 292. | Dec 10 |
| `claude/loving-edison-bnsd1f` | Claude | **4.44.0 Ski schools find more runs, and event fixes (feedback Dec 10 from Adum888 at Granite Ridge and pleh at Granite Heights; Phil: "do all 6 in the same release"). Published Dec 10 on Phil's "Publish" (all six groups green on d05ecfb).** Done: school runs (`classRuns`, `classWhy`, `lapMinutes`, T-bars, top links, base endings), Easy Street link loop (`linkWants`), event rings and setups (`evMarkTypes`), food lines (`complaints.fline`), clockwise rotation (`cwDegrees`), Granite Ridge after-midnight speed. Scenarios 290, 291; 102 updated. | Dec 10 |
| `ccr-7e5b052a-sbf8wu` | Claude | **4.43.6 Lifts side by side up the mountain (feedback Dec 10 at Jump Mountain: "it still says nothing connects to it at the bottom station"). Published Dec 10 on Phil's "Publish" (all six groups green on 6731731).** Gameplay tier (network): full GitHub run. See the Dec 10 note. Before it, **4.43.5 Glades through planted trees (feedback Dec 9 from pleh at Granite Heights: "buildings are in the way"). Published Dec 10 on Phil's "Publish." (all six groups green on 85eb678).** Quick-fix tier: 289, 81, 113, 69. Before it, **4.43.4 No all-day waits for the base shuttle (feedback Dec 9 from MAXMOGS at Timber Valley: hungry guests with 40 places to eat, refunds with 1-minute lift lines). Published Dec 9 on Phil's "Publish" (all six groups green on 7e16b41).** Gameplay tier: full GitHub run. See the Dec 9 base shuttle note. Before it, **4.43.3 Lots with no road in (feedback Dec 9 at Aspen Crest: "my other parking lots weren't filled up"). Published Dec 9 on Phil's "Publish" (all six groups green on 4a5380b).** Gameplay tier (running costs): full GitHub run. See the Dec 9 note. Before it, **4.43.2 Ski school routes overnight (feedback Dec 8 at Grand Hare: "trying to connect a green beginner trail to a ski school… it will not recognize the connection"). Published Dec 8 on Phil's "Publish." (all six groups green on f9acdf9).** Quick-fix tier: 276-ski-classes. See the Dec 8 ski school note. | Dec 8 |
| `ccr-35438940-mjunqs` | Claude | **4.43.1 Fewer false save warnings (Phil, Dec 8: "look into the save errors"). Published Dec 8 on Phil's "Publish when green" (all six groups green on a6df909).** See the Dec 8 note. Before it on this branch, **4.43.0 A split trail stays one trail (Phil, Dec 7: "Yes, build it", from James's next note: "keep it under one trail… control wether u make snow on the top/bottom/or both"). Published Dec 7 on Phil's "Publish." (all six groups green on 7942d1c).** See the Dec 7 linked-parts note. Before it on this branch, **4.42.0 Split a trail in two (Phil, Dec 7: "1. Sounds great", James Rothman's idea at Elk Bowl: "Open only the lower/upper portion of a trail"). Published Dec 7 on Phil's "Publish" (all six groups green on ceb99eb).** See the Dec 7 split note. Before it on this branch, **4.41.0 Snow guns for learning areas, closed trails' lights off (Phil, Dec 7: "fix the trail lights and do snowmaking for learning areas", from James Rothman's feedback at Elk Bowl, Dec 4 and Dec 7). Published Dec 7 on Phil's "Publish when green" (all six groups green on a0f4dc3).** See the Dec 7 note. | Dec 7 |
| `ccr-15ed5236-9y8vh9` | Claude | **4.40 Faster days (Phil, Dec 5: "Let's do all we can to increase speeds"), published Dec 5.** The guest sim is 31–48% quicker (same results), and a skipped day keeps going in a hidden tab. See the Dec 5 note. | Dec 5 |
| `claude/resort-save-compatibility-4gc1nm` | Claude | **Old-save safety net (Phil, Dec 4: worried a resort saved weeks ago won't load after updates).** **4.39.1**, test-tier: feature (saves). The safety net had no saves newer than 2.64.1 (Oct 30), so nothing checked 3.x/4.x saves, and no test loaded a resort file made by an older version. Now: `tests/fixtures/saves` has 3.0, 4.0, 4.10, 4.31, 4.39 (capture-saves.mjs builds what each version can: the 4.x buildings, a truck menu, a lesson lane, a gondola mid-station, an event; types a version lacks are skipped), `32-old-saves` covers 2.x/3.x and new `284-old-saves-4` the rest (shared `oldSaves`). New `tests/capture-files.mjs` + `tests/fixtures/files`: resort files from 4.31 and 4.39 on Juniper, a builder mountain (`c:79631382621k3p`, `CUSTOM_OFF = false` to start it) and a hand-shaped copy of Juniper; `285-old-resort-files` loads each through Your mountains › Load a file on a fresh device, checks it before Play (a day in progress moves on once Play is pressed), then plays on. Checked it fails when the loader is broken. `SAVE_V` (3) in `saveData`; `readResortFile` accepts `3 <= v <= SAVE_V` instead of exactly 3. RELEASING.md says how to add a release's saves and files. Old-version events didn't book in capture (old `bookEvent` returned nothing at midwinter); `migrateEvents` stays covered by 272. Published Dec 4 on Phil's "Publish" (all six groups green on 80c1b1a). | Dec 4 |
| `ccr-ed6716db-engrv1` | Claude | **4.38.0 Food trucks with a menu, and kiosks (Phil, Dec 4: "click the food truck and set what it sells and its particular look"; kiosks "should have their own theme and not related to the themes in the game"), published Dec 4 on Phil's "Publish" (all six groups green on 1468c36).** Truck menu in `B.hue` (0 snacks for older saves; event items keep `it.hue`): `TRUCK_MENUS` (snacks; tacos counter 4; soup & chili warms too; coffee & donuts offers warm+snack; BBQ offers `food` at the lodge price, counter 2), `truckMenu`, `TRUCK_SPECS` via `bspec`, `offers(B)`, `truckApres`. Picked with `truckPick` while placing (also for event trucks), changed on the card overnight (`truckMenu` action; renames only a given name). New types `cocoa` (warm), `waffle` (snack), `drinkhut` (warm by day, après `drinks`, `APRES_VENUES`, can go up the mountain), all in `OWN_LOOK` (no theme models, "Its own look" in the menu) and drawn by `marketHut`. `TAKEAWAY` (truck, cocoa, waffle) generalises the truck's window-paced waits and admission; trucks and huts don't empty bladders. `signMat(type, text, accent)` for per-menu signs. Scenario `280-truck-menus-kiosks`; 25 and 83 updated for the wording. Note: `node tests/building-styles.mjs` already fails on main (garage door args), unrelated. (Claude, Dec 4) | Dec 4, 2026 |
| `ccr-a3dfa152-lpjng5` | Claude | **4.37.5 Parking garages that look the part (Phil, Dec 4: "almost there but there's something off about them"), published Dec 4 on Phil's "Green. Publish." (GitHub run green on 775578f).** Looked at 4 public resorts with garages (Whistle Hills, Wolf Crest, Hawk Bowl and one more; 15+ public resorts have 5–9 garages, often one-row garages side by side, stepped). What was off: the roof was the surface lot's dark asphalt (a lot on stilts), the sides were thin pale rails with the same asphalt showing between them (read as a fence), and the roof's lot poles (2.2 tall) stood taller than a 4-level garage; one-row garages' poles stood at v = -0.15, out in the air beside the roof (and twice over). Display only, no save fields: `DECK_TILE` (pale concrete, the lot's stripes), `DECK_MATS` roof/in × lane × open/closed, `lotPatchMat(userData, on)` used by `buildParks` and `styleLot` (patches carry `deck: 'roof' | 'in'`; a garage's ground floor is `in`, shaded); `garageMesh` draws a two-tone band per level (`ring`: slab edge, then wall to y + 0.18), only the ramps' inner wall, thicker columns, and children: snow on the roof's wall (`GSNOW_MAT`, hidden with bare ground in `styleSnowVisuals`) and two P signs (`GSIGN_MAT`) on the stair hut. `parkPoles` gives garage poles `h: ROOF_POLE` (0.5, scaled in `rebuildLotPoles`), a one-row garage's on its wall. Scenario 219 checks the look (2b). Tested: 219, 193, 36, 78, 55, 32-old-saves pass. Not changed: the night light map makes the pale roof bright (as it does snow). | Dec 4 |
| `claude/new-session-wdnfay` | Claude | **4.37.4 Saves that fit on tablets (feedback Dec 4 from an iPad player at Fox Basin, Ridgeback: home-screen shortcut, "a message pops up every 5 seconds… I clicked it and lost all my progress over an hour"; Phil's tablet shows "This browser’s storage is full" a lot). GitHub run green on 26b344f (after one re-run: 48-trail-end-loop failed twice in the first run, passes 7 of 7 here on the branch and on main; it counts skiers within 0.6 of a trail end at one moment, so it can flake). Published Dec 4 on Phil's "Publish".** Evidence: their iPad sent the same crash report ("The page closed unexpectedly", one snapshot at 08:26:15) six times by 09:13: only possible when removing it from `mm.errq` didn't stick, i.e. setItem failing (8 repeats in 85 such reports that week, 5 theirs). Sizes (characters in `saveData(true)`): Fox Basin 0.30 M between days, 0.94 M at 2 PM with 1,008 guests (sim 0.63 M, `gp` most of it); Granite Ridge 1.30 M → 3.65 M (2,908 guests). WebKit counts a string at 2 bytes a char once it holds any char past U+00FF (from its StorageMap/`String::sizeInBytes`; not checked in a real Safari here, no WebKit in this container). Chromium measured here: 5,242,308 chars a site with or without a ’, so the escaping does nothing on Chrome; Phil's tablet is Chrome, where slimming other mid-day copies and the guest-less fallback are what help (his saves: Frost Run 0.36 M between days, about 1.2 M mid-day; mountain drafts ~42 K each), and saves hold ’ and names (Granite Ridge: 265 such chars), so a busy day is ~7 MB against Safari's 5 MB; other slots' mid-day copies were never dropped (newer than their online copy). Changes: `plainText` (\u escapes for U+0080 and up) on everything `storeSet` writes and the slot list (21 ms on 4.3 M chars; reads back identical); `slimOthers(key)`: other slots' copies with a `sim` are rewritten without it before `storeSet` drops copies; `saveNow` retries a mid-day save without guests (`saveData(false)`; on load that day is closed at that time, everything built and earned kept; pressing Open replays the day, existing behaviour for sim-less saves); `storeFull` sends one `noteError('A save didn’t fit in this browser’s storage', ctx)` a page with stored kinds and KB, mid-day copies, tried KB, phase, slots, `installedApp()` (watch the stats page Errors tab for it). Save to a file fingerprints `JSON.stringify(sv)` (stored copies are escaped now). Not changed: the two-tabs bar (`showBehind`, "saved in another tab… Reload") could also be what they clicked if Safari and the shortcut shared storage; no evidence either way. Scenario 279; 01, 152, 207, 231, 239, 261, 32, 40, 53 pass. | Dec 4 |
| `claude/new-session-wdnfay` | Claude | **Faster Events tab on the stats page (Phil, Dec 4: "Events on the stats page take a long time to load"; he chose fixes 1 and 2). No game change. Published Dec 4 on Phil's "Publish" (stats.html only; quick-fix tier, related scenarios passed).** The time was `admin_events` unpacking every save from the last 7 days (about 1,140, 85 MB) for four small fields: 1.6 s warm, about 4 s cold; the log itself ~5 ms. `supabase/events.sql` (LIVE: applied by Claude Dec 4 as migration `events_split_log_and_saves`, output checked identical before and after: same saves object, same md5 of the rest): `admin_events_log(days)` (12 ms live) and `admin_event_saves()` (each save unpacked once, `materialized` CTE of the four fields; 0.46 s live), both owner-only; `admin_events(days)` now returns the two joined, as before (for a page opened earlier). stats.html: the log draws at once, `#evSaves` fills in when `admin_event_saves` answers; the saves are kept 10 min, so range buttons reload only the log; falls back to `admin_events` when `admin_events_log` is missing. Fake DB: both functions, `d.oldEvents`, `window.__rpcN` call counts. `tests/sql/events.sql` 28 checks (throwaway Postgres 16; the postgres user can't reach the scratchpad, so it ran under /var/tmp); scenario 274 extended; 214, 247, 256, 257 pass. Next if still slow: the game writes a small events note into `summary` (fix 3). | Dec 4 |
| `claude/new-session-wdnfay` | Claude | **4.37.3 See where your event happens (feedback Dec 3, Liam at Glacier Hollow: "it doesn't say where the pond will be, or what counts as the base area"). Published Dec 4 on Phil's "Publish." (all six groups green on c90cad4).** The spot grandstands and stages must be near (`evVenue`, unchanged: bottom of the hardest open run, the longest easy run (`torchTrail`) for the parade and pond, the last park feature, beside the base lodge or main lot) is now named: `evWhere(type)` on the booking card, the booking rows when the size needs a grandstand or stage, and the placement sheet. `updateEvMarks` (in the frame, layer `#evTags`) draws a dashed ring of `EV_NEAR` round it and an orange tag (`EV_SPOT`) while placing a grandstand or stage, or with a booking open in Manage › Events; `startEvItem` flies there; Show it (`evWhere` action) on the card. No gameplay change. Scenario 272 extended; 12, 46, 273, 32 pass. | Dec 4 |
| `ccr-65f37f46-5mbqex` | Claude | **4.37.1 Smoother big resorts (Phil, Dec 3: "Start with the speed release"; published Dec 3 on Phil's "Publish.", after the big-resort review in the Dec 3 note).** (1) `maskFlood` keeps only walkable squares (`M.at`, `M.atN`) and a two-array heap with the old order (identical results checked against the old code), 160 kept instead of 48: Bluebird Point's search time per morning 11.5 s → 0.8 s; the bigger cache changes which end `baseWay` searches from, so ties can pick another equally short way. (2) `openDay`: schedule entries before opening are spread over the first 3 min in order (first step at Bluebird Point ~600 → 68 ms). (3) `crossSites().pair` + `villageLinks(za, zb)` (entries with each end's base, no `baseOf` per call) and `zoneStations` once per step (`r.open`; callers sort a copy): identical results, Mosiland's busy morning 72 → 46 s. (4) `drawPeople` skips figures outside the camera (`figView`, 2.5 margin; `figAll` for `captureSceneCanvas` photos); counts and `t.crowd` unchanged; figure and car buffers upload only the part in use (`updateRange`). Glacier Hollow close up 8.5–10.5 → 4.7–5.4 ms a frame, 4,675 → 416 figures. Scenario 277; 243 edits the mask in place, so `M.at` is renumbered whenever the kept searches are cleared. Checked by running a resort's day on the old and new page with a seeded `Math.random` (`startServer({ source })`): each part alone identical except the cache size and the opening spread. 8 am to 2 pm, old → new, this container: Mosiland 142 → 83 s, Bluebird Point 134 → 115, Cannon 49 → 46, Granite Ridge 216 → 205 (its time is the guest-area look-ahead, not touched); first step 181 → 9, 654 → 56, 275 → 56, 1,061 → 52 ms. GitHub run green on b77fb98. Next if Phil wants it: the look-ahead (`vTrail`/`vLift`/`vHub`, a third of a day, half at Granite Ridge). **Then 4.37.2 Faster resorts with guest areas (Phil, Dec 3: "Can we work on granite ridge and cannon… What's the hold up"), published Dec 3 on Phil's "Publish." (GitHub run green on 24f59e1).** Granite Ridge's hold-up: `vBase` was worked out afresh for every trail and lift that comes back down (≈70 base lifts each time), plus `baseOf`, `hubAt`, `hubDistance` and string memo keys in `vHub`. Now: `vBase` keeps its value per look under `-1 - (zone*32 + depth)` (`vBaseNow` does the work; the zone is kept in the memo by spot object); `vHub` keys are numbers below -1e6; `hubDistance` reads `A.routes.get(q).distance.get(p)` first (exactly what the full path returns when p's square is routed); `hubChoices` keeps distances and `hubExit` by fixed spot (`hubFrom`, WeakMap, cleared when `netGen` changes; not for the guest's own spot); `startHub(T)` keeps the area a trail starts in (same); `baseMask` works out `obstacleSig` once a step (`obsTick`/`simTick`, only inside `simStep`). Same dice, 8 am to 2 pm, 4.37.1 → 4.37.2, identical results at all six: Granite Ridge 186 → 77 s, Mosiland 81 → 50, Bluebird Point 101 → 76, Glacier Crest 78 → 63, Elk Hollow 63 → 60, Cannon 41 → 41. Cannon has no single hold-up: about 0.85 ms per 1,000 guests a step, spread over everyday guest work (`updateSki`, `updateGuest`, `updateNeeds` ≈ 32%; 158 fields per guest, two shapes). Scenario 278; `tests/express-routing.mjs` copies the new helpers. Scenario 218's setup now waits up to 5,000 steps for 20 strong skiers (it drew 3 and 4 on GitHub; locally 6 to 12, needs over 5). | Dec 3 |
| `ccr-f98894ba-zgbxkr` | Claude | **4.37 Ski school classes on the snow (Phil, Dec 3), in stages on this branch, one release at the end ("You can build in stages, but I'd like it released as a full release"). Published Dec 3 on Phil's "Yes. Publish." (all six groups green on 3d2ec39).** Done: steps 1, 2a, and 2b (private lessons + hiring, Dec 3). Classes are sim actors in `classes` (saved in `serializeSim`, `resetClasses` at each day start/end and restore; students stay `st: 'lesson'` with `g.cls`, `g.clv`; the class sets their `until` when it ends). Levels (`CLASS_LV`): 1 first-timers on the closest open carpet/T-bar with area lines (`CLASS_REACH` 25), 2 beginners on a chairlift (reach 40) with a green run back to it (a trail from `L.departing`, following `t.to` trail joins, ending at the lift or within 15 of `L.a`), 3 intermediates the same with a blue (`findRoute`, `classRoute` memo; a lap estimate over 60 min rules a lift out). `classLevel` falls back 3→2→1; intermediates want a lesson at 10% only when some school teaches Level 3 (`blueLessons`). States: meet (up to `CLASS_MEET` 12 or full) → warm 8 → go (legs: `walkLeg` via `baseWay`, ski legs from `runPts`; `legS` leader distance, students a level gap apart, rows of 5 at spots via `formSpot`) → line → ride → go ski → stop → lift again if `lapEst` fits before `end`, else back → done. Lifts: `classBoard` in `loadBottom` (after patrol, before the queue; instructor first; one class a chair), `classMoveUp` counts guests boarded ahead of a class waiting without a lane, `classOff` in `unloadTop`, `classSeats` in `midStop`, `classRiding`/`classWaiting` keep a lift running. Lesson lane: `L.lane` (saved with lifts; switch in `laneSection` on any lift card when you have a school): one chair in 3 (carpet 1 in 2) while there's a line; 35% of those the head of a long line grumbles (`complaints.lane`, report note). Outcomes in `finishVisit` by level. Drawing: `classPose` (on chairs via `guestPos` ride), `drawClasses` instructors; old-save lessons without a class keep the yard (`oldLessons`). Uniform `state.schoolLook`. Card: `classWhere` per level. Preview `?schoolDemo=1` (`SCHOOL_DEMO`, never saves): `schoolDemo()` builds a blue run, learning area + carpet and a school on the Juniper starter (`demoBlueRun`, `demoLearningArea`, `demoSchool`), lanes on, plays to 9:05; card follows a class per level and switches lanes. Step 2b: private lessons are class levels 4 (cap black, for ab 1) and 5 (cap double black, ab ≥ 2), `CLASS_LV[lv].priv`, size 1, `PRIV_LEN` 115, `PRIV_WARM` 3. `findTour` (memo via `classRoute`): from a chairlift within `CLASS_REACH` 60 of the school, DFS over `tourEdges(cap)` (a run from a lift's top, following joins, to the lift it runs into or any lift whose bottom is within 25 of its end) back to the start, up to 4 lifts and 100 min; best = hardest top sign, then most lifts, then shortest. Steps `[lift id, run]` in `c.tour`, `c.k`; `R.home` is a run from the first lift back to itself, used for laps once a whole tour won't fit. Booking: `privWant(ab, spend)` at arrival (3.5–5% × spend × price factor, only if a school has a tour), sets `g.priv` + `wantsLesson`; needs `instrFree(B) > 0` and `privLevel` at the school, otherwise a group class or a grumble. Price `prices.private` (default 350, in PRICE_INFO and the Lessons group; old saves get it from PRICE_DEFAULTS). Outcomes in `finishVisit` (`g.tourN` lifts). Card: `privWhere`. Hiring: `B.instr` (saved; undefined = the size's team `instrBase`), `instructors(B)` 2..`instrMax` (2×), stepper `schoolInstr` in `schoolStaffHtml`; `INSTR_DAY` 200 × (n − base) in `bldUpkeep` while open; `poolSlots` and the busy check in `joinClass` use it. Preview builds a second lift with a black run (`demoBlackLift`) so privates tour two lifts. Step 3 (Dec 3, all stages now built): **Lessons only**: `A.lessons` (learning area card switch `areaLessons`, saved with areas) and `L.lessons` (carpet/T-bar card: Who rides it seg `liftWho` all/learn/lessons; the old `learnLift` action is kept). `lessonsOnly(L)` (per-minute cache of lifts serving a lessons-only area; `loReset()` on a toggle); `canRide` refuses guests, and joining a line (`t.k === 'queue'` in `arrive`) checks it too because several older paths call `goQueue` without `canRide`. `publicLearning()` (an open learning line guests may use) replaces `learningOpen()` in first-timer trail choice; first-timers at a resort whose learning areas are all lessons-only book a lesson half the time (`g.loBook`), else `complaints.lessonsOnly` + report note. **Bigger zones**: `#sizeXL` brush (r 11) shown only for `landMode === 'area'` (`syncSizes`); `areaLinePts` measures the area's width beside the lift and sweeps the outer two lines out to 0.8 of it; Level 1 routes keep `alts` (every serving carpet within 6 min of the best) and `setOff` shares classes out by id. **Decor**: `cutout` (animal in `B.hue`, `CUTOUTS`, picked on its card through `bulbHue`), `cones`, `pizza`, `meet`, `arch` (wears the jacket colour, rebuilt on a jacket change); `learn: true` in BTYPES, Buildings › Ski school tab; canvas boards via `propMat`. `learnFun(B)`: kinds within 30 of the school or on its Level 1 area, +1 lesson happiness each, max 3. Random draws for privates and lessons-only booking only happen when possible, so seeded tests without a school are unchanged (249 failed otherwise). Preview adds props and a Lessons only switch. GitHub run green on 3d2ec39 (after fixing tests/express-routing.mjs, which evals `canRide` alone, and the building viewer, which has no `instructorLook`). Waiting for Phil's Publish. Scenario 276. | Dec 3, 2026 |
| `ccr-fb29a190-9ew3y3` | Claude | **4.36.2 Shuttles go the right way (feedback Dec 3, Sunrise Creek on Ridgeback: "the guests walk over the mountain instead of using the lifts to traverse to other lifts"), published Dec 3 on Phil's "Publish" (all six groups green on 31b5adb).** The resort has three bases (a lot of theirs behind the ridge) with a transit stop at each. `loopArrive` let everyone waiting board whichever bus came, and dropped all riders at its stop; `crossDone` then sent them on (`goQueue`) from the wrong base, so guests for the East base rode to the back base and walked 95 units over a 21-unit ridge (257 such walks by noon in their save). Now: at each stop the bus goes to the base most of the guests waiting there want (the way it came on a tie) and only they board; the empty-bus pickup sets `b.to` before boarding; `crossDone` sends anyone at a base other than `xZone`/`xFinal` on across (`g.xTries`, up to 4). Their day, before → after (same seed): climbing walks 257 → 0, shuttle waiting 84k → 76k guest-minutes, worst stop line 305 → 296, but satisfaction 80 → 73: the front base lifts' waits rose (8→13, 13→18, 17→24 min) now that those guests reach the lines instead of hiking. Scenario 275. | Dec 3 |
| `ccr-fb29a190-9ew3y3` | Claude | **4.36.1 Events on the stats page (Phil, Dec 3: "Can we put stats on the stats page that show events?"), published Dec 3 on Phil's "Publish when green" (all six groups green on 82ddb3e).** The game sends `record_event(pwhat, pk, pmountain, ptype, psize, pinfo)` on each booking, cancellation and event day (`noteEvent`; not from visits, practice, sandboxes or dev runs; key `slot:season:day:<b|c|d><id>`, so a replayed day keeps its latest result). Day info: score, grade, guests, sat, rep, `pen` per check, `miss`, setup need/short, cover, spoiled, refund, `of` [nth day, days]. `supabase/events.sql` (LIVE: applied by Claude Dec 3 before publishing, checked with an owner read; additive: `analytics_private.event_log`, `record_event`, owner-only `admin_events(days)`, which also reads `save.clock` of resorts saved in the last 7 days for events booked this season, bookings ahead (old single `event` too) and traditions). Checked on a throwaway Postgres 16: `tests/sql/events.sql`, 25 checks (tampered notes refused). stats.html: Events tab (7/14/30/90 days, tiles, by event, why days lost points, resorts saved this week, latest 40 days, day by day). privacy.html mentions in-game actions noted with the account ID. Scenario 274. Live baseline before 4.36 (Dec 3): 264 of 1,090 resorts saved that week had booked an event this season (race 201, torch 158, pond 50). | Dec 3 |
| `ccr-fb29a190-9ew3y3` | Claude | **4.36.0 The event planner (Phil, Dec 3: "Start with step 1, one event per weekend"; reputation should suffer "if you don't have the services set up to handle the crowds"; temporary event items "blueprinted until the event day and then disappear"), published Dec 3 on Phil's "Publish" (GitHub run green on 918a4d2; the building preview has an Event setups choice), preview, not published.** `state.events` (a list; old saves' `event` becomes one regional booking in `migrateEvents`, and `event` is still written for rollback), up to 3 weekends ahead (`eventWeeks`), one a weekend (bookings can't share days), sizes `EV_SIZES` (Local 0.6×/Regional/Big-name 2× cost), notice (`noticeF`: 2+ weeks 1.25× of the extra crowd, under a week 0.8×), weather on the day (`evWx`: rain/ice 0.35×, wind 0.6× of the extra crowd) and weather cover (10% of cost, pays back 75% on a spoiled day). Each event day graded by `gradeEvent` (100 minus penalties for turned-away cars, lift-line walkouts and waits, hungry guests, restroom complaints, satisfaction under 70, missing setup at 12 each): Great ≥80 +rep, Good ≥60 +0.4×rep, Poor −rep (rep × size; a learn week 0.3× a day). Traditions (`state.traditions`, +10% extra crowd a level, up to 4; fade a level a season unheld). Setups (`EV_ITEMS`: grandstand `stand`, `stage`, food `truck`, portable toilets = `restroom` with `B.porta`) live in the booking's `items` with a reserved building id; `syncEventSetups` puts them up as real buildings (`B.temp` = booking id, no upkeep or staff, never saved: rebuilt on load) on event days and takes them down after; `evBlueprints` shows the rest. Grandstands and stages count only within `EV_NEAR` (18 units) of `evVenue`. New events: `slope` (needs a park trail; `drawSlope`, `slopeResults`), `glow` (forces night until 8 in `startOps`, ~1.8× night crowd, `updateGlowSticks`), `learn` (Mon–Fri, keeps the weekday plan; +10% beginners in `drawAbility`, 70% of them want a lesson). Spectators fill grandstands and crowd the stage during the show (`drawStands`). Scenarios 272-event-planner, 273-slopestyle; 12, 46, 53, 64, 109, 130, 45 updated for the list. | Dec 3 |
| `claude/new-session-e144yz` | Claude | **4.35.0 The night shift (Phil, Dec 3: "the groomers should be visible more, especially overnight"; he picked: night time-lapse behind the report, a way to skip it, the morning drive home, and a grooming part of the report), preview, not published.** Display only: the night's work is still `finishNight` → `groomNight` at open, with the plan as it stands then. `startNightShow()` (from `endDay`, before `showReport`) takes `today.gplan` (the plan the 4 pm live groomers already drive) or `planGrooming()`. `nightShow = { P, T, t0, t1 (last job's end), from (when the day ended), rate, dawn }`. `stepNight(dt)` runs in the frame loop outside `NO_RENDER`: at least `NIGHT_RATE` (14) game minutes a second and `NIGHT_SECS` (60) at most, then `DAWN_SECS` (3) of dawn. `nightK()` feeds `updateDusk` and the window glow. `theNight()` returns the show only for this resort and season, on that report or the closed phase right after it, so another save, a waited day or summer gets nothing. `drawGroomers` uses its plan and clock; `trailLook` shows its finished trails as corduroy through the report and overnight. `startMorning()` in `openDay` (only when the cats were out overnight) builds `morningRun` home trips from each groomer's last job `endNode` (new field on plan jobs) to its garage, drawn with the existing home-trip `catAt`. A day job (`dayJob`) wins over a morning trip. UI: a Grooming report tab (`groomPageHtml`) with live `[data-nl]`/`[data-nlist]` progress (updated by `nightUi` every 0.5 s, text only, so buttons don't get replaced under a tap), Skip to morning, and a "Play the night shift after each day" checkbox (`localStorage mm.nightShift`, this device). Past reports show only "Last night", plus the new `r.groom.names` (old reports lack it; handled). "Watch the night shift" link in the report footer: hides the report and `#hud` (body.nightwatch), shows `#nightBar` (Skip, Back; Esc goes back) and pauses auto-advance. No save fields; a reload drops the show (groomers parked, as before). Scenario 271; 50 grooming, report and auto-advance scenarios pass, plus 32-old-saves. | Dec 3 |
| `claude/new-session-e144yz` | Claude | **4.34.0 Guests walk round buildings (Phil, Dec 3: "skiers going through buildings and walking under ponds. Always walking in the same lines"; he approved "avoid all obstacles, but go through so they don't get stuck"), published Dec 3 on Phil's "Publish when green" (GitHub run green on 8f079d3; the first run caught scenario 20-lunch expecting a straight walk, fixed in the test).** Base walking: `baseMask` gets a third value `BASE_BLOCK` (3) for squares under a non-decor building (`boxOf(B, BLD_PAD 0.6)`) or within a square of a pond; the memo key adds `obstacleSig()` so building or pond changes rebuild it. `maskCell`, `maskFlood` (with its diagonal corner checks) and `maskWood` treat it as off the base. `baseWay` now also routes walks of 2.5–6 units when `maskBlocked` finds a building on the line (it used to skip all walks under 6). The old fallback stays: no way round within `d*BASE_WOOD+10`, so the walk goes straight. Guest areas: `A.walk` now keeps 0.45 clear of walls (was 0.15) and gains `A.walkTight` (0.15, the old set) with `A.routesTight`. `hubRoute` tries walk, then tight, then `routesAll` (all painted ground), and `hubStart` lets a guest standing on a cleared square beside a wall start from the nearest routed square within 2. Floods carry their `cells`, and `walkHub` corners use them. A sideways lane for base walkers, drawn only: `guestPos` eases each walker (not `hubWalk`, which already has lanes) up to `g.lane*1.1` to one side through the `walkLane` WeakMap, so the sim, saves and outcomes are unchanged. Measured headless over a full day, share of walking samples inside a building, before → after: Cedar Peak 5.1% → 0.65%, Echo Crest 4.4% → 0.5%, Aspen Summit 12% → 0.6%, Pine Ridge 8.4% → 1.4%, Granite Mountain 4.7% → 2.0% (what's left is mostly a short step to a wall rack, finer than the one-square grid). Satisfaction unchanged (±1–3, up at three resorts). Sim CPU +3–10%. Pond crossings measured 0 before and after at all five resorts, so the pond part is preventive. Scenario 270 covers it (lodge and pond in the way, no way round, a guest area with a wall-hugging start, the tight and all-ground fallbacks, the drawn lane); 15 related scenarios pass. | Dec 3 |
| `claude/new-session-e144yz` | Claude | **4.33.0 8× speed (Phil: players ask for it a lot), published Dec 3 on Phil's "Publish" (GitHub run green on 4732c10).** Measured first (headless, this container): CPU per game minute at the busiest time is ~25–50 ms at Cedar Peak (2,200 guests) and ~75–140 ms at Echo Crest (4,000), so 8× is easy for most resorts but not the biggest. Profiled Echo Crest: the time is spread over guest updates (`updateGuest` ~70% inclusive, decisions `vLift`/`baseDecision`/`hubDecision`, per-step rebuilds in `hubComing`/`headedTo`); there's no single O(n²) spot to fix cheaply. So: an 8× button; the frame loop stops simulating after `SIM_BUDGET` (25 ms) and lets the rest of the frame's game time go (like the existing 0.05 s dt cap), so a resort that can't keep up stays smooth and runs as fast as it can; `speedCheck` measures game minutes a second over 4 s and toasts once a session when below 80% of the chosen speed. Steps stay 1.5 game s, so outcomes are unchanged. Real-time, 8 s per speed: starter and Cedar Peak 8.0 game min/s at 8×; Echo Crest 6.1 at 8× (3.9 at 4×), with the toast. Load clamps speed to 8 (was 4). Fits the phone time bar. Scenario 269. Also in 4.33.0 (Phil: groomers stuck going in circles in learning areas): `catAt` drew a learning-area job as a 1.4-unit circle round the area's centre for the whole job (about an hour for 100 squares), then left it parked there and the next drive started from the network node, a jump. New `areaSweep(A, entry)` gives rows two squares apart along the area's longer side, from the network node it comes in at and back to it (`job.to`); scenario 265 checks it covers the area and ends where the next drive starts. A deeper speed-up of the guest sim would help the biggest resorts at every speed: a bigger job, not started. | Dec 3 |
| `claude/new-session-e144yz` | Claude | **4.32.6 Clearer messages about the base (Cedar Peak feedback, Dec 3: "my base area says there is no trail back to base even though it's on bottom of mountain"), published Dec 3 on Phil's "Publish when green" (all six groups green on ef3edcd).** Their current save is fine (one area, all on base ground, every trail returns; it was saved 12 minutes after the feedback). Reproduced on that save: Ridgeback has about 3,100 squares of valley floor behind the ridge that `isBase` rejects (no lot reaches it without a climb, by design since 181), and an area painted there said "Needs a trail or lift leading back to the base." New `hubLowland(A)` (any cell below `MOUNTAIN.baseH + 3.5`) switches the card to "Not part of a base… build a parking lot with a road beside it (Roads › Parking)…". Also found in `openDay`: every base lift stopped (by hand or the plan), every trail closed by hand, or every trail snow-closed gave the snow toast or "Guests need a trail…"; each now names the real reason (read before `endOps`, which restarts plan-stopped lifts). Scenario 268. | Dec 3 |
| `claude/new-session-e144yz` | Claude | **4.32.5 Day reports explain injury claims (Phil saw $400k of claims in a day at Whistle Pines, Dec 3), published Dec 3 on Phil's "Publish when green" (all six groups green on e55d491).** Not a bug: on their save about 130 injuries a day (half are beginners on trails beyond them, no learning area); 1 hut with 2 patrollers reaches about 40, the rest get no help, and 12% of those claim at about $8,100 each, so $49k–$178k a simulated day. The Dec 2 days with about 700 injuries did not reproduce on 4.32.1 or now (layout changed since). `patrolClaimReview` now records `crew`, `huts` and `clinic`; `patrolShortfall(q, inj)` writes "Your 2 patrollers reached 39 of 139 injured guests; 100 got down on their own. That’s about 6 more patrollers, and a hut holds 6 (`PATROL_MAX`): add 4 and build another hut…" in the claims note (and in a new note when 10+ got no help but none claimed); the claims tip names the shortfall. Scenario 108 checks the wording; `tests/patrol-claims.mjs` stubs `patrolTeamSize`. | Dec 3 |
| `claude/new-session-e144yz` | Claude | **4.32.4 Fewer long walks across the base (Echo Crest's second feedback, Dec 3), published Dec 3 on Phil's "Publish when green" (GitHub run 47005893863 green on aa8daf5).** Their base runs 80 units up a valley; in-base walking cost `d * 0.02` (80 units = 1.6 min of line, really 40 min walking or 15 gliding), so guests 4 units from Darth Vader walked about 100 to other lifts (about 2,000 times a day) and about 1,000 were on foot at once, about 470 on trails. Phil chose a fix; "split long bases" was dropped: with base ground capped at 60 units from a lot, 19 of 46 surveyed public resorts would lose base lifts or buildings (hotels, lodges). Fix: `walkFar(g, d)` = minutes past `LONG_WALK` (30) on foot or gliding × `g.qh`, in `baseDecision`'s lift choice and `bestVisit` (× 0.6, like its wait). Fixed-seed day on 8 public resorts (off / this / half past 40): long walks −35 to −53% on long bases; satisfaction unchanged except Echo Crest 89.5 → 86 and a Lone Pine 89.9 → 88 (lifts near the guests already had long lines). Scenario 243 checks `walkFar`. | Dec 3 |
| `claude/new-session-e144yz` | Claude | **4.32.3 Guests keep out of the woods (a guest's feedback at Echo Crest, Dec 2), published Dec 2 on Phil's "Publish when green" (GitHub run 46988632299 green on 4fea33a).** Echo Crest's base ground runs 80 units up a wooded valley (lots at z 69, a village in the Star area guest area at z −15); `baseWay` only went round when the straight line left base ground, so guests walked and glided straight through the trees. Now `baseMask` marks base squares in thick woods 2 (`BASE_WOODS`: 5+ trees in the 3×3 cells round it, from `cellTrees`; rebuilt on `treeRev`, bumped in `refreshTreeShade`), `maskFlood` charges `BASE_WOOD` (4×) to cross them, a straight walk needs open ground (`maskSees(…, false)`), and corners cut through woods no further than the way does (`maskWood`). Their save, 8:00 to 15:00: tree samples crossed 318k → 74k (−77%), walking +8%; walks to cars 17 → 3 trees each; day 36.9 s vs 37.7 s before (`baseWay` 3.2 s vs 0.4 s of it, 818 floods vs 79). `base-walk-probe.mjs` (random spots on fresh, unbuilt bases, mostly forest) now goes round on most walks, 1.14 to 1.2× straight. Scenario 243 extended. Scenario 249 failed on GitHub (worst estimated wait 16 min vs a 15 limit, 2 in line; old code also went over 15 on 1 of 8 seeds, new on 3 of 8): on Phil's call it now checks `lineWait` (the line as it stands) instead of `estWait` (which counts guests walking over), over days 7, 3, 11 and 99; worst 8 min (old code 11). | Dec 2 |
| `claude/new-session-e144yz` | Claude | **4.32.2 More groomer garages (Liam's feedback at Glacier Hollow, Dec 2), published Dec 2 on Phil's "Publish when green" (GitHub run 46977361677 green on e829a35).** `routeFrom` cached by `src.key`, but a garage being placed has no id, so `garageSrc` gives `key: null` and every spot tried after the first reused the first spot's routes (until `netGen` changed). On Liam's public save (2 large garages, 52 trails) all 3,721 spots on a grid were refused; now 233 pass. Fix: no caching without a key. Scenario 262 checks a far spot then a near one. | Dec 2 |
| `ccr-210fb547-n9tjpt` | Claude | **4.32.1 Groomers get everywhere they should (Phil, Dec 2), published Dec 2 on Phil's "Publish" (GitHub run green on d06c63f).** Reach and routes share one network that crosses base areas, guest and learning areas, stations and touching snow (see `GROOMING_BRAINSTORM.md`, 4.32.1). Scenarios 262, 263 updated. | Dec 2 |
| `ccr-210fb547-n9tjpt` | Claude | **4.32 Groomers of your own (Phil, Dec 2), published Dec 2 on Phil's "Publish" (GitHub run green on 85a892f); on by default (`?groom=0` for the old way).** Plan and progress in `GROOMING_BRAINSTORM.md`. Steps 1 (garage in 3 sizes × 4 styles, the groomer model; scenarios 82 and 83 count 37 models now) 2 (reach, buying groomers; scenario 262) 3 (the night's work, costs, report; scenario 263) 4 (guest effects: moguls from skiing, falls, corduroy; scenario 264) 5 (groomers seen; trail looks; scenario 265) grooming closed trails in the day (scenario 266) and 6 (switch-over: hired crew week, free garage and groomers for older resorts, changelog, guide; scenario 267) done. | Dec 2 |
| `ccr-210fb547-n9tjpt` | Claude | **4.31.1 Invitation rewards on a weak connection (Dec 2), published Dec 2 on Phil's "Publish when green" (GitHub run 46922267761 green on 9c600f3).** Fixes the `87-referrals` flake (red on main after 4.31, and in 4.30's run): on a lost `referral_claim` response the catch's `syncReferralBalance` recovered the credit, but the server's save into the row moved `updated_at` without `seenOwnChange`, so the next scheduled `cloudSave` saw `onlineIsAhead` and `loadNewerSave` reloaded the page. Now it calls `seenOwnChange` when the balance sync raised the credit. 87 locally: 16 of 16 (before: 2 of 6 failed first try, same on 4.30.2). |  Dec 2 |
| `ccr-210fb547-n9tjpt` | Claude | **4.31 Save your resort to a file + no false "hasn't saved online" warnings (Phil, Dec 2), published Dec 2 on Phil's "Publish when green" (GitHub run 46918546025 green on 90aced6).** Warning: 94 in 4 days (40 players); 90 of them saved online afterwards, most waits 3 h+: progress from a day closed mid-way (`pendSince` set by mid-day saves) warned at the next day's end, just before the upload. Now `pendingFor` (toast, `noteError` and the card's badge) needs `s.upFail >= s.pendSince`: `upFailed(slot)` in `cloudSave`'s catch and on `onlineIsAhead`. Files: `saveToFile(id)` (live: `saveData(true)`; else the local copy, or `fetchSave` when online is newer), JSON `{ game, kind: 'resort', fv: 1, gv, name, mt, when, made, check, save }`, `check` = `fileCheck(JSON.stringify(save))` (salted hash, stops hand edits reaching leaderboards). `readResortFile` refuses other files, edited ones, newer versions, unknown mountains (map ids need `sv.map` or a kept doc). `loadResortFile(file, 'new' | id)`: new id for a free slot, or replaces a slot (sets `seenAt` to the online copy's time so the upload goes over it); `useSlot(id, null, 'title')`, reloads onto another mountain (`mm.fileLoaded` toast). UI: ⋯ on a card (`.sc-opts`: Save to a file, Load a file here, Delete), `fileAsk` confirm card, a Load a resort file card, `#mFile` in the game menu, `#resortFile` input. Scenario 261. | Dec 2 |
| `ccr-7278932b-t0lsad` | Claude | **4.30.2 Suggest a feature back on the title (Phil, Dec 2), published Dec 2 on Phil's "Publish when green" (GitHub run 46910891351 green on 2830a28).** 4.25 dropped the title's Suggest a feature card (it had become a footer link, then went). It's back as `#fbLink` (`.guidecard.fbcard`, 💡, slim line "Ideas & bugs" on wide screens) between What's new and the coffee card, opening `openFeedback('idea')`; the box's switch covers bug reports. Scenario 13 checks it; 209, 144 pass. | Dec 2 |
| `claude/new-session-ggva7p` | Claude | **4.30.1 Guests ski from a lot between two bases (a guest's feedback at Aspen Peak, Ridgeback, Dec 1), published Dec 2 on Phil's "publish when green" (GitHub run 46810653926 green on 135dc9f).** Their only lot (x 1.3, z 67) joined the Main base in `baseList`, but `baseOf` only used the map's lot sites while `baseCount()` equalled `mapBaseCount()`, so both lifts (z 43–45) were nearer the East site and counted as the East base: `crossCost` Infinity, every carload went home in `baseDecision` (`!best`). Reproduced from their save: 751 arrivals, 0 skiing. Fix: `baseOf` uses `basesMemo.flat` (map sites plus your lots) whenever a two-base map has lots of yours. Scenario 260. Watch for: guests on Twin and Ridgeback resorts choosing a different base for lifts near a lot built between the bases. | Dec 2 |
| `claude/new-session-jxkqgz` | Claude | **4.30 All snow guns at once (Adum888's idea, Nov 30), published Nov 30 (GitHub run 46505657587 green on 5d29549 after one re-run: 87-referrals failed twice in group 3, then passed; it's timing-sensitive, with fixed waits around cloud sync).** Manage › Snow (`weatherSheet`): `allSnowSection` with `smSeg` Auto/Always/Off for `smAll()` (every trail with guns, guest areas `smHubs()`, `state.baseSm`; shows mixed when they differ) and a Guest areas row; actions `smAll`/`smHubs`. Trails list: All trail guns Auto/Always/Off (`bulkSm`, trails only). No save change (modes already saved). Guide updated. Scenario 259. |  Nov 30 |
| `claude/new-session-jxkqgz` | Claude | **4.29.1 Night crowds spread across lifts (guest feedback from Sunrise, Nov 30), published Nov 30 (GitHub run 46504021602 green on 91d2bf6).** Reproduced on the player's public save: at night Village Express reached 1,663 in line (about 200 min) beside Sunrise Express with about 50; 1,006 guests left over lines. Cause: night arrivals come together (nightSchedule, mostly 950 to 1000), and guests walking to a lift through a guest area (`walkHub`/`viaHub` with `hubQueue`) weren't in `L.incoming` until they reached it, so every guest deciding saw an empty line. Fix: `liftWait` adds `hubComing(L)`, a once-a-step count of guests whose walk ends in that lift's `hubQueue` (`hubLineAdd` from `setMove` for walks that set off after the count, once per guest). `liftWaitShown` stays the visible line. Same save after: worst line 57 min, spread over five lifts; 15 left over lines. Scenario 258. | Nov 30 |
| `ccr-5dbb9335-tyyc3a` | Claude | **4.29 Resort of the day from all good resorts + 4.28.1 Staff pick badge fix (Phil, Nov 30), published Nov 30 (GitHub run 46496744000 green on b074417).** 4.28.1: `.visitbar span` rules hit the `.ptag` inside `#visitText`; now `.visitbar > span`. 4.29, Phil's picks: not only staff picks; $500k bonus; creator name required; "good" = lifts and trails for now. **SQL `supabase/rotd.sql` (LIVE: Phil ran it Nov 30, checked: 3 functions, the table):** table `rotd` (day, mountain_id, owner, name, staff, skipped; one non-skipped per day), `rotd_today()` (the first caller each UTC day picks: public, photo, played in 7 days, 5+ lifts, 10+ trails, creator name, not sandbox/guest, `match_clean` name, not that resort in 30 days, not that owner in 14 (skips don't count); weighted draw: staff picks ×3, the 10 busiest ×0.3; nobody fits: a staff pick; the day's pick gone private: another), `admin_rotd()`, `admin_rotd_skip()`. Live Nov 30: 42 resorts by 33 players fit. 14 checks in `tests/sql/rotd.sql`. Game: `loadRotd` asks `rotd_today` (error: the old staff-pick turn), `ROTD.mine` → card says yours (no Visit), `socialLine` adds 🌟; `socialBonus` pays `ROTD_BONUS` per new day in `rotd` (`state.social.rotdPaid`). stats.html: Resort of the day card in Resorts (today, 30 days, Skip today). Scenario 257; fake DB `d.rotd`, `d.noRotd`. Also in 4.29 (Phil): comments in the visit menu (`#visitCmts`) and the game menu for your own resort (`#mCmts`, count or "N new"), both kept by `refreshCmtsBtns`; 256 extended. | Nov 30, 2026 |
| `ccr-5dbb9335-tyyc3a` | Claude | **4.28 Likes and comments on every card (Phil, Nov 30), published Nov 30 (GitHub run 46490227383 green on 0733a76).** An earlier session on this was lost (nothing pushed); rebuilt from a fresh brainstorm. Phil's picks: like button on cards, comments on cards, owner tools, new-comment note; named players comment; Report + stats page. **SQL `supabase/comments.sql` (LIVE: Phil ran it Nov 30, checked: 6 functions, 3 tables, the likes delete policy; additive):** `comments` (kind `resort`/`mountain`, target id as text, owner stamped, name, body ≤ 280, hidden), `comments_off`, `comment_reports`, a delete policy on `likes` (take a like back), `comment_counts()`, `comment_post(pkind, ptarget, pbody)` (named profile user, chat bans, public target, not off, 20 s / 30 a day, `match_clean`), `comment_delete(pid)` (writer, target owner or Phil), `comments_set_off`, `admin_comments()`. 34 checks in `tests/sql/comments.sql` on a throwaway Postgres 16. Game: `CMTS` (counts, off, `myLikes`, `mySLikes`; `loadCmts` once a minute), `cardActs(kind, id, owner, name)` on `browseCard` and the mountain browser's cards (`.mbc` is now a div, role=button), `likeCard` (insert, or delete with `.select()` so a missing policy shows as a failure), `openComments`/`cmtRender` in `#cmtBox`; `smCmtBtn` on a mountain's page; `socialLine` counts comments (`mm.seenSocial[id].c`), its link opens them (`data-slot=comments`). Before the SQL: no bubbles, likes only (taking back fails with a message). Like bonuses are safe: `socialBonus` pays above a high-water mark (`likesSeen`). stats.html: Comments tab (`loadComments`, badge for reported, Take down). Scenario 256; fake DB `d.comments`, `d.commentsOff`, `d.commentReports`, `d.noComments`. | Nov 30, 2026 |
| `ccr-f6375a84-hq89m0` | Claude | **4.27 Fame leaderboard (Phil, Nov 30), published Nov 30 (GitHub run 765 green on 9cb66a4).** Live data Nov 30: 354 of 3,706 public resorts sit at the 150 reputation cap (298 owners, 117 in season 1), so the Reputation board is a tie. Phil picked a new Fame board first, with no change to how resorts run, and then had the Reputation board removed in the same release (summaries still carry `rep`; bring it back if reputation becomes earned and kept). `BOARDS.fame` = round(`recentGuests()` × reputation), in `summaryDoc().fame`. `recentGuests()`: `records.recentGuests`, a rolling average of open winter days (`FAME_K` 2/15, about 14 days) updated in `recordDay` (summer never calls it; 0-guest days skipped); saves without it start from `state.history`'s winter days with guests. Summaries without `fame` (not saved since) stay off that board, never guessed. Boards can carry `note` and `empty`. No database change. Scenario 255. Next ideas (Phil liked 2 and 4): reputation drifting toward a level set by recent satisfaction so 150 is earned and kept; needs test seasons first and must not hit current mountains unfairly (rep multiplies demand, tickets, passes, night, summer, loans). | Nov 30 |
| `claude/new-session-96l8s0` | Claude | **4.21 Higher ticket prices (Zac's feedback, Nov 28 to 29), published Nov 29 (GitHub run 739 green on 4c6ed43).** Phil chose raising the price limits over the 6,500 cap (Nov 29). `ticketMax(peak)`: $500/$600, matches keep $250/$300. `demandForDay`'s price factor × `steepF(p)` = exp(−(p − 300)/300 × 1.8) above `TICKET_STEEP` (300), so nothing changes at $300 or less ($450 keeps 41%, $600 17%). `ticketStep`: buttons go $25 at a time above $300. Scenario 246. Also in this release: (1) Condensed summer: `B.yday` revenue and profit × `today.standIn`, so buildings add up to the report (before: lodge $1,120 vs food line $2,800); `summerStandIn` also scales claims, après and night. (2) Summer upkeep on a condensed day is `summerBillTotal()/days.length` (about 6× a full-summer day, not 2.5×): total unchanged, now explained on the report line and note, and in the guide. (3) Full house note: no "raise prices" at `TICKET_MAX`/`TICKET_PEAK_MAX` (250/300). Zac's Cannon (Nov 29): $210/$300, rep 1.48, full 10 of 14 days, 10k to 19k guests. The 0.12 floor on the price factor stays (reached at about 2.2× fair) for prices up to $300. Scenarios 200, 202 extended. | Nov 29, 2026 |
| `ccr-aeff73e1-7acyel` | Claude | **4.20.1 fire pit rush, published Nov 27 (GitHub run 736 green on e17acb4)** (Adum888: at the start of night skiing crowds crossed the base to one fire pit, found it full, then went to a trail at another base). Free outdoor seats only counted guests sitting or in line, and at closing hundreds decide in the same step. `headedTo(B)` counts guests walking or gliding to each building (recounted when `state.time` or the `guests` array changes; `startVisit` adds each new one), and `seatFree(B)` adds it to the seat check in `bestVisit`, `maybeApres`, `anotherRound` and `seatTaken`. Scenario 245: on 4.20, 20 guests by or heading to a 14-seat fire pit; now 14, none find it full. Also: scenario 237 put a guest on skis with no trail while the game's clock could still tick, so it failed now and then (`updateSki` reading `g.T.samples`); it now pauses first. **4.20 published Nov 27 (GitHub run 734 green on e02b6db).** Road bridges (Phil chose the automatic bridge and twice a creek bridge's price): `bridgeOver` marks samples whose width is over the access road (`ROADD`) or your roads (`PROADD`) `over`; `trailRoadDecks` (not `roadDecks`, which is the road's own creek bridges) makes each stretch a deck `ROAD_CLEAR` (0.55) over the road's highest point with `ROAD_RAMP` (8 samples) of ramp each side, all `bridge` and `rb`, `gy` keeping the ground. `analyzeTrail` rates and measures steepness on `gy`, eases the uphill check by the bridge's rise, splits `an.bridges` (creek) from `an.roadBridges`, and refuses more than `ROAD_SPAN_MAX` along a road. `bridgeEarthwork` leaves ground under `rb` alone. `buildBridges` draws them in concrete and steel (`RB_DECK`, `RB_RAIL`), no posts in the road. `netChanged` → `rebridgeTrails()` resamples trails near roads (load runs it too, as player roads aren't stamped when trails load), so old crossings get a free bridge. `roadCheck` charges 2 × the trail's bridge for each trail it crosses that isn't already bridged there (`overTrails`, `trailBridges`). Scenario 244. Access roads run on the flat valley floor, so in practice road bridges are over your own roads on slopes. **Walking round the base:** `setMove` sends a walk or glide whose straight line leaves base ground (`baseMask()`: `isBase` per square, rebuilt with `baseReach`) round it: `baseWay` floods from the goal square (`maskFlood`, 8 ways, cached for 48 goals, or read backwards from a flood at the start, so walks back to each car reuse the lift's), keeps the corners (`maskSees`), and wraps `then` as `{ k: 'bway', m, path, next }` (`arrive` walks it, `walkGoal` unwraps it). No way round within 3× the straight line: straight, as before. `tests/base-walk-probe.mjs`: 1 to 10% of random base walks go round, mostly about 2% longer; a new goal costs about 3 ms once. Scenario 243. **Skip speed:** `tests/sim-profile.mjs` (CPU profile of `simStep` at the cap): about 1 µs per guest per step, spread evenly (lift and trail choices about 30%, needs 16%, moving and skiing the rest); caching `vBase` and `trailFit` per decision changed nothing measurable (3.6 → 3.7 ms a step), so it was undone. **Bridges over roads:** trails cross roads at grade today, with no effect; design questions with Phil. **4.19 published Nov 27 (GitHub run 731 green on 0b17a5c).** (1) `baseGunZone()`: base guns cover only base squares no guest area with its own guns (`A.sm.on`) covers; `baseGuns()` can be 0, auto mode reads `baseGunDepth()`. (2) `today.bareHubs` (guest areas under `BASE_NEED` at day start): `walkHub` stings −4 once a day per guest (`g.mud`, shared with base mud) and walks at 0.75 pace; report `hubMud`, tip, card warning. (3) `trailTrue(t)` (terrain; glades, learning areas and links keep their sign) drives `runDone`, `updateSki` speed and falls; `trailFit` uses the sign until the guest has skied it (`g.seen`). Mis-signed runs cost another −2 × RUN_W (`complaints.misSign`). (4) `liftInLine`/`liftRiding`/`liftWaitShown` count village gondolas' `L.xq` lines and `xride` riders (label, card, Lifts list, chips); `crossCost` read `L.xq[za]` (a base number) so it never saw the line, now by end. (5) `pairsLeft(B)` (rented plus in line, under inventory): arrivals pick a shop with skis; at an empty shop an arriving guest tries another before giving up. Scenario 242. Not done, reported to Phil: bridges over roads, walking round an L-shaped base, Skip speed on big resorts, the 6,500 cap. | Nov 27, 2026 |
| `ccr-816a1ef3-gkyzp5` | Claude | **4.16 published Nov 18 on Phil's "Publish" (GitHub run 714 green on d8de7fd; from Adum888): bus stops beside your roads.** `B.road` (saved) is the player road a station serves, set by `stopRoad` on build and move; `nearestRoad(p, B)` keeps a station to its road (none: the access road), and for a draft looks at `busRoads()` (roads, not driveways, with a way in) too. `stopDrive` is the drive in for `busPath`; `loopPath` joins two stops' drives at their shared prefix when either is on your road. Driveways are redrawn in `netChanged` (roads load after buildings). `roadCheck` refuses a driveway or a reroute away from a station; `cutOff` warns, and `removeRoadNow` refuses, when a station would lose its road. Player-road stops get the plain apron (`busBayGeo` returns null). Scenario 238. Also in it:  report `trailsOpen` counts open trails with snow, not `runnable` (which only counts lit trails while the lights are on); guests inside a building that offers `rr` reset `bl` (`updateNeeds`); `g.mealSet` marks when a guest set out for lunch (`seekMeal`, `startVisit`), so `onMealTrip` keeps them from turning hungry for `MEAL_TRIP` (60 min) and `recordMealOutcome` counts a trip that set out in time as on time. Scenario 237. **4.15.2 published Nov 17 on Phil's "Publish when green" (GitHub run 711 green on 9f47740; from Adum888):** `bldStaff(B, mode)` is each building's crew (condos: unsold share only), used by `planCosts` and now in `B.yday.profit` (× `staffRate(P)`), and shown on the building card. A closed condo keeps full upkeep (closing only stops rentals). `campDropOff` skips full camps (`nearestOpen` takes an `ok` filter). Scenario 236. **4.15.1 best day without pass sales, published Nov 17 on Phil's "Publish when green" (GitHub run 709 green on f12c486):** `dayOwnProfit(r)` (profit minus `rev.passes`) for `st.best`/`st.worst` and `records.bestDayProfit`; `fixBestDay` re-picks the current season's best/worst on load (`seasonStats.ob` marks new seasons). Older all-time `bestDayProfit` records were nearly all opening days (1,241 of 1,361 public resorts had pass sales at least half the record): Phil chose to reset them, so `fixBestDayRecord` rebuilds it on load (`records.ob`) from this season's days (`seasonOwnDays`) and kept reports. Resorts nobody plays keep their old number. Scenario 235. **4.15 Adum888's feedback, published Nov 17 on Phil's "Publish" (GitHub run 706 green on d7597fe).** Snow gun Auto targets by difficulty in the Trails list (`smTargetsHtml`, action `bulkSmTarget`, a match knob; groups by the sign shown). `needOf` uses the terrain (`t.an.rating`), not the sign. `hadRun(g)` (a lift ride, `g.vert` from any run, or `learnLaps`, which a lesson sets to 3) decides refunds and the no-run stay-on rule, so guests skiing trails from the base or finishing a lesson keep their ticket. `liftPlanMode`/`liftCapShown`: the Lifts list and the lift card show slow capacity and ride time, before the day too (next day's plan). Scenario 234. | Nov 17, 2026 |
| `ccr-8e349882-xbxp58` | Claude | **4.14.1 earlier day reports (Money › Last day opens it; ‹ Day before / Day after › and ← → in the report, `rpStep`; GitHub run 704 green on 5ce5f01) and off-site parkers counted back (`offBack`), published Nov 16.** **4.14 park features (tap one on the map; Remove it tonight marks `f.rm`, gone overnight in `featsTonight`), 4.13.1 save safety (two tabs) and 4.13 angled footprints published Nov 16** (4.14: GitHub run 701 green on 03ceda0; from MisguidedSoul) (GitHub run 696 green on 0ac317f; from astemix's idea): a building at an in-between angle is checked by its turned rectangle (`bb.r`, the lot `rect` shape), not the square around it. Quarter turns unchanged. Scenario `230-angled-footprints`. Possible next step: area walking and lot-reserve checks still use some square boxes in places that only cost a little space. | Nov 16, 2026 |
| `ccr-f6d5800e-tb0d20` | Claude | **4.11.1 late-arrival hunger published Nov 14** (GitHub run 687 green on 555e3b9; from Spruce Heights feedback). Open: a map of where guests went hungry (Phil to decide). **4.11 performance published Nov 14** (GitHub run 685 green on 1ef3f10). Next batches, if Phil wants them: per-trail draws, `updateEveningGlow` signature strings, desktop shadow map size. Done in 4.11: trees culled close up, buildings batched, thinner trail ribbons, idle/120 Hz frame pacing. Phil: "work towards one big release, in batches". | Nov 14, 2026 |
| `claude/new-session-7rpfw9` | Claude | **4.10.7 published Nov 13** (GitHub run 681 green on 47a4be4). Next: restore the guest's two wiped resorts (`mountains` rows `95e3a00b…`, `ec9ac7fa…`). Backups are physical (no download), so the plan is Phil's "Restore to new project" from the Nov 13 09:00 UTC backup, read the two rows there, and write them back to live only with Phil's OK. | Nov 13, 2026 |
| `ccr-e39f50db-ipao7i` | Claude | **Summer after 4.0**: step 5 of the launch list (Phil picks). 4.0 published Nov 10. | Nov 10, 2026 |
| `ccr-3b16a015-2s6ndk` | Claude | **3.8.4 to 3.11 published Nov 6 (leveled ground stays put; leveling draft; snowmaking ponds; bigger rentals, schools and camps).** `restoreTerrain`'s old-save repairs (creek bed, roadbed) ran on every load and every undo, pulling leveled ground beside the road back about 1 unit over 3 reloads. New saves carry `tv: 1` and skip them. Next on this thread: land-edit preview (Apply/Cancel), then painted snowmaking ponds and pumphouses. | Nov 6, 2026 |
| `ccr-373e923a-qdafh9` | Claude | **2.83 to 2.83.5 King of the Mountain beta published Nov 2.** The Hetzner match server follows the branch named in `match/server-branch.txt` (`main` from Nov 2, 23:5x UTC): it writes a systemd override (`/etc/systemd/system/mm-match.service.d/branch.conf`) and restarts when that file names another branch. So only published code runs live matches. First Beta Cup lobby is live in the DB, starting Nov 2 23:00 UTC (6 pm EST). Multiplayer groundwork: test match runner (`match/`), server setup, Crown Peak 3-player match map (`?matchMap=1`, wedge-shaped land via `MOUNTAIN.area`, never saves). Not for release yet. | Nov 2, 2026 |
| `feature/terrain-parks-preview` | ChatGPT | **Superseded** by Claude's rebuild above (Phil's call, Nov 1). Left as it was; don't merge it. Delete it once 2.70 ships, if Phil agrees. | Oct 30, 2026 |

## Mountain editor (published in 4.3, Nov 10)

Phil's calls (Nov 10): free brushes; guests can play shared mountains but only signed-in players publish; the old slider
builder stays as a starting point; most players are on desktop (he tests on a phone); streams and the access road are
the player's to draw; raising land brings the land around it up too, with detail added afterwards. Built in hidden pieces like summer: no `CHANGES`, guide or roadmap entry until it opens.

- **A hand-shaped mountain is a document** `{ v: 1, name, from, h, road?, creeks? }`. `from` is the built-in mountain it
  started as (`MAP_FROM`: not Twin Notch yet), which gives the weather, crowds, cash and forest seed, and the road and
  creek until the player draws their own (`road`: points from off the map to the base; `creeks`: points per stream;
  a drawn road drops the old one's `branch`, `lots` and `town`). `h` is every
  grid height before the road and creek are cut in, to 1/64 unit, packed by `encodeHeights` (about 37 KB of text).
- **Its id is `c:m` + a fingerprint of the document** (`mapIdOf`), so a mountain can't change under a resort (`sv.n` must
  match), and it counts as custom everywhere with no database change: `isCustomId` is true, the server's `c:%` rule puts
  it on the Custom board, goals are `GOALS.custom`. `parseRecipe` returns null for these: check `isMapId` first.
- **Every save on one carries the document** (`sv.map`). `mapDocFor(id)` looks in `mm.map.<id>` (kept by Play until the
  first save; `pruneMapDocs` clears the rest), sessionStorage (a visit: `visitResort` fetches the save first), then the
  slot's save. If the document is missing, `mountainDef` falls back to Juniper Ridge and `onThisMountain()` is false, so
  nothing is saved over the resort.
- **Editor** (`EDITOR`, `ED`, `editorStart`): `MOUNTAIN.height` reads the live grid `ED.E`; `edBrush` changes it,
  `edApply` recomputes `HT` through `groundAt` for that patch (mesh, normals, grades, trees' heights), and the forest
  grows back 350 ms after a stroke (`growForest`, split out of `generate`). **Wide reach** (on by default) makes Raise
  and Lower move the land out to four brush-widths. **Stream** and **Access road** are drawn by dragging; a stream
  applies live (`edApply(…, full)` redoes `ROADD`/`CREEKD`), a road saves and reloads the page, because the base, lot
  and drive are laid out at load (`ROAD_WORLD`, `LOT_DRIVE`). Drafts live in `mm.mapdraft.<key>` (8 at
  most), autosaved; Play freezes the draft into a document and boots `{ then: 'newMap', mt }`.
- **Blank slate and ponds** (Phil, Nov 10): the editor now opens on a blank slate (`gridOf(M, true)`: gently tilted
  land, about 14 units of rise front to back plus soft swells, nearly all Easier), with no streams (`creeks: []`) and no
  road. A draft with no road yet carries `noRoad: true` (and `blank: true` for its label); these live only in the draft
  (`edDraft()`), never in the document, so ids don't change. Until a road is drawn the mountain uses `NO_ROAD`, a stub
  off in the corner past the land (the base, lot and drive are laid out from the road at load, so there has to be one),
  and the road and lot meshes are hidden. Play refuses until a road is drawn. My mountains offers Blank slate, A copy of
  this one, and Edit this mountain (a built-in one's own shape; the old "plain slope" is gone). An untouched new mountain
  isn't kept until it changes. **Ponds**: the Pond tool paints squares (`edPondR`, brush up to 8); `edPondEnd` keeps the
  squares `pondCellProblem` allows and the biggest connected piece (16 to `POND_MAX_CELLS` 600, `MAX_PONDS` 6). They are
  the document's `ponds` (cellKey numbers; in `mapIdOf` only when present, so older ids are unchanged). In the editor
  `edApply` digs each pond the change reaches into the fresh ground (`ED.pondObjs`, real `addPond` meshes). The forest
  keeps two squares off them (`M.pondSet`, `nearMapPond` in `growForest`), so a resort's tree count matches. A new resort
  on the mountain gets them in `applySave` (`mountainPonds`): dug, with pumphouse, `cost: 0`, `free: true` (saved; the
  pond sheet says it came with the mountain). Running snow guns on pond water is paid as usual (`POND_PRICE`), which is
  Phil's "pay for operating". Play refuses a pond that runs into the road, a stream or past the property line.
  `validPond` can't use `keyX` (not set up when the mountain is read at boot). Scenario 212 covers all of this. (Claude, Nov 10)
- **Friendlier panel** (Phil, Nov 10): tool tiles with line icons (`ED_ICON`, `edTile`) in two groups, Shape the land
  and Add to it; a one-line hint for the tool in hand (`ED_HINT`, `#edHint`); Size, Strength and the Wide reach switch
  show only for the tools that use them; undo and redo are icons by the name; a "ready to play" list (`#edReady`: road,
  streams, ponds, with Clear links; "Draw an access road" picks the road tool via `data-pick`); Play is greyed until
  there's a road; View chips (Move the view toggles); the long instructions sit in a closed "How it works". (Claude, Nov 10)
- **Start over** (Phil, Nov 10): `#edReset` asks once (the label changes for 4 s), then `edReset` writes the draft back
  as it began (blank slate, or the built-in mountain's own shape with its road and streams), keeping its key and name,
  and reloads (the road is laid out at load). It can't be undone. (Claude, Nov 10)
- **Phones look first** (Phil, Nov 10): on touch (`edTouch`: coarse pointer or no hover) the editor opens with
  `ED.paint` off, so a finger moves the view until a tool is picked. Tapping the tool in hand again puts it down (also
  on desktop). The Move the view chip is now "Look around"; the hint says how to put a tool down. Scenario 212 checks a
  390-wide touch page. (Claude, Nov 10)
- **Phil's calls, Nov 10 (later):** no pumphouse upkeep for a mountain's own ponds, because ordinary ponds have none
  either (only the snow they make is paid, at `POND_PRICE`). The old slider builder (`openBuilder`, recipes) is retired
  when the editor ships: keep `makeCustom`/`parseRecipe` so existing custom resorts still play. The playable check does
  **not** need a green way down from the top.
- **Playable check** (step 2, first half; Nov 10): `edCheck()` lists what a resort needs, shown live in `#edReady`
  and enforced by Play (first failing item's `msg` as a toast): an access road; the road's end within `ED_BASE_UP` (2
  units, about 65 ft) of the lowest ground on the land, since base ground is `baseH + 3.5` (a pit dug lower elsewhere
  would leave the base on a hillside); at least `ED_FLAT` (65%) of the land within 12 of the road's end under 0.15
  grade, for the lot and a lodge; at least `ED_VERT` (500 ft) of vertical (a blank slate has 480, so a mountain must
  be raised); ponds clear of the road and streams. Calibrated on the game's mountains: road ends 0.5 to 0.9 units above
  their lowest ground, nearly all flat round it, 595 to 2,028 ft vertical. Failing items have a Show link (`data-show`,
  `flyTo`). No green-from-the-top rule (Phil). Sharing by link is next. (Claude, Nov 10)
- **Menu in the editor** (Phil, Nov 10): the game's own mountain button (`#badge`, sub line "Mountain editor") shows
  as its own card at the top left, as in a resort, and opens the game's `#menu`; the editor panel sits below it (its
  top follows the badge's bottom). Resort-only items are hidden by
  `body.editor` CSS (goals, leaderboard, profile, invite, trail edges, help bulb, controls hint, start over, KotM).
  `mTitle` is replaced in the editor: it keeps the draft and loads the page without `?editor=1`. (Claude, Nov 10)
- **Bases away from the bottom** (Phil, Nov 10): the first release keeps today's rule, base on the lowest ground,
  so every shared mountain works. "Base anywhere" (a summit or mid-mountain base) is a later game feature. It would
  mean: the base set by the road's end, not the lowest ground (base ground a band round that height, joined to the
  lot; snow and temperature still by real height); in `flowSets`, trails that start at the base become ways in and a
  lift whose top is at the base becomes a way home; guests ski down first and ride up to leave. Then `edCheck`'s base
  rule relaxes. (Claude, Nov 10)
- **Sharing by link** (step 2, second half; Phil's calls Nov 10: makers can delete, Copy to edit included and the
  maker can turn it off, a player name is required). SQL `supabase/shared-mountains.sql` (LIVE: Phil ran it Nov 10;
  additive: new tables and functions): `shared_mountains` (id = the game's
  `mapIdOf` fingerprint, owner, creator, name, doc jsonb under 400 KB, vertical ft, allow_copy, created_at); anyone
  reads; makers delete their own; `share_mountain(pid, pdoc, pvertical, pallow)` (signed-in profile user with a
  profile name, which is stamped as `creator` even if the profile is private; at most 30 each; sharing the same id again
  only sets allow_copy; another owner's id is refused) and `set_shared_copy(pid, pallow)`. 20 checks in
  `tests/sql/shared-mountains.sql` on a throwaway Postgres 16 with Supabase stubs (profile-names checks still pass; the
  file is safe to run twice). The server doesn't check the fingerprint; the game does on reading (`mapIdOf(doc) === id`).
  Game: the editor now goes online for sign-in and profile only (`initCloud` returns after `loadProfile` when `EDITOR`;
  still `NO_SAVE`). Share button (`edShare`): the ready list must be green; guests are sent to sign in; no name → pick one
  there (`saveProfile`, `nameTaken`); then Share it (copy checkbox), or, if already shared, the link, Copy link, the copy
  toggle and Stop sharing; other shared mountains listed with Copy link and Stop sharing. Before the SQL is run it says
  "Sharing mountains isn't switched on yet" (`sharedMissing`). Links are `?mountain=<id without c:m>` (`LINK_MOUNTAIN`,
  `mountainLink`); `openSharedMountain` (after sign-in, like `?visit=`) shows name, maker, vertical, weather and ponds,
  with Play (keeps the document, boots `newMap`) and Copy to edit when allowed (a new draft "<name> copy", opens
  `?editor=1`). Fake DB: `d.shared`, `d.noShared`. Scenario 213-shared-mountains. Previews use the live database, so
  sharing from a preview only works once the SQL is run, and then writes real rows. (Claude, Nov 10)
- **Mountain browser** (Phil, Nov 10): a Custom mountains card on the title screen (`#mapsCard`, hidden unless
  `MAPS_ON`, which is `?maps=1` for now; turn it on when the editor ships) opens `openMapBrowser`: every shared
  mountain with likes, average stars (count) and resorts started on it, sorted Newest, Most liked, Top rated, Most
  played, with a name/maker search, and a Make your own button (`?editor=1`). A row opens `openSharedMountain(id, row)`
  (Back to the list), which now also has Like and 1 to 5 stars for signed-in players on others' mountains ("This is
  your mountain" on your own; guests are asked to sign in). SQL, added to `supabase/shared-mountains.sql` (LIVE,
  Nov 10): `shared_mountain_likes` and `shared_mountain_ratings` (own rows only, one each, not on your own, no
  guests, removed with the mountain), an index on `mountains ((summary ->> 'mt'))`, and
  `shared_mountain_list(psort, psearch, plimit, poffset)` (anyone; totals; rating sorted with two pretend 3-star votes;
  resorts = rows in `mountains` whose summary mt is the id, any owner; at most 60). 35 checks in
  `tests/sql/shared-mountains.sql`. Fake DB: `d.sLikes`, `d.sRatings`. Scenario 214-mountain-browser. CSS note: the
  old slider builder already uses `.mb`, so the browser's modal class is `mbrowse`. (Claude, Nov 10)
- **SQL is LIVE:** Phil ran `supabase/shared-mountains.sql` (sharing, likes, ratings, the list) on Nov 10. No written
  reviews (Phil's call).
- **Look around** (Phil, Nov 10): a shared mountain's card has Look around (`sharedLook`): it keeps the document in
  sessionStorage (`keepMapDoc(doc, true)`) and opens `?look=<id without c:m>` (`LOOK`, in `NO_SAVE`; `MOUNTAIN` is
  `mountainDef(LOOK)`). `lookStart` shows it read only like the editor (body `mapview editor look`, the badge reads
  "Shared mountain", the game menu with Back to title): its numbers (`edNumbers`), road/streams/ponds (ponds dug by
  `mountainPonds` through `applySave`), Steepness, Trees, Whole mountain, Play, Copy to edit when allowed, and Like and
  stars (`lookLoad` after sign-in, which `initCloud` now does for `LOOK` as for the editor). Back goes to the card
  (`?mountain=`) or, when it was opened from the browser, back to the list (`?maps=1&browse=1`). A `?look=` link with no
  document in the tab goes to the card instead. The card's parts are shared helpers now: `fetchShared`, `rateBox` (Like
  is `[data-like]`), `sharedPlay`, `sharedCopy`. Scenario 214 covers it. (Claude, Nov 10)
- **Weather and money** (Phil, Nov 10): the document's optional `set` {snow, wind, thaw, town 0–9, cash 0–2} (`MAP_SET_KEYS`,
  `validSet`; in `mapIdOf` only when present, so older ids are unchanged). `applyMapSet` turns it into `weather`, `draw`,
  `costs` and `cash` with the old designer's formulas (makeCustom) and `CUSTOM_CASH` (3.0M / 2.2M / 1.5M). Without it a
  mountain keeps its starting mountain's. Editor: a "Weather and money" fold (`#edSet`) with Snowfall, Wind, Thaws, Town
  sliders and the three starting-money buttons; they show the starting mountain's nearest values (`mapSetOf`) until
  one is changed (`edSetValue`), which makes them all the mountain's own; "Use X's weather and money" clears it.
  Words: `mapSetWord(s)` (no `money()` there: it isn't defined yet when a mountain is read at boot). The card and Look
  around describe them. Scenario 212 covers it. Not yet: skier mix (still the starting mountain's), base elevation,
  treeline. (Claude, Nov 10)
- **Sandbox on custom mountains** (Phil, Nov 10): a "Sandbox: unlimited money, no goals" tick box (`SANDBOX_TICK`,
  `[data-sandbox]`) sits by Play on a shared mountain's card, in Look around and in the editor; `sharedPlay(doc,
  sandbox)` and `edPlay` set `setSandboxNext`, which `newMountain` picks up after the reload, as the title's Sandbox
  does. Scenario 213 plays a shared mountain as a sandbox. (Claude, Nov 10)
- **Name first** (Phil, Nov 10): a mountain not yet named (draft flag `unnamed`, set for a fresh blank slate, every new
  one from My mountains, and Copy to edit) opens with `edAskName` (Name your mountain, Start shaping or Enter; an empty
  name isn't taken), which names and keeps the draft. Renaming at the top of the panel also clears it. Older drafts
  have no flag, so they open as before. The browser's Make your own is orange (`btn`). (Claude, Nov 10)
- **4.3 release steps** (Nov 10): `MAPS_ON = true` (the Custom mountains card on every title screen; `?maps=1` no longer
  needed). The old designer is retired for players: with `CUSTOM_OFF` (still true) the new-mountain list's custom card
  is "Make your own" (`data-slot="editor"` opens `?editor=1`, `data-slot="browse"` the browser); `openBuilder`,
  `makeCustom` and recipes stay, so recipe mountains still play (scenario 18 still builds one with `CUSTOM_OFF` off).
  CHANGES 4.3, guide section `#editor`, roadmap card `custom-mountain-fixes` Ongoing with a crossed-off line (Done only
  if Phil says). (Claude, Nov 10)
- **Looking after shared mountains** (Phil, Nov 10, before 4.3): `supabase/shared-mountains-admin.sql` (LIVE: Phil ran
  it Nov 10; after match-chat.sql): `share_mountain` replaced, same arguments and results, refusing
  names `match_clean` blocks (`name_not_allowed`; the editor says to rename and share again); `shared_mountain_reports`
  (signed-in, once each, not your own, optional reason up to 200, removed with the mountain); Phil-only
  `admin_shared_mountains()` (totals: shared, makers, this week, likes, ratings, average stars, resorts on hand-shaped
  mountains and how many built a lift, resorts on shared ones, reports; and every mountain with likes, rating,
  resorts, reports and reasons, reported first) and `admin_shared_remove(pid)`. 13 checks in
  `tests/sql/shared-mountains-admin.sql`; the 35 in shared-mountains.sql still pass after it. Game: Report on a
  mountain's card and in Look around (`rateBox`; hidden while the table is missing), "Reported. Thanks". stats.html: a
  Custom mountains tab (`loadCustom`, badge `#cBadge` = mountains reported, Remove asks once). Fake DB: `d.sReports`,
  `d.noSharedAdmin`, the word "shit" stands in for the filter. Scenarios 213 and 214 cover it. (Claude, Nov 10)
- **Plant and Clear trees** (Phil, Nov 10, before 4.3): the document's optional `forest` (a value per map square, `WN`²:
  0 natural, 1 cleared, 2 planted; run-length packed by `encodeForest`/`decodeForest`; in `mapIdOf` only when present).
  `growForest` honours `M.forest`: cleared squares grow nothing; planted ones grow a dense wood (0.95, thinning only on
  very steep ground) even above the treeline, but never on the road, streams or ponds. Editor tiles Plant trees and
  Clear trees (`edTreeBrush`, the brush size; the forest regrows a few times a second while painting), Undo covers it,
  and the ready list says "Forest painted by hand" with Reset. Note: the editor regrows trees after ponds are dug while
  a fresh load grows them first, so the editor's tree count can differ slightly from a resort's (a resort's is the same
  every load, which is what saves rely on). Scenario 212 covers it. (Claude, Nov 10)
- **Next steps, in the order agreed:** (2) a playable check before sharing (road reaches the base, flat room for a lot
  and lodge, a green way down; note `MOUNTAIN.baseH` is the lowest ground on the land, so a dug pit moves "base ground"),
  then share by link; (3) gallery, likes, per-map boards; (4) match maps from one mirrored slice. Also wanted in the
  editor: painting forest, snow/wind/town/cash settings (a `v: 2` document with
  defaults), and a way in from the title screen. Scenario 212 covers step 1. (Claude, Nov 10)

## Summer 4.0 (published Nov 10; built in hidden pieces)

Phil wants the whole summer season (design and his decisions: `SUMMER_BRAINSTORM.md`) to reach players as **one major
release, 4.0**. `main` moves too fast for a long-lived branch, so it is built in pieces that are published to `main`
but stay invisible. Keep this section current: it is the only record of what is in.

**The switch.** `SUMMER_ON` in `index.html` is true only when the link has `?summer=1`. Every summer behaviour must sit
behind it (or behind `state.sum`, which only exists with it). With the switch off the game must play exactly as before:
`202-summer-days` checks that first. Preview links for Phil need `?summer=1` on the end.

**The preview link.** `?summerDemo=1` (Phil asked for it, Nov 9) opens a starter resort on Juniper Ridge already in
summer, with a small card (`summerDemo()`, `#sumDemo`) to jump to the Saturday of any stop, set the weather and play the
day at 4×. `?summerDemo=maple`, `raven` or `twin` picks the mountain. It turns `SUMMER_ON` on and never saves
(`NO_SAVE`). Give Phil this link for every summer piece, and add buttons to the card as pieces need them.

**Rules for a hidden piece.** No `CHANGES` entry, no guide or roadmap change (players would read about something they
can't see); all of that lands with 4.0. Full GitHub run green before Publish, as for any feature. 4.0 itself: remove
the switch (or default it on), write the changelog, guide and roadmap card, re-check balance.

| Piece | What | State |
|---|---|---|
| 1 | Summer days, scenic lift rides, fall colours | On `main`, hidden (Nov 9, run 561 green). Phil confirmed the 2.5x condensed rule and the no-changelog rule (Nov 10). |
| 2 | Weddings and events: event pavilion, bookings, summer events; hotels open in summer | Built on `ccr-8e48ae82-8z11ac` (Nov 10). Not yet on `main`. |
| 3 | Zip line (the coaster was dropped, Phil, Nov 10) | Built on `ccr-8e48ae82-8z11ac` (Nov 10). Not yet on `main`. |
| 4 | Mountain biking: narrow dirt bike trails, bike carriers, trail crew | Built on `ccr-e39f50db-ipao7i` (Nov 10, on top of pieces 2 and 3; the session on `ccr-8e48ae82-8z11ac` ran out mid-piece). Not yet on `main`. |
| 5 | Balance on every mountain, a proper end-of-summer report, guide, roadmap, changelog, switch on | Not started |

**How piece 1 works** (section `SUMMER DAYS` in `index.html`):
- `enterSummer` calls `startSummer`, which makes `state.sum = { k, days, paid, billed, stats, wx, next }` and moves
  `state.day` to the first summer day (real day numbers: Jun 1 is day 182). `state.sumLen` is `'full'` (every day
  from the Friday of the first stop to the Sunday of the last, about 108 days; Phil's choice, Nov 9) or `'short'`
  (Condensed: Friday to Sunday at the six stops, 18 days). A condensed day's takings and running costs count
  `SUMMER_COND` (2.5) times (`summerStandIn`, at the end of the day), so both lengths come out about the same: in the
  starter resort a full summer open only Fri to Sun made $178k before upkeep, open every day $161k, condensed $156k,
  against a $198k bill. That is richer than the design's "about half the bill": retune at piece 5. `summerStop(day)`
  gives the part of the summer (the six stops, plus a quiet "Early fall" after Labor Day); `fallAmount()` turns the
  trees from mid-September. `summerLeft()` says whether there are days still to play; when it is false everything falls back to
  the old build-phase summer. Never in a match or while visiting.
- A summer day is `openDay` with `state.summer` still true (`summerNow()`): every guest is a sightseer (`g.sight`),
  demand comes from `summerDemand`, and the winter-only steps are skipped (passes, grooming, hotels, condos, evening
  guests, season stats, goals, records). `nextDay` and `waitDay` go to `summerNext`.
- Guests: `summerBase` sends them to a scenic lift (`canScenic`: any base chair or gondola in summer), `topLinger` gets
  them off at the top (lunch or restrooms within 8 units, or a wander: state `view`), `rideDown` puts them in the
  lift's `L.topQ` (state `topq`), and `unloadTop` seats them for the ride down. `L.topQ` is saved with a day in progress.
- Plans: a fourth plan, `summer` (added to `OPS_KINDS` only with the switch). Every plan now carries `kind`.
  `liftModeIn` defaults the summer plan to one lift (`summerMainLift`), `bldModeIn` shuts `SUMMER_SHUT` types, staff
  cost is times `SUMMER_STAFF`, and buildings shut for the summer cost no upkeep.
- Money: the old lump (`dailyOverhead() * 199 * 0.35`) is charged a share a day by `summerBill`; `newSeason` charges
  what is left. Summer totals are in `state.sum.stats`, apart from the season's.
- Looks: `TREE_U.uFall` turns about four trees in ten gold at the last stop (`fallColours()`); summer weather types are
  `sumsun`, `sumcloud`, `sumrain`.

**How piece 2 works** (section `Summer events` in `index.html`, just before the summer preview; test `203-summer-events`):
- `pavilion` building (Build › Summer, a tab only with the switch): Small "Wedding lawn" (80 guests, open), Medium "Event
  pavilion" (160, marquee roof), Large "Event hall" (300, roof). One model (`modelPavilion`) in all four themes, same
  chairs (`k.seat`), so the theme tests now count 34 variants. `WINTER_SHUT` closes it in winter plans with no upkeep.
- Bookings: `summerOffers()` each summer morning may add an offer to `state.sum.offers` (weddings Fri to Sun, retreats
  Tue to Thu in a full summer only); the Summer panel (`sevPanel`) has Accept/Decline; accepted go to `state.sum.booked`.
  Offers need a pavilion guests can reach (`pavReach`: at the base, or within 12 of the top of a scenic lift; top pays
  1.3x). Concert (needs a roofed pavilion, $25k, 1.5x sightseers, some stop on the lawn) and Fall festival (colours
  only, $15k, 1.4x) are booked for the next Saturday (`sevBook`).
- The day: `sevMorning()` books hotel rooms for the guests who stay (before `bookHotels`, which now runs in summer too:
  hotels left `SUMMER_SHUT`) and returns their arrivals; `eventGuest` marks them (`g.evt`, no ticket, catered);
  `eventGo` / `eventWalk` / `eventArrive` / `eventLeave` take them up the lift or across the base to a chair
  (`B.evUse`, `g.evSeat`, state `evt`) and home. `summerEventsEnd` pays the fee into `today.rev.events` before
  `summerStandIn` (so condensed days count it 2.5x too): less 25% without a restaurant, lodge or hotel restaurant
  within 12, less 30% more and −0.02 reputation if it went badly (rain on an open lawn, lift not running, unhappy
  guests); +0.015 if it went well. A booking on a day you stay closed is lost (−0.03, `sevMissed`).
- Winter (Phil, Nov 10): the lawn and the marquee are packed away (snowy patch, four stakes, no chairs); the hall stays up,
  empty. Free to store. `pavSeason()` rebuilds the look on `enterSummer`, `newSeason` and `applySave`; `B.packedLook`
  (not saved) says which look is showing. The placing ghost and model previews show it set up.
- Sightseers (every summer guest) are drawn without skis (`writeFig`); before, everyone in summer had skis on.
- Preview card: **Wedding offer** builds a free medium pavilion by the base if there's none and offers next Saturday.
- Balance first guess: a 120-guest wedding pays about $30k against a $230k pavilion. Retune at piece 5.

**How piece 3 works** (section `Zip line` in `index.html`, models and sim; test `204-summer-rides`):
- Phil (Nov 10): the mountain coaster is **out** (not what he pictured; something better after summer is done), and
  the zip line belongs **under Lifts**, not Build. It was built and removed on this branch; nothing of it is on `main`.
- The zip line is a chain of two towers (`CHAIN.zip`, `evalChain`, `chainTap`), picked from a card at the foot of the
  Lifts sheet (`zipCard`, reusing `transitPick` like Roads › Transit). Top tower within 12 of a base chair or
  gondola's top (`zipLiftAt`), bottom tower in a base, a 5 to 50% slope, cable clear of the ground (`rideProblems`).
  `noPad` (placing it used to level the ground to 0: chains have no pad height). $120k a tower plus $2.5k a unit of
  cable; upkeep per tower. In `WINTER_SHUT`.
- Riders: summer guests at the top beside a zip line (35%, `topLinger`) go to its door (`rideStop`, `k: 'rq'`), line
  up in `B.rq` (`rideJoin`), are launched every 0.8 min by `rideStep` and pay $35 (`today.rev.rides`, Prices › Scenic
  rides, only with the switch), hang under the cable (state `zip`, `rideMove`, `ridePos`) and land at the bottom tower
  (`rideDone`, then `summerBase`). +0.08 to summer draw.
- Preview card: **Add a zip line** builds one from beside the top of the base lift down to the base, free (`demoRides`).
- New guest fields are declared up front in `makeGuest` (the 112 speed test wants one object shape).

**How piece 4 works** (section `Bike trails` in `index.html`, after the zip line; test `205-summer-bikes`):
- A bike trail is a chain building (`CHAIN.bike`, up to 40 points, 14 units apart; `isBike`), so saving, undo, removing
  and the Summer plan's open/closed come for free. Picked under **Trails** (a button in `TRAIL_MODES`, only with the
  switch). `evalBike` checks it: start within 12 of the top of a base chair or gondola (`bikeLiftAt`), end in a base,
  on your land, no pond, road or building in the way, never climbing, not too steep. The path is smoothed through the
  points (`bikeLine`, reusing `trailSamples`) and rated by its steepest 10 units: green to 12%, blue to 25%, black to
  32%, steeper refused (`BIKE_RATE`), so a straight line down the starter lift (33%) needs switchbacks. Narrow
  (`BIKE_HW` 0.42), so it cuts few trees. $500 a point plus $150 a unit; a 140-unit trail is about $28k.
- Look: `modelBike` draws a dirt ribbon on the ground and a sign post in the rating's colour at the top; while placing,
  bad stretches show red. Winter (`bikeSeason`, from `styleSnowVisuals`): a faint pale line under the snow, still
  pickable. `WINTER_SHUT`. No rotating or moving (remove and redraw).
- Bike carriers: `L.bikes` (saved), fitted from the lift panel (`bikeCarrierSection`, $15k + $350 a chair). A gondola
  carries bikes as it is (`carriesBikes`).
- Riders: `summerDemand` adds `bikePull()` on top of the sightseers (more trails, more ratings, longer, cheaper, dry,
  smooth = more); `bikeShare` is their part, kept in `today.bikeShare`. `payTicket` makes that share riders
  (`bikeGuest`: skill 0 to 2, 3 to 7 laps wanted) and charges the bike park ticket ($55, `today.rev.bikes`, Prices ›
  Scenic rides). `summerBase` → `bikeBase` (queue for the bike lift with the shortest wait), `topLinger` → `bikeTop`
  (pick an open trail from that lift top that suits them; if every one is too hard, one nervous lap and home),
  `bstart` → state `bike` (`bikeMove`, `bikePos`). Every rider has a bike (`BIKE_FIG` in `drawPeople`, placed by `bikeAt`): under them on a trail, on the chair's carrier behind them, wheeled beside them in line and walking (none inside a gondola cabin or a building), `bikeDone`
  at the bottom (wear, laps, thoughts) and back to `summerBase`.
- Wear and the trail crew: each lap adds `BIKE_WEAR` (more on harder trails), a wet day 0.12; rough trails are slower
  and less fun. `bikeNight` (in `summerNext`) fixes 0.4 a night with the crew on. The crew is the trail's upkeep
  (`bikeCrewCost`, $6 a unit a day, summer only); turning it off (`B.crewOff`, saved with `B.wear`) costs nothing.
- Day report: `r.bikes` (laps, riders, rough, too hard, no lift with carriers) and a "Bike park tickets" line.
- Preview card: **Add a bike trail** fits carriers to the base lift and builds the gentlest winding trail it can find
  from its top to the base, free (`demoBike`).
- First-guess numbers (starter resort, a July Saturday): 120 riders, 287 laps, $6.6k in tickets beside $8.3k of scenic
  rides; the trail crew $830 a day. Retune at piece 5. Not done yet: injuries on bikes, bike rentals at the rental shop,
  a bike race event, rain closing trails.

**Side menu (Nov 10, Phil):** the Snow button turns into a **Summer** button with a sun while summer days are played
(`seasonButton`, from `styleSnowVisuals`), and back to Snow when winter starts; the More list's row too.

**Still to do before 4.0 can launch** (Claude, Nov 10; Phil to pick what's in):
1. Publish pieces 2 to 4 to `main` (still hidden), so they stop drifting from `main`.
2. Balance (piece 5) on all four mountains, small, medium and large resorts: summer is richer than the design aimed
   for; weddings, zip line and bike numbers are first guesses; summer must never beat winter.
3. A proper end-of-summer report, and decide whether summer profit counts in records and leaderboards.
4. Loose ends found in pieces 1 to 4: the welcome card still says "the snow is in" and "holiday crowds on Dec 24" when
   a game is in summer (seen in the summer preview); the Summer plan shows après, night skiing and patrol rows that do
   nothing; guests wear winter clothes; hunger notes say "skiing"; day-report tips are off in summer; condos are shut.
5. Designed but not built (in or later?): thunderstorms (lightning holds), a lookout deck, bike injuries and patrol,
   bike rentals, a bike race event, rain closing bike trails, the coaster's replacement ("something better later").
6. Check on a phone: the bike trail tapping, the summer panel and the preview card.
7. Launch itself: the switch on, a `CHANGES` entry for 4.0, the guide (summer days, events, zip line, bike park),
   the roadmap card, and the full GitHub run.

**Known gaps in piece 1, for later pieces:** condos are shut in summer; the Summer plan editor still shows
après, night skiing and patrol rows that do nothing; guests wear winter clothes; day-report tips are switched off in
summer; hunger notes still say "skiing"; no thunderstorms or lookout deck yet; summer profit is not in records or
leaderboards (decide at piece 5).

**Launch list items 2 to 4 (Claude, Nov 10, Phil asked for 1 to 4, then 5):**
- Loose ends fixed: the welcome card speaks of summer in summer; the Summer plan leaves out what's shut all summer
  (`planBlds`, a line names them; winter plans likewise leave out summer-only things) and has no patrol or après rows;
  Evenings says "back next winter"; summer guests wear T-shirts and shorts with no helmets (`SUMMER_TOPS`, riders get
  one); hunger tips and snack thoughts say nothing of skiing; the day report has summer tips (`summerAdviceFor`);
  condos stay open in summer (owners come up 0.6 as often and pay half dues, which a condensed summer scales up so
  both lengths match; nightly renters through `bookHotels`).
- End-of-summer report (`showSummerReport`, from `newSeason`, closes into winter via `rpPast`): profit, visitors,
  satisfaction, takings by kind (`summerTally` adds `st.by`, zip rides, bike laps, events to `state.sum.stats`), upkeep
  still owed, "summer, all in", days open, best day, one tip.
- Leaderboards (Phil, Nov 10: summer profits count): `recordSeason` keeps `records.winter`; `recordSummer` (from
  `newSeason`) sets Best season to that winter plus the summer all in, when the summer made money (a losing summer
  doesn't lower it: the summer bill was never in a season's profit, and skipping still pays it). Summer guests count
  toward All-time guests; Best day and Busiest day stay winter only (a condensed day counts 2.5 times). No database
  change: it rides in the summary's `bestSeasonProfit`.
- `devSimulate` no longer loops forever in a summer with the switch on.
- Balance (first pass, `tests/summer-bench.mjs [mountains] [full|short]`, a one-off like `balance-ops.mjs`: the
  game's starter resort, 6 more parking sections, a winter season, then the summer with scenic rides only and with
  everything: a pavilion taking every booking, a zip line, a bike trail; full summers open Fri to Sun and holidays).
  Changed: sightseers `SUMMER_GUESTS` 600 to 480; weddings $240 to $100 a guest, retreats $140 to $60; offers half as
  often (0.3 to 0.15); zip line 35% to 20% of guests at the top. Results (condensed; winter / scenic only / everything,
  all in): Juniper $405k / −$85k / +$114k (28%); Raven $191k / −$121k / +$39k (20%); Maple $551k / −$19k / −$71k.
  Juniper full summer: −$62k / −$22k (before the last fee bump), close to condensed. Aim: scenic only covers about half
  the bill, everything earns 15 to 25% of a winter. Open questions for playtesting: Maple stays parking-bound (6,600
  turned away with everything: bikers park all day and push sightseers out), and summer guests don't grow with resort
  size while costs do, so a big resort does better skipping summer (the 26-lift test resort isn't a fair check: it
  loses $18M in winter). The demo buttons now build on the lift the Summer plan runs (`summerMainLift`); the report
  says when the bike lift is off in the plan.

- Custom mountain creation is disabled (`CUSTOM_OFF = true`): Gentle/Easy settings could still make
  cliffs. Existing custom mountains still play.
- Twin Notch has mostly been played in automated runs; watch feedback for balance and pathing.
- `index.html` is one large file. Search by function name rather than line numbers; they move.
- The title-screen New 3D mountains button (`NEW_MTN`) switches itself off on Feb 28, 2027.
- Stray screenshots from Oct 18 are committed in the repo root (`mb-*.png`, `mbp-*.png`, `tc-*.png`) and
  are served publicly. Probably safe to delete; ask the owner first.
- Two scenarios share number 84 (`84-lunch-lots`, `84-movable-trails`). Use the next free number for new tests.
- A lit trail made longer by Edit route keeps its old `litCost`, so the extra lights are free.
- Invitations can't detect fake accounts or made-up day reports (the simulation runs in the browser).
- `node tests/building-styles.mjs` (standalone, not in the GitHub run) fails on `main` at "hotel/0: exact door calls": the modern
  hotel's door calls differ from the classic one. Older than 2.75; not looked into.
- Dev-only model previews float (`heightAt` is multiplied by `VEX` twice). Not player-facing.

## Development guidelines

**Before starting**
- Read `STYLE_GUIDE.md` for colours, fonts, interface parts, icons, 3D art, writing and behaviour rules.
  New work must match it, or update it on purpose.
- Read this file and check recent commits on `main` and open branches (`git log origin/main`,
  `git branch -r`). The other assistant may be mid-change in another conversation.
- Discuss major architecture, feature or disruptive changes with the owner first.

**Making changes**
- Work on a branch, never directly on `main`. One topic per branch.
- Match the surrounding code: short names, terse comments that explain why, no new libraries or build
  steps without the owner's say-so.
- Every release bumps the top entry of `CHANGES` in `index.html` (that is the version). Fixes use
  `small: true`. Update `guide.html` when gameplay changes.
- Once a week (and after a big feature), rewrite `WN_HIGHLIGHTS` in `index.html`: up to three things worth trying from
  the latest week, each with the releases it covers (`v`) and where to find it now, plus More this week. The
  heading's dates come from those releases; they hide by themselves two weeks later, leaving the plain history.
- Database changes are additive only (new tables, columns or functions); put the SQL in `supabase/`. If the game
  needs new SQL, install it on the live database before publishing the game.

**Testing**
- `cd tests && npm install && node run.mjs <names>` runs scenarios in headless Chromium against a fake
  Supabase (`tests/fake-supabase.js`); nothing touches the real database.
- Run only the scenarios that cover your change, plus screenshots (phone 390x844 and desktop) for anything
  visual. GitHub runs the full suite on every push that touches the game.
- Add or update a scenario in `tests/scenarios/` for new behaviour. Add `old-saves 285-old-resort-files` whenever saves or
  loading change.
- Keep slow visual captures behind `SHOTS=1` (or a separate script) so the GitHub run stays quick.
- When a test fixture fails to build (e.g. a lift site is too steep), fix the fixture with checked coordinates.
  Don't weaken assertions or change game code to suit a test.

**Releasing** (see `RELEASING.md`)
- Push the branch and show the owner. Merge to `main` only when the owner says "Publish"; that deploys to the
  live site within minutes.
- Rollback: `./tools/rollback.sh <version>` on `main`.
- After a release, watch the stats page for new errors.

### Before asking Phil to publish (checklist)
Work through this on your branch. Report each item to Phil as done, skipped (and why), or failed.
1. **Start from current `main`.** `git fetch origin main` and branch from it, or rebase onto it. Add your branch to Work in progress.
2. **Changelog.** Add a new entry at the top of `CHANGES` in `index.html`; its `v` is the new version.
   - Format: `{ v: '2.49.1', date: 'Oct 29, 2026', title: 'Short title', items: ['Plain sentence for players.', …] }`.
   - Version: minor (2.50) for a new feature, patch (2.49.1) for fixes. Add `small: true` for a fix-only release.
   - Thank players by name when a change came from their feedback ("Thanks Snowy!"), but never Phil: he's the developer. In a `kotm: true` entry, start with "King of the Mountain: " so its tab can drop the label.
   - Players see this in What's new and in the update banner. The banner reads the top entry's `v` and `title` with a
     regex, so keep that exact shape and keep `CHANGES` inside `index.html`.
3. **Guide.** If gameplay or building options change, update `guide.html` (Buildings list, Themes line, etc.).
4. **Roadmap.** Retired (Nov 29, Phil): nothing to update.
5. **Testing, by size of change** (Phil's call; say which tier you're using):
   | Change | Before Publish | Wait |
   |---|---|---|
   | Docs, wording, changelog, guide | nothing | none |
   | Quick bug fix | only the related scenarios (run locally, or by hand on GitHub with their names) | 1–3 min |
   | Feature, gameplay, saves, anything big | full suite: wait for the green tick | ~6–10 min |
   The full suite still runs on GitHub after every game change; if it later fails on a quick fix, fix it or roll back.

   **Tests run automatically on GitHub** (Actions › Tests) for every push that touches the game, in a real browser,
   as four groups side by side. A failed scenario gets one retry, so a red cross is a real failure. Before
   asking Phil to publish, check that your latest commit has a **green tick**: on GitHub, in the commit list or the
   branch page, or with `gh api repos/phildbs/mountain-mogul/commits/<sha>/check-runs`. If it's red, open the
   run's log, fix the failing scenario and push again. Don't ask Phil to publish a red branch. To run the slow
   balance check or chosen scenarios, use Actions › Tests › Run workflow (`all`, or names).
   **While GitHub tests run, tell Phil and pause. Don't poll.** He reports the result and says when to continue.
   Locally, if you can, run `cd tests && npm install && node run.mjs <names>` for the scenarios that cover the change, plus
   `old-saves 285-old-resort-files` if saves or loading are touched. Read every line for `FAIL`. A command that just ends with
   `| tail` can hide a failure.
   - For buildings and themes: `18-builder 25-eateries 26-shops 27-services 51-nearest-building 59-bulldoze 54-evenings 82-building-styles 83-themes 32-old-saves`.
   - Add or extend a scenario for anything new.
6. **Check it in a real browser (for your own verification).** Use `openGame(browser, url, { render: true, width, height })` from
   `tests/harness.mjs`. Take phone (390×844) and desktop screenshots, by day and after dark (open a day, set
   `state.time` to about 1000). Place buildings with `evalBuilding` + `commitBuilding`, so they sit on a levelled pad,
   not floating. **If you can't run Chromium, say so plainly**: Phil or Claude must check the visuals before
   publishing. A geometry check alone isn't enough.
7. **Push the branch and send Phil a preview link.** Send a short summary, the test results and a link he can play:
   `https://raw.githack.com/phildbs/mountain-mogul/<commit-sha>/index.html`. Use the full commit SHA, not the branch
   name: branch links can serve an older version for a few minutes after a push. Phil prefers a link over lots of
   screenshots. Send screenshots only when they show something specific, or when you've checked visuals yourself.
   Tell Phil, with every preview:
   - play as a guest, without signing in (signing in can redirect to mtmogul.com, and could sync his real online saves);
   - the preview keeps its own saves, separate from mtmogul.com, so his resorts won't be there;
   - feedback and crash reports sent from the preview still go to the live database.
   Then update this file: Current status and your note.
8. **Publish only when Phil says "Publish".** Fast-forward `main` (`git merge --ff-only <branch>`) and push. GitHub
   Pages deploys in a minute or two. Then move the work to Recently shipped here and clear Work in progress.
9. **After release,** check `mtmogul.com/stats.html` for new errors. If something broke, roll back with
   `./tools/rollback.sh <version>` on `main`.

### Adding buildings or themes
- **New theme models for existing types:** write model functions with a `Kit`, like the modern and Scandinavian sets.
  - Match the classic model's seats (`k.seat`, same count and order), door position (`door`) and sign (`sign`) exactly;
    guests and placement depend on them. Keep within the `BTYPES` footprint.
  - Windows use `BM.glow`. It's coloured glass by day and lit or dark at night, and it throws light on the ground, so
    put it on the outward faces of windows. See-through glass (rails, shuttle) uses `MODERN_RAIL`, not `BM.glow`.
  - Register the models in a registry (like `MODELS_MODERN`), and add or extend the theme in `THEMES`.
  - `themed()`, the menu picker, saving, blueprints and restyling then work automatically.
- **A new theme:** add `THEMES.<key> = { label, note, models }`. Keys are saved with each building (`B.style`), so
  never rename or remove a key once it has shipped.
- **A brand-new building type** is more work. It needs:
  - a `BTYPES` entry (name, where, cost, sizes, upkeep, desc), a classic model in `MODELS`, and its place in `BGROUPS`;
  - `BICON` (a 24-unit line SVG) and `BBLURB`;
  - `capOf` text, and service behaviour (what guests do there).
  Talk to Phil before adding one.
- Decorations are on the roadmap ("More decorations"). Plain decor (`plop` types like bench, tree or lamp) is the
  simplest kind of new type.

## Decisions and lessons

Lasting points from earlier notes. Add to this list rather than leaving them buried in a dated note.

- **Match saves are the next morning (Claude, Nov 5):** the server's `pagePlay` runs `nextDay()`/`waitDay()` before saving, so every `match_resorts` save has `state.day` one past the day it played, and `wx.days[0]` is the next day's weather. The live-day replay steps back with `replayRewind()` (day, weather from `lastReport.wx`, event); `plannedEnd` and `rivalEvening` use the day before too. Anything new that shows "today" from a match save must do the same. Until 3.1.3 the replay showed the next date with the day before's crowd.
- **No background play (Phil, Nov 4):** the day only advances while the tab is visible (`requestAnimationFrame`). Phil likes that: it keeps things fair. Don't add a hidden-tab runner.
- **Publishing:** never pipe `git merge --ff-only` into `tail` (or anything) in a chain: the pipe hides a refused fast-forward and the chain carries on. Nov 4, a handoff-only commit reached `main` before 3.0's code that way (another session had pushed to `main` meanwhile). Use `set -e` and fetch `main` right before merging.
- **Phil's preferences:** preview links over screenshots; pause (don't poll) while GitHub tests run; he says
  "Publish" for each release separately.
- **Splitting `index.html` into files:** proposed by ChatGPT, not started, and Phil hasn't asked for it. Claude's
  view: real cost, no player benefit. If it ever happens, first solve three blockers: the test harness reaches
  internal names through an injected `eval` in the inline script; the update banner reads `CHANGES` from
  `index.html`; and Pages caching can mix old and new files without a `?v=` on each file and a rollback that
  restores every file. Then CSS first, and reassess.
- **Operations balance (Oct 28):** gutting operations loses money and halves reputation; sensible cuts land
  within noise of running everything. Run-to-run noise is about ±$50k. Not yet checked: big resorts, several
  seasons, and assertions in a slow scenario.
- **Food prices:** a guest who refuses a price only tries that kind of food again after a price cut. At 1.6× food
  prices, food revenue falls by about half; that trade-off is intended.
- **Friday plans:** `state.ops.fridayWeekend` defaults off in old saves; `defaultPlanFor` selects the weekend operating plan for Fridays, including quiet season. Demand and ticket pricing still use the calendar. One-day overrides take priority, except event days always use weekend; open-day snapshots remain unchanged.
- **Text editors:** `renderSheet` defers updates to the same card while an editor is focused, then refreshes after blur. Preserve this protection alongside the composition and text-input hotkey guards.
- **Reputation tracking (2.64):** use `changeReputation` for future score changes; it records actual post-limit changes without altering balance. Optional saved `clock.repLog` holds up to 120 events; optional report `repDay` stores settlement start/end/causes. Overnight borrowing is logged separately. Panel history uses the existing last 14 reports; legacy scores keep their value without invented causes. In browser tests, uppercase CSS changes `innerText` labels; check source labels with `textContent` and visible numeric values separately.
- **Rescue reputation (2.63.1):** one `0.05 * missed / injured` penalty per day, using de-duplicated missed rescues; no extra glade or financial-claim loss. Before the first hut remains protected. Optional report `rescueRep` stores coverage, limit and actual before/after loss at the reputation floor; report points are 100 times the internal factor. Satisfaction remains separate. Historical reputation and old reports are not rewritten.
- **Injury claims:** come from missed help or slow pickups only, not from severity or glades on their own.
- **See-through textures (2.70.1):** the renderer has `alpha: true`, so any opaque material whose texture has alpha
  below 1 writes that alpha into the canvas, and the CSS sky gradient shows through (blue by day, grey on grey days,
  purple at dusk). That was the ski school's "funny snow": it used the trail texture `CORD`, whose edges fade out.
  Keep alpha textures on `transparent` materials only; buildings use solid textures like `SCHOOL_CORD`.
  `gl.readPixels` reads the canvas before the sky is mixed in, so check colours in a screenshot.
- **ChatGPT's environment** has no local Chromium, so it relies on the GitHub run. It once pushed a truncated
  `index.html` through its connector: after pushing, compare the GitHub file's blob SHA with your local copy.
- **Feedback investigations** may read players' public saves, but keep player details out of the repo.
- **Simulation speed (2.64.1):** the biggest cost was guests gaining properties at different times (84 object
  shapes by noon), which makes every property read slow in V8 and SpiderMonkey. `makeGuest` now declares
  late fields as `undefined` (reads the same as missing, and JSON skips it): one shape, a full busy day about
  2.4x faster with identical results. **Add any new per-guest field to that list.** Guests restored from a mid-day
  save still have mixed shapes for the rest of that day. Real public resorts reach 8,000+ guests, 26 lifts and
  110 trails; benchmark with that scale, not the small test resorts. Mid-day saves drop parked cars' road paths
  (rebuilt in `carLeave`) and round guest decimals to thousandths; a save over 1.5 MB autosaves every 45 s
  instead of 15 s. At 4x the day needs about 160 sim steps a second; once a step costs over ~6 ms, 4x and
  Skip run at the same pace, which is what a Firefox player reported.

## AI collaboration notes

### 2026-12-14 · Claude · 4.49.0 Roads that join up (branch `claude/vibrant-darwin-3z2yxy`, published Dec 14 on Phil's "publish what you did so far when green"; GitHub run green on a8cd3b7)

Phil's ask (Dec 13): many players find road placement and connections to garages and stops janky, and the result
doesn't look nice; look at players' resorts. Feedback: "please fix the road making tool" (Nov 23), "connect road to
parking lots" is one of the two most frustrating things (Dec 8), forum thread "Roads ... very finicky" (Dec 13).
**Measured** on 47 public resorts with 2+ roads (saves in the scratchpad, never the repo; probe loads each with
`applySave` and counts): 253 roads, 74 driveways, 205 lots (119 garages), 196 stations.
- 58 roads (23%) start at another's far end: players carry roads on by starting a new one there. Each joint had a
  square stub (`straight` off the joined road's normal) plus a `junctionPad`: a hook and a blunt end (Mr heck: 27).
- 59 roads (23%, in 22 resorts) end at nothing: 16 within 3 of a lot (near misses: `gateNear` took 2), most of the
  rest beside a hotel, lodge or condos (players use them as driveways to buildings). Drawn as a square stop.
- 37 of 248 lot entrances have no road at them; only 3 lots unreached (players get there in the end).
- 85 of 196 stations stand by players' roads, and `busBayGeo` returned null for those: a flat "BUS" slab.
- Not changed, worth a look: grey grading scars round garages on slopes, and sheer banks where a roadbed's grading
  stops at the property line (`gradeRoadbed` skips cells off the land; seen at Mr heck).
**Done:** `extAt(h, p)` (a roadHit at one of your roads' far end, not at a lot, not already carried on) makes the
draft `ext: R.id`; `extView(d)` turns it into a change to R with R's points then the new ones (same kind only, else a
new road) for `roadCheck` and `commitRoad`, so only the new stretch is paid; `routeDraft` keeps `ext` and leaves
along R's end (`head` wins over the off-road seeding in `routeRoad`). `contOf(R)` finds the older road R starts at
the far end of: `proadPath` carries straight on from its tangent, `buildPRoads` skips the pad. `roadEndCap` draws a
round pad (1.55 hw, kept off buildings and lots) at ends meeting nothing. `gatesByRoads(only)` adds an entrance to an
unreached lot where a road already passes within reach of a gate spot (ends at every aisle, sides at end lanes). The
draft panel warns "It stops short of X" when it ends within 6 of a lot with no door. Saves unchanged; old roads keep
their graded ground (a joint's old stub cut can show as a small bump). Scenario 299; 238 checks the pull-out.
(Claude, Dec 14)

### 2026-12-13 · Claude · 4.48.0 The forum (branch `claude/practical-mccarthy-117fpm`, published Dec 13)

Phil's ask (a forum proposal PDF, then "Yes, build it. I think only signed in players should be able to post"). A smaller first version than the PDF; deferred by agreement: camera-framed view attachments, a storage bucket, direct messages, editing posts.
- **Database** `supabase/forum.sql` (additive; run after schema, profiles, match-chat, blog, roadmap). Tables `forum_threads` (cat general/ideas/tips/bugs, title 3–80, body ≤2,000, optional public resort, status exploring/planned/released + note, pinned, locked, hidden, votes, replies, last_at, `idea` = old roadmap key), `forum_replies` (≤1,000), `forum_votes` (one per player per thread, guests too, never your own), `forum_reports` (kind thread/reply/blog, once, never your own; guests too). Everyone reads what's up; writes only through `forum_post` / `forum_reply` (named, signed-in players, chat bans, `match_clean`, one thread a minute and 6 a day, a reply every 20 s and 40 a day; Phil exempt and marked Developer), `forum_vote`, `forum_delete` (own, or any for Phil), `forum_mod(pid, jsonb)` and `admin_forum_reports()` / `admin_forum_keep()` (Phil only, `forum_boss()` = his email, not anonymous). Seeds 22 open roadmap ideas as Phil's feature requests, dated from their votes, with their up votes copied (not his own). Statuses are my guess from CHANGES: Released = more-mountains, more-events, more-lift-types, roads-and-bridges, groomer-garages, quick-snowmaking; Planned = summer, second base, pumphouses, themes, decorations; the rest Exploring. Phil changes any from the thread.
- **Checks** `tests/sql/forum.sql`: 52, on a throwaway Postgres 16 with Supabase stubs, after Phil's account and some roadmap votes are inserted; forum.sql runs twice cleanly.
- **Game** (`openForum`, `forumLoad`, `forumOpen`, `forumRender`…, near the community window): one window, full screen on phones. Category chips (All, Dev blog, four categories; Phil also gets Reports), Latest/Top (Feature requests open on Top), 20 per page with Show more. The Dev blog's posts come from blog.html (`forumBlog`, DOMParser) and are mixed into All/Latest by date; their replies are `blog_comments` (`blog_comment`, `blog_delete`), reports kind `blog`. Threads link one of your public resorts (`CLOUD.own`); Visit passes `forum` to `visitResort` (and through `reloadInto` for another mountain), the visit's button reads Back to the forum, and `returnHome` reopens the thread (after a reload, `mm.forumBack` → `LINK_THREAD`). `?thread=<id>` or `?thread=blog-<post>` opens a thread. The Dev blog card is now the Forum card (`#blogCard`, still `href=blog.html`), menu `#mBlog` "Forum and dev blog"; `checkBlog` also peeks the newest thread id (`FPEEK`, `mm.forumSeen`) for the New tag.
- **Tests**: scenario 297 (feed and paging with blog posts mixed in, votes and reports as a guest, the blog in the forum, posting with a resort, slow down, bug → Feedback, link, visit and back, after-reload back, Phil's status/pin/lock and the reports queue, locked thread, phone, before forum.sql). 229 updated for the menu name. Fake: forum tables and functions, `order`/`range` recorded.
- **Live database**: `supabase/forum.sql` applied Dec 13 as migration `forum` (before publishing, so the preview works; the published game never reads these tables). 22 ideas seeded; votes match the roadmap's up votes minus Phil's own (Freeride bowl 67, Summer 60, More mountains 54). Watch for: spam or rude posts getting past `match_clean`, and whether players use Report.
- **The Dev blog moved in** (Phil, Dec 13: "Is it possible to move the dev blog into the forum along with the replies and emoji likes as if they were on the forum all along."). forum.sql's second version (same file; catches up a database that ran the first): category `blog` (only Phil starts threads there, `forum_post`; body ≤8,000 for him, 2,000 for players), `forum_threads.post` (the old blog.html id, for old links), `forum_replies.from_blog`, `forum_reactions` (heart/thumbs/party/laugh/wow/ski, own rows, guests too, blog threads only) and `forum_reaction_counts(pids)`. Its last block copies blog.html's two posts word for word (paragraphs as blank lines, "Phil" at the end; the December post's "player’s guide" link is plain words now), dated at noon on their day or a minute before their first comment or reaction if earlier, then copies `blog_comments` → replies (same writer, name, Developer mark, time, hidden kept hidden) and `blog_reactions` → `forum_reactions`, skipping any already copied. `blog_comments` / `blog_reactions` / `blog.sql` stay as they were, no longer written. SQL checks: 66, also run over the first version.
  Game: Dev blog is a normal FCATS entry (list ordered by `created_at`, no votes, emoji row `FEMOJI` / `forumReacts` / `forumReact`), `?thread=blog-<post>` finds the thread by `post`, `?forum=<cat>` opens a category (`LINK_FORUM`), web addresses in posts become links (`fLinks`). `checkBlog` reads the newest blog thread (`mm.blogSeen` holds its `post`, or its id for new posts, so an old seen value still counts). `blog.html` is now a redirect (`#post` → that thread, else the Dev blog); the card and guide footer link `./?forum=blog`; sitemap drops it. Scenario 229 rewritten (badge, emoji as a guest, link, Phil-only posts, 8,000, the redirect on a phone); 297 seeds the blog as threads.
- **Feature requests start empty** (Phil, Dec 13: "Yes clear all"). The 22 seeded roadmap ideas are hidden on live (`hidden = true`, `idea` kept, votes still in `forum_votes`: `forum_mod(id, '{"hidden": false}')` brings one back). The seed block is gone from forum.sql, so re-running it doesn't bring them back.
- **Feedback → forum** (Phil's idea, same day): the Feedback box has an unticked "Also post it in the forum" box for signed-in players with a name (`fbPubSync`, `FB_CAT`): ideas → Feature requests, problems → Bug reports, with a title from the first sentence they can change. Only title and words go public; the private feedback row gets `context.forum` = the thread id (or `'failed'`, when the forum refused, e.g. one thread a minute: the note is still sent and the player told why). Scenario 298.

### 2026-12-13 · Claude · Bigger maps: what they cost (measurements only, nothing changed in the game)

Phil, Dec 13, after the feedback review (more land is the top request, ~19 players; 106 standard-mountain resorts hold 20+ of
the 24 parcels): "I would prefer new mountain sizes rather than existing." So: bigger maps for new mountains only.
Measured with a scratch build where `WN` came from `?wn=` (`PLAY1 = WN - 32`, the two `U = 160` generators → `PN`), Juniper,
the 26-lift `bigBuild` resort. It ran at every size with no page errors.

| Map (`WN`) | 224 (today) | 288 | 352 |
|---|---|---|---|
| Trees | 22,646 | 46,172 | 75,681 |
| Frame, software drawing | 377 ms | 554 ms | 758 ms |
| Trees' share of the frame | 146 ms | | 426 ms |
| Ground's share of the frame | 223 ms | | 340 ms |
| Memory with the resort | 90 MB | 128 MB | 188 MB |
| Save with the resort | 181 KB | 225 KB | 284 KB |
| Busy day, 3,740 guests | 20.8 s | | 18.1 s (noise) |
| Slowest sim step | 42 ms | | 48 ms |

The sim doesn't care about map size (walking grids only keep walkable squares; guests stay capped at 6,500). Drawing and
memory do, and trees are most of it. The bench resort's own lot turned 5,768 cars away; copying `stalls` 15 times gave a
busy day. A real version needs: the size read before `WN` (from the boot mountain), a size digit on the custom recipe
(11 digits today, so old codes stay standard), parcel rings scaled to `PN` (`buildParcels` assumes 5 a side), terrain spread
over the buyable land, and cheaper distant trees before the biggest size. Hand-made maps (`MOUNTAIN.doc`) stay standard at first.

### 2026-12-13 · Claude · 4.47.2 Fixes from an outside audit (GPT Astra's PDF, on 4.47.0)

Checked every concrete claim against the code; the confirmed ones are fixed, scenario 296 covers them.
- `saveNow`: an exception building the save (`saveData`, `JSON.stringify`) used to be swallowed and then reported as
  "storage is full". Now `noteError('A save couldn’t be made: …')`, one honest toast (`saveBrokeWarned`), and the slot
  keeps its last save. The 4.46 groomer crash went through exactly this path unreported. (Real "didn’t fit" errors: 0 in 30 days.)
- B (Bulldoze) goes through `leaveDraft` like 1 to 6. `toast` cancels the last message's fade timer (`toastFade`).
- Going public or private: `cloudVisibility()` updates only `mountains.public` straight away (the full save still waits
  for the day's end); the toast says "now private" only once it went, else that it goes when the server is reachable.
  (Updating `public` alone fires no save triggers. The fake now has `update`.)
- Share as a guest no longer says guest resorts stay private (they're public by default, on the boards as Guest).
- The welcome is marked seen when it shows, not before its 1.7 s wait. Boot recovery links the guide.
- Guide: editor in the contents, first-day steps before units and files, "all four themes". README: the database is
  more than one file. Privacy: King of the Mountain's "who can play" in the past tense.
- Not taken: the orange contrast (3.81 vs 4.5: Phil's call on the look), keyboard-only placement, splitting the file,
  bundle work, a guest-story first day (worth testing with data first), like-reward rebalance (measure first).

### 2026-12-13 · Claude · 4.47.0 Large maps (published Dec 13)

Phil agreed: Large first (Huge waits for cheaper distant trees), the same starting square and money with more land round
it, Large allowed on phones. **The size went into the editor, not the recipe builder:** recipe mountains are off for
players since 4.3 (`CUSTOM_OFF`); 2 resorts on them in the last 14 days against 562 on editor maps and 1,716 built-in.
- `MAP_SIZES` (Standard `wn` 224, Large 288). `MAP_SIZE` is read before the grid (`bootMapSize`): the map document in
  local or session storage or in the slot's save (`mm.map.*`, `.map`), or in the editor the open draft (`mm.mapdraft`).
  Everything else is Standard, so built-in mountains, recipes and older maps are exactly as before.
- The document's `size` (only when Large) is in `mapIdOf`, so older maps keep their ids. `validMapDoc` checks a document's
  forest and land at its own size, so the draft list and shared cards read Large documents on a Standard page.
- Frame vs square: the start square stays 160 (`PLAY0..PLAY1`, 64..224 on Large). The mountain's u,v frame is `FU0`, `FV0`,
  `FN` (208 on Large: 1.3 times bigger, foot on the square's south edge, summit on land to buy). Every u,v↔grid conversion
  uses the frame. Shapes from the game's mountains grow 1.3 in height too (`gridOf`), so slopes keep their steepness;
  treeline scales with them.
- Land: a Large map without painted land gets `sizedLand()` (the 16-wide edge never for sale, the start square, 156
  squares for sale, up to 1,619 acres). The usual squares price rule applies (+7.5% of base a square, linear): the last
  square costs about 12.7 times the first.
- Camera: `VIEW_K = WN/224` scales the default zoom and the furthest out; `VIEW_Z` aims at the frame's middle (-6 on Standard).
- Tag (Phil, Dec 13: "give larger custom mountains a special tag"): `sizeTag(z)`, a blue `.newtag.large`, on the title and
  slot cards, the editor's list, a shared mountain's page, and the shared lists (`tagSizes` asks `shared_mountains` for
  `size:doc->size` once per mountain; no database change). `frameOf(z)` gives any size's grid and frame, so `mapDef` reads a
  map of another size for its card (`decodeHeights(h, nv)`, `sampleGridOf`) instead of falling back to Juniper.
- 4.47.1 (Phil, Dec 13: the editor "doesn't ask me whether I want standard or large map… it just restarts the same mountain
  size"): the game's links open `?editor=1&start=1`, which shows `edMaps(true)` first (Welcome back / Make a mountain: keep
  shaping, or size then start), then drops `start` with `replaceState` so a reload doesn't ask again. Size is two buttons
  (`[data-mapsize]`, `edNewSize`); Start over is now "Start this one over" (it always kept the size).
- New drafts store `h: ''` and `fresh: true`; the ground is made when the draft opens on a page of its size.
- Scenario 295 covers: editor → Large draft, document and id, play, 156 squares, buying one and a lift on it, reload from the
  save alone, and opening a Large map from a Standard page. Related scenarios (editor, maps, sharing, visits, land, old
  saves) all passed.

### 2026-12-13 · Claude · 4.46.0 Day saves with groomers out, and removing points (branch `claude/practical-mccarthy-117fpm`, published Dec 13 on Phil's "Publish when the tests return green"; GitHub run green on 9bcc701)

Phil asked for a check of the feedback from the past few days, then: "fix the save crash. And work on the worth fixing for this release".
- **Evening saves crashed on load** (errors table: `today.gplan.done.has is not a function`, 7 players since 4.37.2 on Dec 4, 3 on 4.45.2; one
  sent it 9 times in 10 minutes). `serializeSim` saved `today` whole, so tonight's grooming plan (`today.gplan`, made after `DAY_CLOSE` while
  still open) went into the save; its Sets (`done`, each cat's `reach`) came back as `{}`. Now `packToday` leaves `gplan` out and
  `unpackToday` deletes it from older saves; `drawGroomers` makes it again and refills `done` from the clock.
- **Day grooming broke saves** (found while testing): `today.dayGroom.jobs` held the trail and garage objects, and a trail links back to
  itself (`from.obj.feeders`), so `JSON.stringify` threw. `saveNow` swallows the error, so from a day's first daytime grooming job on,
  nothing was saved locally that day, and Save to file threw ("Converting circular structure", 2 players on 4.45.2). Jobs are now saved
  with ids (`objId`) and linked again on load; `to` goes back to the trail's end sample (`catAt` checks it by identity).
- **Wind and the village gondola** (Adum888, Granite Ridge): `villageLinks` skips lifts on wind hold, so between days the advice said
  "Guests can't get between your two bases… build a village gondola". The advice now uses `crossBuilt` (the links as built, via the
  `xBuilt` flag). `stranded()` counts guests stranded while a village gondola was on wind hold (`today.crossWind` → `r.bases.wind`); when
  that's at least half of them, the tip and note name the wind and suggest shuttle stations.
- **Removing points** (a player asked Dec 11): double-click or double-tap a middle trail point (drawing or Edit route) or road point
  (`pointTapped`, `removeTrailPoint`, `removeRoadPoint`). Ends stay; a drag between clicks doesn't count.
- **Not changed: Normal difficulty.** A guest at Fox Lake said Normal is too hard. Of 543 first-season games past day 15 (started at least 4
  days ago, last 3 weeks), 107 (20%) were broke and in debt at their last save (2.2 lifts on average, day 56), but they stopped playing
  at the same rate as the rest (85% vs 87–88%). Sandbox already exists (title and mountain cards); the same player asked for it as an idea.
- Tests: new 293-groom-save-reload, 294-remove-points; 79-two-bases checks the wind advice. The first push (1e54dfe) didn't load:
  `lastTap` was already declared at the top level (touch gestures). Renamed `ptTap`. Lesson: run `node --check` on the main script after
  adding a top-level name.

### 2026-12-10 · Claude · 4.45.1 Faster big resorts (branch `claude/loving-edison-bnsd1f`, published Dec 10 on Phil's "Publish."; GitHub run green on 26c9dfc)

Phil: "speed up the largest resorts even more. Really optimize performance." Rule kept throughout: guests make the same
choices. Seeded full-day runs (scratch bench, `Math.random` seeded, fingerprint of every guest each hour) match the old
build exactly on Granite Ridge (34,610 guests), a 1,041-building resort and a 109-trail resort: fingerprints, cash and every
building's takings. A debug check (`window.__walkCheck`) confirmed the walker list never misses a walker.
- **Drawing.** Granite Ridge 2,318 → 582 draw calls. `batchTick(bt, roots)` merges lift parts (`LIFT_BATCH`) and park
  features (`PARK_BATCH`) by material, like `bldBatchTick`; building windows share `GLOW_BATCH` (vertex colours set by
  `glowBatchColors`, called after the glow recolour in `updateEveningGlow`). Lift materials are shared (`LIFT_MATS`,
  never disposed). `buildFeats` merges each trail's park (`mergeStatic`), so `t.fxGroup` holds one mesh per material.
- **Hitches.** At 9 PM (lifts close) 0.74 s → 0.24 s: `maskFlood` now only starts a search and `floodTo` carries it on
  as far as the walk asked for (same heap order, so the same ways), and après odds/venues are worked out once a step
  (`apresStepCache`). At 10 PM (last call) 0.82 → 0.16 s: `bestVisit` reads each door's guest area and base from a
  per-step cache (`doorHub`, `doorBase`).
- **Steady time.** Evening about 5–10% quicker (walker list for `hubComing`/`headedTo`, empty building lines skipped,
  `bldById` index), mornings about 6% (`canLoad`/`lessonsOnly` kept on the lift for a step: `okT/okL/osT/osV` in
  `LiftShape`; `okEpoch` moves on each step and in `setWindHolds`). What's left in the morning is guests weighing routes
  (55%), which depends on each guest's own history: sharing it would change choices.
- Pitfall found: skipping `poolSlots` for an empty lesson line changed when `nightClearout`'s per-step memo was first
  filled and moved cash by $13. Per-step memos keyed on first use make "skip the call" changes unsafe; check the trace.
- Tests: 126 (park model is merged now) and 277 (searches stop early; new checks that a short walk searches only nearby
  squares and a longer one carries on to the same way) updated. (Claude, Dec 10)

### 2026-12-10 · Claude · 4.45.0 Aerial trams (branch `claude/loving-edison-bnsd1f`, published Dec 10 on Phil's "Publish when green"; GitHub run green on 5a9dc19)
- **Asked for** by about five players since Nov 4. Phil's picks: both a fast summit ride and a landmark, a line that crosses anything, one 100-person cabin, no limit per resort; later "lights on inside at dusk".
- **Lift type `tram`** (`LIFT_TYPES.tram`, `tram: true`, `cabin: true`): $6.5M + $20k a unit (about $9M base to summit), speed 10, `LIFT_OP_HOUR` 1,400, minVert 40 m, maxLen 400. Not on the upgrade ladder and no mid-stations (`canMid`).
- **Two cabins** (`chairCount` 2) half a loop apart; each keeps to its own ropes (`tramPoint`, `carrierPoint`), so the way down is the way up mirrored. `tramMove` (in `stepLift`) stops both at phase 0 / `upLen` for `TRAM_DWELL` (75 s real, ×PACE on the clock): riders get off on arrival (`unloadTop`/`loadBottom`), and `boardBottom`/`boardTop` (split out of `loadBottom`/`unloadTop`, same order for chairs) fill the waiting cabin every step. `L.dwell` is saved mid-day.
- **Capacity** comes from the trip (`tramTrip`, `liftCapacity(t, slopeM)`): about 1,600–1,850/hr. `lineAhead` for a tram = time to the next departure (`tramNext`) + full cabins ahead × trip. The lift card shows cabins and the timetable (`tramNote`).
- **Layout** `tramSupports`: high straight ropes with 3% sag (rope points flagged `rope`/`belt`, not towers), level for `TRAM_BAY` into each station, towers only where ground or a crossed lift comes within `TRAM_CLEAR` (usually 0–2). `liftRank` 4: a tram goes over everything (+1.6 + 0.9 over the other cable). `liftTreeSet(a, b, type, lay)` clears only stations and towers; `evalLift` skips the line-near-building check for trams (towers and stations still checked).
- **Models**: `tramCabinGeo(color)` (colours baked, its own geometry per tram; `setLiftColor` rebuilds it), `tramTower` (A-frame lattice), `tramStation` (hall with glass waiting room, bays that hold the whole cabin, deck on the top station). Cabins always drawn, at any zoom.
- **Lights**: `tramLights` shows `L.cabinGlow` (unlit window mesh under the frames) while the tram runs from dusk (same curve as building windows), and lights `L.stationGlass` while the resort is open after dark.
- **Draw**: `cabinLift(L)` (gondola or tram) for cold-day appeal, warm-ride mood, scenic rides, bikes; sightseer chance 0.09 with a tram (0.06 gondola); `amen` +0.05 with a reachable tram; first ride of the day +3 satisfaction (`g.trammed`). Wind: holds over 70 (60 exposed).
- **Preview** `?tramDemo=1`: starter resort with a tram base to summit at 9:30, $30M, buttons to ride, jump to stations or the whole line, and Dusk (lifts stay open to 5 pm in the preview, pauses on a lit cabin). It clears the title screen's `lookNow` (the school demo still has that quirk: its light stays on "day").
- **Tests**: 292-aerial-tram (layout, crossing, trees, capacity, stops only at stations, wait while loading, card, wind, mid-day reload, dusk lights). `express-routing.mjs` sandbox gained `cabinLift`/`isTram`. Related scenarios, old saves and 285 pass locally.
- **Watch for**: trams on very long or very steep lines (towers up to whatever height the ridge needs), crowds at a tram line clearing in batches, and frame time with many trams (each is two instanced cabins plus windows).

### 2026-12-10 · Claude · 4.44.0 Ski schools find more runs, and event fixes (branch `claude/loving-edison-bnsd1f`, published Dec 10 on Phil's "Publish"; GitHub run green on d05ecfb)

Feedback Dec 10: 8 notes from Adum888 (Granite Ridge, Ridgeback, 90 lifts) and pleh (Granite Heights, Juniper). Phil: do
all six in one release. Both saves are public; pulled with `execute_sql` (output lands in tool-results) and replayed
headless (visiting, never saved).
- **Ski schools (pleh).** `findRoute` skipped T-bars, top links (`T.link`: a lift top beside a trail) and runs ending in
  the base more than 15 from the lift. Granite Heights: 0 of 3 schools had Level 2 or 3. Now `classRuns(L)` (shared by
  `findRoute`; tours in `tourEdges` too) takes links, T-bars (not carpets) and runs that end `to.kind === 'base'` within
  `CLASS_BASE_WALK` (40) of the bottom, adding the walk (`back`) to the lap time (`lapMinutes`); the cap went 60 → 75
  (`CLASS_LAP_MAX`: one lap plus the walk both ways fits the 80 minutes after warm-up). Granite Heights now: Level 3 at all
  three, Level 2 at one. `classWhy` explains a missing level (nearest lift's lap too long, a harder run on the way down,
  nothing in reach). Classes walk back with `walkLeg` (baseWay), unchanged.
- **Easy Street loop (Adum888).** A 12-unit trail from one lift top that ends at Plaza Gondola's top; `linkWants` added a
  top link from that same top onto its own sample 20 of 26, so guests skied the last stretch forever (about 40 on it by
  3 pm in a replay). Top links now skip a trail whose end is within `STATION_R` of the top.
- **After midnight (Adum888).** `nightClearout()` scanned every guest per call (with `isBase`) once night skiing ended;
  while a night skier is still out `some()` stops early, but once the last is down each call ran to the end. Every lift's
  `liftLightOn` asks it, and `updateEveningGlow` builds a signature from all lifts each frame: with 90 lifts and ~14,000
  guests (most waiting in cars for carmates at the bars until 1 am last call) old code took 51 ms for the lift lights and
  49 ms for the glow update a frame. Now worked out once a sim step (`clearoutAt`, `clearoutDay`). Now 0.6 and 1.2 ms.
- **Events.** `evMarkTypes` rings every upcoming event's spot while Events is open (one ring for a shared spot, both
  names); `evalEvItem` overlap only counts setups for events sharing a day. Event food check and the report's cut-back
  note count `complaints.fline` (food lines given up), not `complaints.lines` (every building: school, rental, restroom).
- **Rotation.** The slider and degree box count clockwise (`cwDegrees`, `fromCw`); stored `B.rot` unchanged.
- Not done: Firefox (no Firefox here); the evening on Granite Ridge is the heavy part of its day (28,000–30,000 guests in
  the sim from 5 to 9 pm, about 32–37 ms a step vs 11 at noon). Ideas noted: classes off at a mid-station, buying back
  condos, aerial trams, smoother leveling (C's Peak's third note, Aspen Crest too).
Scenarios 290 (school runs, T-bar lap, Easy Street link), 291 (two events, food lines); 102 updated for clockwise degrees.

### 2026-12-10 · Claude · Roadmap out of the sitemap (branch `ccr-3f7fcc2a-t21xfa`, published Dec 10 on Phil's "Publish")
Google Search Console emailed Phil "Excluded by 'noindex' tag". The cause: `roadmap.html` (retired Nov 29, a redirect with `noindex`) was still listed in `sitemap.xml`, so the sitemap asked Google to index a page that says not to. Removed that line; the noindex on roadmap, `stats.html` and `building-preview.html` is on purpose. Docs-tier change, no tests. Keep retired or noindex pages out of the sitemap.

### 2026-12-10 · Claude · 4.43.6 Lifts side by side up the mountain (branch `ccr-7e5b052a-sbf8wu`, published Dec 10 on Phil's "Publish"; GitHub run green on 6731731)

Feedback Dec 10 from Jump Mountain (custom mountain, 16 lifts): new Pinnacle Express built beside Hidden Valley Express
(bottoms 5 apart, up the mountain); its card said no trail reached the bottom station. `connAt` gave a trail end the first lift
in `world.lifts` within `STATION_R` (6), so Bunny Hop, ending 0.2 from Pinnacle's bottom, belonged to Hidden Valley (older).
Now trail ends take the nearest bottom (starts keep the first: tops share trails via `liftTrailMode`; sorting starts broke
express-routing's uphill check). `L.beside` (computeNetwork: non-base lifts whose bottoms are a glide/walk apart, as
`liftsBeside`) makes them reachable from each other in `flowSets`, and the lift card lists them. Tried a skier choice between
side-by-side lifts at a trail's end (`pickBeside`); dropped: it broke 120's "a short line keeps its skier", and wasn't needed.
Their save (Pinnacle open, which the player had switched off): main → Pinnacle 21 rides (line hops), Hidden Valley 6,222;
branch → 2,536 and 2,262, waits 0.3 min each. Other resorts: any trail ending within 6 of two lift bottoms may now feed the
other one. Network test (express-routing.mjs, via 107) checks both. (Claude, Dec 10)

### 2026-12-10 · Claude · 4.43.5 Glades through planted trees (branch `ccr-7e5b052a-sbf8wu`, published Dec 10 on Phil's "Publish."; GitHub run green on 85eb678)

Feedback Dec 9 from pleh (Granite Heights, Juniper): planted trees, then a glade over them said buildings were in the way.
Trees planted on open ground are `type: 'tree'` buildings (`clearable`); `areaBlocks` blocked every building for a glade, so
no cell could be painted (the 4.22.1 note already listed glades as still blocking). Now `areaBlocks` treats planted trees
alike for learning areas (cleared) and glades (taken in); `plantedIn`/`plantedTrees` add them as `-id` to
`gladeTreeCount` (forest check, `trees0`, `gladeLevel`), `gladeThinSet` (same `thinPick`) and `gladeCorridor` (0.75 of a
line, cleared). Guest areas still block them. New scenario 289 (528 planted → 389 in a classic glade, none on its lines).
(Claude, Dec 10)

### 2026-12-09 · Claude · 4.43.4 No all-day waits for the base shuttle (branch `ccr-7e5b052a-sbf8wu`, published Dec 9 on Phil's "Publish"; GitHub run green on 7e16b41)

Feedback Dec 9 from MAXMOGS (Timber Valley, Ridgeback, 3 bases, 27 lifts, phone): "40 restaurants and people don't eat;
1-minute lift lines and people still get refunded". Replayed the save: the bases are linked only by base shuttles (6 stops),
3,003 of 3,093 cars park at the main base, ~4,000 crossings a day; up to 966 waiting at once, median wait 32 min, p90 5.5 h,
max 11.5 h. Guests in `xbq` never gave up: whole days in line, then refunds (all 257 refunds were `walk` after leaving), and
509 of 755 hungry guests got hungry in that line. Now `loopStep` calls `quitShuttle(g)` past `XBQ_QUIT` (30) + `g.pat`:
not heading home, they leave the line, `noCross` for `XBQ_AGAIN` (120) (baseDecision skips other-base lifts unless
walkable) and `baseDecision`; heading home, a 15-minute ride to the car (`xride`, like `stranded`). Counted once a guest in
`today.xQuit`/`xQuitWait` → `r.bases.xQuit`, with a tip and a note (`SHUTTLE_TIP`: village gondola; parking, lifts, food at
each base). Same day at Timber Valley, main → branch: missed lunch 536 → 14, refunds 233 → 94 (the rest: town-bus guests
arriving 40 min before closing), max shuttle wait 759 → 44 min, sat 92 → 96, profit $264k → $288k; 2,761 guests gave up
once. Not done: `linkCost` still lets crowds pick the shuttle (1.6 × (1 + waiting/240)); a steeper cost would mean fewer
queue first, but needs tuning on other multi-base resorts. Scenario 275 checks both kinds of giving up. (Claude, Dec 9)

### 2026-12-09 · Claude · 4.43.3 Lots with no road in (branch `ccr-7e5b052a-sbf8wu`, published Dec 9 on Phil's "Publish"; GitHub run green on 4a5380b)

Feedback Dec 9 from Aspen Crest (guest, custom mountain, season 3, 8,880 spaces in 4 lots): a glow event turned 6,456 away
while other lots looked empty. Replayed the save: their 5-level "Main lot" (5,840 spaces, built by them) has one entrance on its
east end, 6.9 units from the access road (a gate needs 1.2), so `parkReached(0)` is false and it took no car in all 14 days
of history; the road runs along its back, so it looks connected. Its running cost was still charged (about two-thirds of their
parking bill). The report said the lot filled and suggested more off-site parking. Now: `openRun` skips lots no road reaches;
the report keeps `noRoad` ([name, spaces]) and `noRoadNote(r, plain, short)` names them in the tip, advice (button opens
Roads › Parking), Why today and notes when guests were turned away. Their back edge has gate spots 1.15 from the road, so
tapping it fixes their resort. Scenario 193 checks the cost and the wording. (Claude, Dec 9)

### 2026-12-08 · Claude · 4.43.2 Ski school routes overnight (branch `ccr-7e5b052a-sbf8wu`, published Dec 8 on Phil's "Publish."; GitHub run green on f9acdf9)

Feedback Dec 8 from Grand Hare (custom mountain, season 2, 2 schools, 9 lifts): couldn't get a green trail to "connect" to the school.
Replayed their save: in the day both schools did send Level 2 (Gateway Express, 2 greens), Level 3 and private lessons out, but
overnight the card said "none yet" for every level, because `findRoute`/`tourEdges` used `canLoad` (false whenever the resort is
shut). Level 1 really stayed in the yard: Cub Conveyor and Meadow T-bar/Little Lift stand 40–60 m from the schools on ordinary
green trails, with no learning area. Now `classLift(L)` is `canLoad` while open and `L.open` otherwise; `classRoute` re-checks its
signature on every call while shut (the clock stands still overnight) and keys on `netGen` and the phase. `yardWhy(B)` names a
carpet or T-bar within Level 1 reach that serves no learning area. During the day nothing changes (netGen didn't move in a full
day at Grand Hare). Scenario 276 checks the overnight card and the named carpet. (Claude, Dec 8)

### 2026-12-08 · Claude · 4.43.1 Fewer false "hasn't saved online" warnings (branch `ccr-35438940-mjunqs`, published Dec 8 on Phil's "Publish when green"; GitHub run green on a6df909)
- Phil asked about the 'A resort hasn’t saved online for over an hour' reports (116 from 56 players in 8 days). Most of them, 251 of 292 in 14 days, came from pages older than 4.30.1 (still open in a tab); since 4.30.1 there have been 41 reports from 29 players, about 5 a day.
- Each of those 29 players' mountains saved online again later (`mountains.updated_at` after the report), most within a day. One Android player's mountain saved 5 seconds after the report.
- Cause: the hour counts from `pendSince`, which runs on while the game is closed. 16 of the 41 reports had no reason (`why` empty). `setupProblem` never returns empty, so those fired from `saveNow` after a reload, from an upload that failed in an earlier visit, before this page had tried one. The others with a reason were mostly 'Can’t reach the server' on the first upload after coming back (Chromebooks, laptops waking up).
- Fix: `upStreak` `{ id, at, n }` counts uploads of one mountain that have failed in a row on this page, and an upload that goes up clears it. `warnBehind` also needs `n >= 2`, which means the retry 5 minutes later failed too. The mountain card's badge (`pendingFor`) is unchanged. The report now adds `fails` and `failMins`.
- Tests: 261 adds 'one failed upload on return, then saved: no warning'. The warning now needs a second failure. 239 fails the too-big upload twice. `01-saves 239 261` pass.
- Watch for: the reports should drop to a few a week, and those left should show `fails` ≥ 2. Real failures on old pages keep reporting until those tabs reload.

### 2026-12-07 · Claude · 4.43.0 A split trail stays one trail (branch `ccr-35438940-mjunqs`, published Dec 7 on Phil's "Publish."; GitHub run green on 7942d1c)
- **Why:** James tried 4.42 (no Upper/Lower trails in his 17:38 save) and asked to keep it "under one trail" with top/bottom/both for opening and snowmaking. The sim already handled that; only the presentation was two trails.
- **Link:** `t.mate` (the other part's id) and `t.part` ('up'/'lo'), in `TRAIL_FIELDS` and saved; `fixMates()` after loading drops a link whose other half is missing or doesn't point back. Helpers: `mateOf`, `partsOf` ([up, lo]), `headOf`, `isLower`, `partName` ("X (top)"), `trailSel`. Splits from 4.42 (named Upper/Lower, no link) stay two plain trails.
- **Shown as one:** the parts share the name (rename and dice set both); `pairSheet` (Both/Top/Bottom/Closed via `setPairOpen`, combined length/vertical, one sign for both, a Top/Bottom tab `pairTab` whose snow, night and park sections act on that part: `forPart` adds `data-part`, and `sheetAct` swaps `obj` for that part); one label on the top part (`pairLabel`; the lower part's label is never placed); one Trails list row (`runItems` skips lower parts, `lines` = both; `itemStatus`, `badSnow`/`partBad`, `setItemsOpen` and `toReopen` work per part; chips act on both); selecting either part highlights both. Remove takes both.
- **Join back:** `joinTrail` (overnight; `pairJoin`): points `up.pts + lo.pts.slice(1)`, widths and park features rescaled, open if either was, snowmaking/lights if either had them; `joinCost` charges the other part's guns or lights when only one had them. Route and width edits need the trail joined first (not offered on a split trail). A split trail can't be split again.
- Scenario 288 rewritten for this (open parts, per-part snow guns, close-icy on one part, a day with the bottom closed, reload, join back, lift cut, undo, phone width).
### 2026-12-07 · Claude · 4.42.0 Split a trail in two (branch `ccr-35438940-mjunqs`, published Dec 7 on Phil's "Publish"; GitHub run green on ceb99eb)
- **Why this way:** a section closed inside one trail would touch routing, joins, snow, lights, grooming, crowds and labels. Splitting reuses all of it: two real trails, no new save fields. Phil picked it.
- **How:** `startSplit(t)` (trail panel, overnight, `canSplit`: real trail, over 2 × `SPLIT_MIN` = 16 samples each side) sets `splitPick = { t, i }`, an orange ring `splitMark`, a slider (`data-split`, live via `refreshSplitSheet`) and a tap on the trail (`onTap`). `splitTrail(t, i)`: drawn points each side of the cut sample, the cut point added to both (points within 2 samples of it dropped; parts stay within 0.6 of the old line in scenario 288); `t` stays as the upper part (id, history), a new trail is the lower part; names `splitNames` (Upper/Lower, unique, 28 chars); `ws` resampled per part; open, sign, grooming, bumps, machine snow, icy, lights (`litCost` by length), snowmaking (copied object) carried over; park features go to the part they sit on (`at` rescaled). `splitProblem`: blueprints on the trail, within `STATION_R + 1` of a top or mid-station, in a guest area, or through a park feature. Beside a lift's bottom station is allowed and useful: the upper part's `to` is the lift and the lower part is a branch at its very end, so skiers ride or carry on (`splitLift` says so).
- **Closed lower part:** `endOfTrail` still sends a skier onto a closed continuation (pre-existing for any trail joining a closed one), but the look-ahead scores a closed trail −60, so guests keep off an upper part with no other exit; its panel says so. In scenario 288's day (Juniper starter, 251 guests) the upper and the closed lower part both got 0 runs, the other trail 1,320. Likewise a lower part reached only through a closed upper part gets nobody: closing a part is useful where a lift or another trail leads on or in.
- Scenario 288; 287 and the trail, park, undo and old-save scenarios pass.
### 2026-12-07 · Claude · 4.41.0 Snow guns for learning areas (branch `ccr-35438940-mjunqs`, published Dec 7 on Phil's "Publish when green"; GitHub run green on a0f4dc3)
- **Feedback check (Dec 5–7):** 7 notes since 4.40, all ideas, no bug reports. Most asked: bigger maps / more land (5 since Dec 3; Phil deferred a Large map size on Dec 4). Others: a tram lift, lifts that turn at a mid-station (2), a wind-blocking bubble, terrain shaping by rating, changing condo dues.
- **Lights:** `nightCost` already billed only `t.lit && t.open`, but every lamp glowed and lit the light map. `syncLampsOn()` (from `updateNightLights`) keeps `lampsOn`, the lamps of open trails, with `lampOnSig` (lit-but-closed trail ids); the glow points, the light map (`spot` loop) and `litSig` use it. Poles still stand on a closed trail.
- **Learning areas:** `isLearn(A)` (not hub, not glade: old ones may lack `kind`), `smArea(A)` (hub or learning). Hub snowmaking code now runs for both: `gunCount`/`snowmakingCost` key on `t.cells`, `runSnowmaking`, `smGunsInstalled`, `rebuildGuns` (learning guns on edge cells), `baseGunZone`, `gunModelKey` (`o.cells`). Target `LEARN_SM_TARGET` 24 (lines need `OPEN_NEED[0]` 12; their natural snow is sampled from `NS`, which the area guns raise). Growing an equipped area charges `smExtra` (`areaDraftInfo`). `smLearn()` joins `smAll()`. Hub's snowmaking HTML is now `areaSnowSection(A, pitch)` (hidden on visits; the button reads "Add snowmaking overnight" while open).
- **Close:** `A.closed` (already saved for all areas) on a learning area: `computeNetwork` sets its lines' `open`, so `runnable`, `learningOpen`, `publicLearning` and class routes skip it. Action `learnOpen`, label shows Closed. Not in the Trails list.
- Scenario 287.
### 2026-12-05 · Claude · 4.40 Faster days (branch `ccr-15ed5236-9y8vh9`, published Dec 5 on Phil's "Publish"; GitHub run green on 5f396f9)
- **Why:** speed is the top player idea (13 in 30 days). On big resorts the guest sim, not the frame rate, limits 8× and skip: a skipped day on the 6,100-guest test resort took 76 s.
- **Method:** each step was checked against the step before with seeded dice (`Math.random` LCG, seed 7). It ran the same day and hashed cash, every guest's state, position and satisfaction, `today` and the report. Every step matched exactly on several of the largest public saves (kept out of the repo).
- **Timings, sim only, to 2 pm, main → branch:** big test resort 58 → 33 s (43%), glacier 96 → 50 s (48%), granite 82 → 56 s (31%), jay 47 → 27 s (42%), cannon 40 → 22 s (45%), bluebird 88 → 49 s (45%).
- **What changed:**
  - **Guests on one shape.** `GuestShape`, built by `new Function` from `GUEST_FIELDS`, declares all 162 fields (numbers start at 0). Before, guests were object literals over 128 keys plus `Object.assign`, so V8 kept them as dictionaries and every guest field access was a hash lookup.
  - **Trails, links, lifts and buildings on one shape each.** `TrailShape`/`trailShell`, `LinkShape`, `LiftShape`/`liftShell`, `BldShape`/`bldShell`.
  - **Adding a field:** add it to the matching `*_FIELDS` list. A field that isn't listed still works, just slower. `packGuests` orders keys by `GUEST_FIELDS` so packed saves keep a stable key order.
  - **Look-ahead notes stamped on the object.** `noteOf` keeps per-depth notes on trails and lifts, marked with a look number (`lookOf(memo)`) instead of Map keys. `vLift` wraps `vLiftNow`.
  - **Skip in a hidden tab** uses a MessageChannel (`soon`) instead of `setTimeout(0)`. Hidden tabs slow timers to about once a second or slower.
- **Bug fixed on the way (6b3d99d):** `midStop` shared one look-ahead memo across a whole chair, so every rider chose by the first rider's taste. That is why resorts with mid-stations play out slightly differently from main. Granite, bluebird and glacier match 6b3d99d exactly. The big test resort can't be compared: it is built before the dice are seeded, so it differs even run against itself.
- **Tests:** new 286-faster-days covers the shape, save round-trip, look-ahead values and skip with slowed timers (it fails on the old code). `express-routing.mjs` loads the new helpers. Full GitHub run green on b4200fc.
- **Not done (ideas):** whole-guest-list scans (`patrolStep`, `headedTo`, `hubComing`, about 1.5% each), a 16× speed, keeping normal play going in a hidden tab, and a cheaper look-ahead (that would change results).

### 2026-12-04 · Claude · 4.39 Player mountains, land and scenarios (branch `ccr-8ef6eea3-s54vpn`, published Dec 4 on Phil's "Publish when green"; GitHub run green on 382f506; Phil ran `shared-mountain-picks.sql` on live, 7 mountains listed)
- **Picker:** `loadPicks()` calls `shared_mountain_picks(pmin 10)` (new, `supabase/shared-mountain-picks.sql`, additive; read-only test on live: 35 ms). `players` counts different owners other than the maker; 3+ reports keep a mountain off. Until the SQL is run, the browser's `shared_mountain_list('resorts')` filtered to 10+ resorts stands in. Rate prompt: `maybeRatePrompt()`, once per mountain (localStorage `mm.rateAsked.`), signed-in non-owners, from 5 open days, overnight.
- **Land:** `doc.land`, 196 digits (14×14 squares of 16 units, `LAND_CODES`). Only mountains with it (`LANDMAP`) take the new code paths: built-in and older custom mountains run as before. Each 2/3 square is a half-size parcel (`p.sq`, `half`); only squares touching your land are reachable. The outer ring still fades into edge haze (accepted for v1).
- **Weather:** no "Use <mountain>'s weather" link any more (Phil): the maker sets it all; `set` still stays out of the document until changed, so ids don't move. `WX_PRESETS`; `seasonSnow()` reruns `genDay` 30 times with a fixed seed (Math.random swapped) for the chart. Starting money moved from the weather fold to "Scenario and money" (old Relaxed/Standard/Tough amounts still go in `set.cash`, so old ids are unchanged; others in `scn.cash`).
- **Scenario:** `doc.scn` `{intro, goals:[{k,n}], by, cash, loan, rep, lifts, no}` (`scnOf` fixes the order for the fingerprint, `validScn` keeps loans within the bank's limit). `goalList()` returns the maker's goals (`s0`…). `scnCheck` at day/season end sets `state.scnEnd`; `maybeScnCard` tells it once. Rules hook `sheetAct` (snowmaking, lights) and `evalLift` (lift limit). Save fields `scnSeen`, `scnEnd` default in `SIM_DEFAULTS`.
- **Tests:** 281 (picker, rate prompt), 282 (land), 283 (scenario, presets, chart). 212 updated for the moved money buttons.
- Deferred by Phil: pre-built lifts/trails in scenarios, planned weather events, per-scenario leaderboards, a Large map size.

### 2026-12-03 · Claude · Twelve of the largest public resorts (branch `ccr-65f37f46-5mbqex`, analysis only)
How: public summaries read with the publishable key (3,000+ rows), the 12 largest saves fetched one by one (0.5–1.4 MB),
each loaded locally with `tests/save-probe.mjs` (sets the mountain, `applySave` as a visit, runs a day; `render` measures
frames; `--profile` adds a CPU profile). Saves stay in the scratchpad, never the repo. Resorts: Granite Ridge (86 lifts),
Cannon, Bluebird Point and Whistle Summit (both sandbox), Spruce Valley, Jay Peak, Glacier Crest, Tuckermans Ravine,
Elk Basin, Mosiland, Elk Hollow, Glacier Hollow. Owners' own last 14 reports (`clock.history`) are in each save: real data.
**Performance (this container, one run at a time; desktops are maybe 1.5–2× faster):**
- Peak ms per 1.5 s sim step: Bluebird Point 31.7 (12,000 guests, night), Glacier Crest 25 (12,200), Granite Ridge 21 at
  only 3,100 guests (4× the cost per guest of Cannon). 1× needs 40 steps a second, so these can't hold 1× at their peak here.
- Every resort freezes 0.4–1.1 s on the day's first step: hotel guests scheduled before opening (`t: open - 15 + …`) all
  come out at once, and each `baseWay` → `maskFlood` (array-pair heap, 48-flood cache) runs a fresh search. maskFlood + its
  `pop` are 7.7% of a day on average, 15% at Bluebird Point.
- Look-ahead (`vTrail`/`vLift`/`vEnd`/`exitsV`) about 34% of sim time; with many guest areas (`hubChoices`/`vHub`, string
  memo keys, `hubDistance`) it's ~50% at Granite Ridge. `updateNeeds` 8% (every guest, every step).
- Two-base maps: `crossRoute` caches only for 3+ bases, so `linkCost` → `villageLifts` + `baseOf` per call: crossCost 17%
  and baseOf 9.6% self at Mosiland. `crossSites` already knows each village lift's bases (`e.a`, `e.b`).
- Drawing: Granite Ridge ~2,000 draw calls (trails ~615, lifts ~550, building batches 532, lots 170) vs Jay Peak 523.
  `drawPeople` close up 7.5–13 ms CPU a frame (writes every guest, on screen or not); `updateLabels` 2–4 ms even paused.
- Load: `applySave` 0.8–3.6 s; `saveData` 11–27 ms; heap 100–210 MB.
**Gameplay (owners' reports plus the simulated day):**
- No patrol hut, no claims ever: Glacier Crest (27 lifts, 14,800 guests a day, 4.1% hurt, 100% unhelped) pays $0 and
  loses no reputation (`patrolClaimReview` and `rescueReputation` give starter grace until the first hut).
- Closing dumps lines: Cannon's simulated day had 4,148 "stranded", 2,509 after closing, mostly guests in line at upper
  lifts (`stepLift`: `!canLoad` after `closeTime()`, which with night skiing is only lit lifts) sent to `hikeOut` (−12).
  Without night skiing those lifts keep loading. Others: trails ending at a lift top with nothing to ski for that ability.
- "Too steep" says how many, not where: Elk Basin 2.4 per guest, mostly one lit blue (23% of all runs, half at night).
- Injuries 2–12% of guests a day; claims 24% of costs at Elk Basin, 31% on one Tuckermans day.
- End game: reputation at the 1.5 cap for 56% of resorts with 20+ lifts (44% at 10–19); Cannon $223M, Granite Ridge $136M.
- Wait is the top complaint everywhere (patience 4–14 min); Granite Ridge has 51 carpets, 31 under 50 riders a day.

### 2026-12-03 · Claude · Ski school on the mountain (4.37, branch `ccr-f98894ba-zgbxkr`, published Dec 3 on Phil's "Yes. Publish."; GitHub run green on 3d2ec39)
Phil's idea: lesson groups led out onto the mountain by instructors, a lesson lane at lifts, much bigger beginner areas
that can be kept for lessons, decor for them, and small touches like instructor jacket colour.
Today: a lesson is ~90 min standing in the school's yard (`g.st === 'lesson'`, `guestPos`); instructors are drawn standing
there in `INSTRUCTOR_LOOK` (`drawStaff`); learning areas are painted cells (`AREA_MAX_GRADE` 0.24) served by a carpet or
T-bar; lifts have a Learners only switch (`L.learn`, `canRide`).
**Phil's decisions (Dec 3):** one full release, built in stages on this branch. Lessons go all over the mountain, including one-on-one advanced (private) lessons. The lesson lane is a **switch on each lift**. Who may use a lift or learning area is a
setting: everyone, or lessons only (lifts keep Beginners only as a third choice). Snowboard lessons: later.
Plan, in order:
1. Groups on the snow: one instructor leads 3–6 students in a line (students follow the leader's track, cheap to draw);
   day shape: meet at numbered signs ~9:45, yard warm-up, carpet laps, lunch together, back ~15:30. Jacket and helmet
   colour picker on the school panel, one uniform for the resort (block patrol red with a white cross). Kids smaller, bibs.
2. Lesson lane switch per lift: groups board 1 chair in every 3–4, ride together; guests in the main line may grumble.
   Levels: 1 carpet, 2 a green chair, 3 a first blue with the instructor.
3. Lessons only setting on learning areas and lifts (self-taught first-timers turned away, some complain); bigger zones with
   several carpets and a green graduation run; a decor pack (animal cutouts, slalom gates and cones, arch with the
   school name, small rollers and banked turn, Pizza / French fries signs, class meeting signs, coloured fence) with a
   small, capped lift to lesson satisfaction.
4. Private lessons (one guest, premium price, anywhere), then instructor staffing and wages.
Saves: new fields need defaults (lane off, everyone allowed, default green jacket). (Claude, Dec 3)
Progress (Dec 3, later): steps 1 and 2 built (classes as sim actors on real lifts, lesson lane, Levels 1–3), then the
`?schoolDemo=1` preview, then Phil asked to **hire more instructors** at the school; built that with private lessons
(they need a free instructor), since both are about staff. Instead of the old step 4 wages plan: a stepper per school,
$200 a day per extra instructor. Left before the one 4.37 release: step 3 (lessons-only setting for lifts and learning
areas, bigger beginner zones, decor). (Claude, Dec 3)
Then step 3 built too (Lessons only, bigger zones, decor pack): all stages done, 4.37 ready for one release. (Claude, Dec 3)

### 2026-11-16 · Claude · 4.12 Dev blog (branch `ccr-ce55944a-6frri6`, published Nov 16 on Phil's "Publish"; GitHub run 694 green on 987de5a)
Phil: a dev blog with a button from the title screen; players with names comment, anyone reacts with emoji; first post "Hello players!" (his words, as written). Subtitled "The only part of this game written by a human." Phil: his name appears **only** where he signs a post (the page says "the developer" elsewhere).
- `blog.html`: a standalone page like the roadmap (same look, same Supabase client, so the game's sign-in carries over). Posts are written into the page, newest first, as `<article class="post" data-post="id">`. **Never change a `data-post` id once published**: comments, reactions and the game's tag are keyed by it. To add a post, put a new article above the others.
- Reactions: six emoji (`heart thumbs party laugh wow ski`), any number per player, once each, tap again to take back. Guests too (anonymous sign-in on first tap, like roadmap votes).
- Comments: signed-in accounts with a profile name only (a signed-in player without one can pick it on the page, through `set_profile`). Up to 1,000 characters, paragraph breaks kept. Writers can Delete their own; Phil sees Hide on every comment and his own are tagged Developer. A private profile still comments under its name (the box says "Commenting as …").
- `supabase/blog.sql` (LIVE, Phil ran it Nov 16; additive: `blog_comments`, `blog_reactions`, `blog_tally()`, `blog_comment(ppost, pbody)`, `blog_delete(pid)`): words checked with `match_clean`, chat bans (`match_chat_bans`, `admin_chat_ban`) cover the blog, 20 s between comments and 20 a day (Phil exempt). Needs profiles.sql and match-chat.sql (both live). 26 checks in `tests/sql/blog.sql` on a throwaway Postgres 16 with Supabase stubs; safe to run twice. Before it's run, the page still reads and says reactions/comments aren't open yet.
- Game: Dev blog card (`#blogCard`, before the guide card) with a New post tag (`checkBlog`, reads the first `data-post` in blog.html against `mm.blogSeen`, which the blog page sets), and Dev blog in the menu (`#mBlog`, new tab). Privacy policy and sitemap mention it; guide footer links it.
- Scenario `229-dev-blog`; 70, 76, 144, 157, 171, 188, 209 pass.

### 2026-11-14 · Claude · 4.11.1 Late arrivals aren't hungry on arrival (branch `ccr-f6d5800e-tb0d20`, published Nov 14 on Phil's "Publish"; GitHub run 687 green on 555e3b9)
Feedback (Spruce Heights, Maple Notch, 12 lifts, 7 cafés, ~4,500 guests): "134 hungry skiers found nowhere to eat" every day, no lift named. Pulled their save read-only (`mountains` row, `save #- '{clock,history}'`) and replayed day 93 (seeds 7, 21): 128/120 "nowhere", nearly all `id: 'base'`. Traced every hungry guest: the 111 who never ate first appeared at 2:30 to 4 pm off the town bus, went to the tuning shop and a lesson, then bussed home. `lunchAt` (11:10 to 1:50) is set in `makeGuest` whatever the arrival time, so `updateNeeds` flagged them hungry (`lunchAt + 75`) on arrival and `hungerCause` named the base.
- Fix: guests carry `arrT` (arrival time; old saves lack it and behave as before). `hungryAt(g)` = `max(lunchAt, arrT) + 75`, or `Infinity` when `arrT >= LUNCH_CLOSE - 30` (1:30 pm: ate on the way). `updateNeeds` and `recordMealOutcome` use it; an unfed late arrival isn't recorded at all. `lunchAt` itself is unchanged, so late arrivals still look for food on arrival.
- Tried first and dropped: moving `lunchAt` after arrival (more 'late' complaints, 121 to 174), and "no lunch from 1 pm" (food takings -15%). Final replay: missed 132 to 11 and 124 to 11, food takings $101,007 to $100,851 and $101,940 to $102,052, delayed 506 to 112.
- `hungerAdvice` and the report say "mostly at the base" and suggest "beside the base lifts" when the top hungry spot is the base. Scenario `228-late-arrival-lunch`; 20, 32, 69, 84, 98, 99, 100, 105, 121, 154 pass. `tests/hunger.mjs` and `lodge-lunch.mjs` already fail on main (`isRide` not in their copied sections); not in CI.
- Not done (player also asked): a map of where guests went hungry. `hungerAt` positions exist per guest, so a heat overlay like traffic's is possible if Phil wants it.

### 2026-11-14 · Claude · 4.11 A lighter view (branch `ccr-f6d5800e-tb0d20`, published Nov 14 on Phil's "Publish"; GitHub run 685 green on 1ef3f10)
Phil asked for the best ways to speed the game up, then: "do whatever you think would really improve performance... one big release, in batches". Measured with `tests/perf-probe.mjs` (bigBuild Juniper, 26 lifts, 110 trails, 30 buildings, mid-day; this container has no GPU, so counts are reliable, frame times aren't). Default view 656 draws / 583k triangles before; zoomed in (viewH 30) 257 / 1.09M, of which 563k were off-screen trees.
- **Trees culled close up:** `treeCull(m, far)` (from `treeLod`) copies the instances whose base lies inside the ortho view plus a margin (`TREE_PAD` 0.2 x viewH, +1.5 sideways, +4 up) into `m.userData.view` (own `ihaze`, shares the near shape's other attributes and the material). Recopies when the source's versions or count change, the view turns, moves past the margin, or zooms in past 60% of it. The full mesh's `onBeforeRender` sets `count = 0` only for the player's `camera`, so the sun's shadow pass and photo cameras still draw every tree. **Lesson:** r128's shadow pass tests object layers against the *viewing* camera, not the shadow camera, so a layer trick drops the shadows (tried first). Pixel-identical (0 pixels differ) with shadows.
- **Buildings batched:** `bldBatchTick()` (each frame, and in `captureSceneCanvas`) hashes every building group and part; on a change it joins parts by material, shadow flags and a 128-unit patch (`BLD_TILE`) into `BLD_BATCH` (world space). The parts move to layer 2, which only `_pickRay` enables, so clicks still hit them. Batched geometry carries `mmb` (the floor's height) so `nightLit`'s height fade still works (`vMmH = transformed.y - mmb`; `defaultAttributeValues.mmb = [0]` for everything else). 381 parts to 119 draws; ~3 ms a rebuild, 0 rebuilds during play. Pixel-identical by day and night.
- **Trail ribbons thinned:** `ribbonRows` drops a sample row when its neighbours, blended by distance, land within 5 cm of all its points and 0.03 of its colours (ribbons float 0.14 over the snow); at most 8 rows apart. `geo.userData.rows` maps kept rows to samples; `paintHeat` uses it. 260k to 142k trail triangles; differences only in shadow-edge anti-aliasing (0.1% of pixels).
- **Frame pacing:** `frameGap(now)`: 9.5 ms when anything is happening (so 120/144 Hz screens draw every other frame), else 30 ms (snow, snowmaking, fireworks) or 90 ms when paused and untouched for 1.5 s. Input is noted by capture listeners (`inputT`). `perfWatch` ignores slowed frames.
- After: default view 394 draws / 465k triangles; zoomed in 264 / 429k. Scenario 203 extended (culling, batching, ribbon rows, frame gaps). Not done: `updateEveningGlow` builds signature strings every frame (~0.5 ms on bigBuild while playing); per-trail materials (128 draws); shadow map 4096 on desktop.

### 2026-11-09 · Claude · 3.17 Bases of your own (branch `ccr-6c10e337-ygifer`, published Nov 9; full GitHub run green on 782b654)
Phil (Nov 9): "People should be able to have as many bases as they want to build." Before, bases were only the map's lot sites (`MOUNTAIN.lots`); a lot you built counted for the nearest one, so Adum888's lot behind Ridgeback's ridge counted as the East base, couldn't take a village gondola, and its guests walked over the ridge to the front.
- **`baseList()`** (memo on `netRev`, `terrainRev`, `state.parks`): the map's sites first (indices unchanged, so goals, hints and old reports still mean the same bases), then each reached lot in order: it joins the base with a point (site or lot centre) within `BASE_FAR` (60) of its rectangle and no hill between (`BASE_HILL`), else starts a new base. `baseCount()` = its length (map count on match maps, `mapBaseCount()`); `baseOfLot` from it; `baseName(k)`; `baseOf` = nearest base point when there are bases of your own, the old formula otherwise (so resorts without one behave exactly as before: a seeded big Juniper day gives the same report). `baseReach` seeds from every base point.
- **Crossing:** `crossRoute(za, zb)` (Floyd–Warshall over `linkCost`, cached per sim step as `xRoutes`) gives the cost and the first base to head for; `crossTo` goes to that hop and keeps the destination in `g.xFinal` (new guest field, in `makeGuest`), `crossDone` carries on. `linkCost` also has a walk link (`baseWalk`, `1 + d/40`) between a base of yours and another base on the same low ground (map bases among themselves still need a gondola or shuttle, by design). `crossTo` kind `walk` → arrive `xwalk` → `crossDone`.
- **Over-the-hill walks fixed:** `onFoot(p, q)` (same base, or low ground all the way): `nearestOpen` (rentals, tuning, school, camp) skips buildings off it; sightseers take a scenic gondola at another base only with a way across, by `crossTo`. That was also wrong on the map's two-base resorts.
- Village gondola problem text says which way it's wrong (a station off base ground, or both at the same base, named). Day report `bases.names`; note says "Guests by base" (it used `lotName(k)`, which in the new engine named lot k, not base k). Goals `twoBases`/`linked` look at bases 0 and 1 only. A hint for a base of yours with lifts and no way to the main base.
- Scenario `201-own-bases`: Adum888's lots and road on Ridgeback (3 bases), two village gondolas, two-hop crossings, nobody walks over the ridge; a far flat lot on Juniper is a base a walk away. 28, 29, 32, 78, 79, 84, 93, 99, 112, 127, 128, 155, 193, 199, 200 pass.
- Open: an unreached lot isn't a base (no cars). Base indices can shift when a lot is removed (only today's counts use them). A guest whose line from where they stand to the walk-link point crosses a hill is stranded.

### 2026-11-09 · Claude · 3.16.3 Full house note (branch `ccr-6c10e337-ygifer`, published Nov 9 with 3.17)
Adum888: "a limit stopping more than 8400 people... prices down to 10, free parking, events, it gets stuck at 8400". It's `MAX_G` (5,000 figures): `demandForDay` caps day skiers at it and `openDay` gives day skiers what's left after hotel guests and condo owners; night skiers come on top (their day: 7,775 = ~5,000 + 2,774 night). Not raised: it's the figure buffer and the sim cost on big resorts. Now `dayWant` keeps the uncapped demand, `today.full` / `report.full` say when it went over, and the day report has a Full house note. Scenario `200-full-house`.
Phil chose (Nov 9) to let players have as many bases as they build (3.17, next). Their second report: a lot behind Ridgeback's ridge (with its own road and guest area) can't take a village gondola, because bases are only the map's lot sites and that lot counts as the East base.

### 2026-11-09 · Claude · 3.16.2 village gondola walk-back (branch `ccr-6c10e337-ygifer`, published Nov 9; full GitHub run green on 7c2986c)
Adum888 (Ridgeback, 18 lifts, village gondola from the East base to the main base): "after using the village gondola people just walk across the map". `baseOf` splits the valley halfway between the map's two lot sites, so a lift near the middle counts as the far base. Guests at the near base rode the gondola away from it, then walked straight back 50 units across the base. Rebuilt their lots, gondola and three of their lifts on fresh Ridgeback: 1,258 crossings a day, 1,041 of them followed by a 25+ unit walk; most were these walk-backs.
- New `walkOver(g, p, zone)`: with a way across, a guest walks straight to a lift (`baseDecision`) or their car (`goCar`) at the other base when that's shorter than the walking legs via a gondola or shuttle, and the line stays on low ground (below `baseH + 3.5`; `isBase` was too strict, since the far end of a big lot is off base ground). Without a link, the bases still stay apart.
- After the fix: 631 crossings, no walk-backs. New scenario `199-village-walk-over`; 78, 79, 84, 93, 99, 112, 127, 128, 155 pass.
- Not changed: guests still walk straight lines across the base, through buildings, as everywhere at the base.

### 2026-11-09 · Claude · 3.16.1 published Nov 9
Published at Phil's word: `main` fast-forwarded to `d6a224b` (branch `ccr-2df8694e-epi1lj`) after its full GitHub run went green. The session that built it ran out of usage; this session (`ccr-6c10e337-ygifer`) takes over the thread. Open next step from the note below: redraw only the trail ribbons near a change in `computeNetwork`.

### 2026-11-09 · Claude · 3.16.1 Faster big resorts, faster tests (branch `ccr-2df8694e-epi1lj`, published Nov 9)
Phil asked for game and test-suite optimization. Measured on a seeded 26-lift, 110-trail Juniper resort (301 link trails).
- **Day sim, about 10.3 s to 4.7 s a day, results identical to the cent** (same report, cash, reputation over 3 seeded days).
  70% of the time was route scoring (`vTrail`/`vLift`). Changes: memo keys are numbers (`vkOf(o)` gives each trail/lift
  a non-enumerable `vk`; `tests/express-routing.mjs` copies it by name); `runnable(t)` asks a link's parent directly
  (link getters made by `defineProperty` are slow); `trailFit` returns 0 for links before `trailSign`; `stepLift`
  looks only at chairs within a chair of a station (`near`), same test and order as before.
- **`computeNetwork`, about 2.1 s to 0.65 s, every ribbon bit for bit the same.** It redraws every trail ribbon;
  `edgeMask`/`coverMask` now use number keys (`cellNo`), skip far squares (`cellFar`) and rule out far samples with
  squared distances (`closer`) before `Math.hypot`. Still the biggest cost of a build action on a big resort; the next
  step would be redrawing only ribbons near the change.
- Not hot: page load (about 0.4 s of game code; the rest in headless tests is making the software GL context) and
  per-frame work outside the sim (about 1 ms, mostly labels). GPU cost can't be measured in this container.
- **Tests: the last green run before this took 13 min (groups of 7 to 12 min); now six even groups.**
  `openGame` loads the game once (storage is set on `/blank`), `waitReady` waits for sign-in plus 300 ms instead of a fixed
  1.5 s, `g.reloaded()` waits for the new page (the old one is marked `__mmSeen`). `02-mountains` no longer draws the 3D
  view (4 min to 30 s; it still catches a title flash, checked by breaking the cover on purpose). `run.mjs` splits groups
  by `tests/timings.json`. Two scenarios had leaned on the old pause (148's reload, 158's What's new card). The slowest
  left are the two that draw the view (194, 195) and 143.

### 2026-11-09 · Claude · 3.16 Roads, parking and transit (published Nov 9)
Phil's calls (Nov 9): lots turn to any angle, drag out any size, snap together; clean joins at junctions and entrances; original lots removable (no lots at all is fine); its own tool with Roads/Parking/Transit tabs (transit moved out of Buildings); roads editable, the access road too; no traffic jams; one big release. Phil disliked the first junction (a grey slab with a hook bend): junctions are now the side road's own ribbon widening into rounded corners (`filletHW`, `denseEnds`), laid over the main road's edge line, with a straight run in (`straight`) and a stop line on the incoming lane.
- **Two engines:** `newLots()` is false on match maps (`MOUNTAIN.match`), which keep the old sections (the match server builds them). Everything new is behind it; legacy panels are `legacyParkingPanel`, `lotGrowPanel` etc., unchanged.
- **Lots:** `state.parks` `[{ id, name, x, z, a, n, R, ents: [{ s, t }] }]`: centre, angle, `n` spaces per row, `R` bays (aisle with a row each side, 2.8), an end lane (0.9) at each end, 0.5 a space. Local frame `parkAt`/`parkLocal`; gates `s` 0/1 ends (t = aisle v), 2/3 sides (t = an end lane's u). Lots at the same angle touching edge to edge join (`parkJoins`) where their end lanes meet; `parkWays` finds each lot's way in (entrance from a road, or through a joined lot). `stalls` come from `parkStalls`; `carPath` = `parkCarPath`. Collision uses `lotRects`/`rectDist`/`rectsOverlap` (SAT), for both engines; `lotBoxes` returns AABBs in the new engine.
- **Old saves:** `convertLegacyLots` (in `applySave` when `parks` is missing): each row of sections becomes a lot in the same place with the same spaces (one-section rows reach 0.9 past their old end), rows joined, an entrance where the drive met the road, ops `P.lots` → `P.lotsOff` ids. `lotsFromSections()` redoes it (tests set up two-base layouts this way).
- **Bases:** `baseCount()` = the map's lots; `baseOf` uses the map's lot sites (`lotSite` legacy, from `ROAD_WORLD0`). `baseOfLot`, `mapLotName`, `baseSpaces`.
- **Roads:** `state.proads` `[{ id, name, kind: 'road'|'drive', pts, cost }]`; each joins an older road (or the access road) at its first point (`roadHit`, `driveTo`, `proadIn`). `state.mainRoad` reroutes the access road: `setMainRoad` splices `ROAD_WORLD` in place and recomputes `ROADD` (the terrain's carved bed stays). `PROADD` grid normalised to a 0.8 half-width; `roadDist` = min of both, `mapRoadDist` the access road only. Bridges: `roadDecks` includes your roads with each one's `hw`. `netRev` keys every cache; call `netChanged()` after any change.
- **Tool:** `state.tool === 'roads'`, tab `roadsTab()`; drafts `ldraft` (lot) and `rdraft` (road, `main` for the access road); one-finger drag draws (`roadsGestureStart/Move/End`), handles in `#roadHandles`, P tags in `#roadTags`. A road ending near a lot's edge makes an entrance there (`gateNear`/`endAtLot`). Removing a lot asks first (`lotAsk`, like sections did).
- **Costs:** $781 a space (+ levelling only onto new ground, + trees); roads $2,000/$1,200 a unit, bridges $8,000 a unit; running $3.65 a space a day while open, roads $4/$2.50 a unit a day (`planCosts().parking`). Ops: `P.lotsOff`, `runOps.lotsOff`, `lotOpenNow`, `stallOk`.
- **Tests:** `193-roads-and-lots` (new); 15, 36, 45, 55, 69, 78, 127, 128, 143, 182 and the two-base ones updated for lots.

### 2026-11-07 · Claude · 3.14.1: night lift check made big resorts crawl at night (published Nov 7, green on 669bbb5)

- Adum888, Granite Ridge (Ridgeback, 16 lifts, 40 trails, 34 lit, night to 9 PM, ~8,400 guests): slow skipping to the
  end of the day. Cause: 3.13.2's `liftLit` is asked by `canLoad` for every guest at a lift; it re-ran `flowSets` (up to
  10 rounds) every game minute, and 11655f4 added a loop over every trail on each ask. bigBuild (26 lifts, 110 lit
  trails), one hour of night skiing: 580 s on 3ce5d59, 4.4 s now; the whole day with evening about 60 s, no errors.
- Now: within a sim step (`xStep`, new `simTick`) the answer is reused; otherwise the trail hash is checked and the
  set is rebuilt only when it or `netGen` (new, counted in `computeNetwork`) or the day changes. No time in the key.
  Scenario 190 counts `flowSets` calls over 400 night steps (0) and after a lights toggle (1+); it fails on 3ce5d59.
- Lesson: anything `canLoad`, `stepLift` or guest decisions call runs thousands of times a step; benchmark night
  skiing on bigBuild with lit trails, not just the day.

### 2026-11-07 · Claude · Willow Valley, a valley map from Phil's sketch (`?mapView=valley`, not published)

- Phil's sketch: a valley with the road and a river through the middle, resorts on opposite sides, creeks down the
  mountains, up to 4 players. `MATCH_MAPS.valley` (`draft: true`) with shape constants in `VALLEY`. Slices 0 NW, 1 NE,
  2 SE, 3 SW. The south side is the north side turned 180° (`VALLEY.uv(k, lu, lv)`: south u = `VALLEY.k` − lu, v
  mirrored about the river), so one shape function, `range(lu, lv, r)`, makes both sides (Ridgeline's slope with two
  slices a side, `r` picks the side's characters and seed). Characters as Ridgeline's: NW gentle, NE headwall, SE
  rugged, SW bench.
- Phil, Nov 7: "a larger area" (red boxes out past the outer creeks). A slice is its mountain's face (`VALLEY.b`) plus,
  past a creek, a gentler shoulder out to its edge (`VALLEY.s`): 0.75 wide, 489 acres (Ridgeline 358). The west
  slices' main lots grow west (`lotsWest`, as `MOUNTAIN.lotWest`; only `viewLots` reads it so far), so every slice
  gets the same room. Nov 7, Phil: lots mustn't cross the creek. `viewLots` now stops a row as `lotLandBlock` does (creek,
  too steep), reading `creekDist` (CREEKD, or FARCD past the map's edge): 5 would fit; Phil chose 4 + 4: map field `lotCols: 4` (viewer only so far; the game's
  `lotReserve` should honour it when the map becomes playable).
- Phil, Nov 7: mountains and valley to the edge of what's drawn. Past each end of a side (`VALLEY.s`), `range` repeats
  the mountain shape (`fe`, the same width as a slice's face, out of sight) at 88% height, instead of easing down.
  No change inside the slices.
- Phil, Nov 7: make the land past the ends buyable. Each slice's `parcels` add three plots (lower, middle, upper, ~62
  acres each, 18–27% grade) on the mountainside past its outer end, `VALLEY.far` (0.29) wide, up to the crest: the
  next scenery mountain's face. The viewer colours steepness on them (`viewLand`) but keeps their woods thin (trees:
  ~88k). `farX` 112 so the far south-east plots sit clear of the edge fade.
- Creeks: new map fields `creeks: [[points, width], ...]` and `creekW` (the river is 1.6 creeks wide: CREEKD is
  measured in widths, so the carve, water colour, bridges and tree clearing all scale). `groundAt` takes the nearest.
  Six creeks: one between the two mountains on each side, one down each outer side, each across the floor to the river.
- `VALLEY.river` weaves across the valley road (period 0.58) so it's on the far side of the road at every base: no base
  road crosses water, and every creek meets the river without crossing the road. The valley road bridges it.
  `roadDecks` now bridges a map's other roads too (`mapRoadPaths`, shared with `buildRoad`), and `overCreek` reads
  `FARCD` past the map's edge (`farAt` takes a grid). No change on other maps (their roads don't cross creeks).
- Viewer: `viewFace(k)` (`faces`: 1 rises north, −1 south) for example runs, lots (turned round) and flying to a slice.
  `farX` 92, `farZ` 128; ~88k trees drawn (Ridgeline's viewer ~59k): watch phones.
- Numbers now (scenario 170): every slice 489 acres, 1,070–1,110 ft vertical, flat summit 55–58 acres, trees
  15,600–15,900 (seed 9111, picked because its forest starts out even, so `treeK` barely has to correct), example
  green 9,300–9,800 ft (17–20%), blue 4,700–5,400 ft, black 4,400–4,700 ft (two rate expert), two 16-acre parcels each.
- Made playable later the same day (3.13, branch `ccr-02e9367e-8yousa`): see the next note.

### 2026-11-07 · Claude · Willow Valley playable (3.13, published Nov 7, GitHub run green on 9c584db; match-valley.sql LIVE)

- Phil: "make it playable and fair to all multiplayer users". `MATCH_MAPS.valley` now has `strip: true` and
  `frame(k)` → `{ du, dv, s }`: a spot u, v in slot k's game is du + s·u, dv + s·v on the map (s −1 for the south
  side, turned 180°). Each slice sits at u 0.125–0.875, its foot at v `VALLEY.foot` (0.08), so the valley road is at
  v −0.1 as on Ridgeline. `stripFrame` is general now (Ridgeline's frames are `{ strip[k] − 0.25, 0, 1 }`, numbers
  unchanged): it maps heights, `treeK`, the forest noise (`M.toMap`, in place of `M.du`), slices, bases, summits,
  every slot's parcels (rects), roads, river and `creeks`; `lotWest` from `lotsWest[slot]`; `farX`/`farZ` from the
  slices' corners (+24 / +16; Ridgeline keeps farZ 72).
- Rivals: `stripTurn(slot)` → `{ s, phi, dx, dz, flip }` replaces `stripDx`; `drawRivals` turns with it.
  Every base sits at x 0 in its own game, and slots 0/2 grow their lot west, 1/3 east, so `rivalLot(..., flip)` mirrors
  your layout (x → −x, quads re-laid west to east, the drive reversed so ribbons face up) before turning it. Rival land:
  `rivalParcel(slot, id)` reads that slot's own parcel from `MOUNTAIN.parcels` (already in this game's grid);
  `hazeAt`'s strip branch no longer slides rects. The demo mirrors a pretend rival's copy for the other parity.
- Lot cap: `LOT_COLS` (`MOUNTAIN.lotCols`, 4) in `lotReserve` and `nextLotSlot` ("the creek is just past it").
- Parcels: `label` names the far plots as they are ("Far west lower"), not "… valley".
- Fairness numbers in the game (each slot's own frame, before any building): 19,800 cells each; trees 15,630–15,720;
  vertical 32.8–34.0 (Ridgeline 35.8–36.8); the same five parcels and sizes; first row 4, second 4 on bought land.
  The in-map road to the base is 130–157 units (cars about 2 game minutes apart): it depends on which way town is.
- Cost: ground past the map 251k–308k vertices (Ridgeline end valleys 225k), far trees 42k–63k; a server day about
  15 s for two starter resorts (Ridgeline 12 s). Watch phones; next lever is an uneven `FAR_Z` (only the far side
  needs the deep margin).
- Window: three pictures in a row (`MP_MAP_IDS`, `.mp-heroes` 3 columns, 4:5), `img/willow.jpg` from
  `tests/capture-willow.mjs` (down the valley from the east end), tagged "New"; title card three pictures, tag
  "New valley". Make a match: Willow Valley, 2–4. stats.html: Willow Valley in the Mountain select and lists.
- SQL: `supabase/match-valley.sql` (LIVE: Phil ran it Nov 7, before Publish; create or replace `match_create_on`, same arguments, only the map check takes
  'valley'; copied from match-fast-turns.sql, which matches live's current one: checked read-only Nov 7). Until it's
  run, Make a match on Willow Valley says it isn't switched on (the game also reads "pick one of the mountains").
  Fake DB: `d.noValley`. Server: no change (`mapQuery` gives `valley@slot`); server-test plays a Valley Cup (passes).
- Scenario 188-willow-valley-match; 157, 165, 171 updated for the third picture. Not done: `match-stats.sql` still counts
  Willow Valley lobbies under Crown Peak on stats.html (its `crown` is "not ridge").

### 2026-11-03 · Claude · Map viewer for a new multiplayer mountain (`?mapView=1`, not published)

- Phil wants to explore a new multiplayer mountain himself rather than get screenshots, so the `?matchMap=1` preview
  grew a viewer mode. `MAP_VIEW` (also sets `MATCH_PREVIEW`, so nothing saves); `?mapView=<id>` opens another entry
  in `MATCH_MAPS`, so a draft map can sit beside Crown Peak and the panel shows a picker.
- It hides the game's tools (`body.mapview`); `hazeAt` keeps only the far-edge fade; `sliceAt(gx, gz)` says whose
  slice a spot is on (slice k = `AREA` turned by +k·2π/n, as `drawRivals` turns rival slot k); `viewLines` draws each
  slice's edge in its colour just inside it; `viewTags` tags each base and the summit; other bases' roads and lots
  come from `drawRivals` with empty rivals.
- Panel: whole mountain or fly to a base, tilt slider (`EL` is now `let`, 20–85°, only the viewer changes it),
  steepness colours (`setSlope`, which in the viewer reaches rivals' slices and the ring), slice edges, labels, summer
  (stashes `NS`), and `viewStats` per slice (acres, base to summit, vertical, share by `difficulty`) so an unfair slice
  shows. `VIEW_MAX` is 560 in the viewer. Scenario 170-map-viewer.
- Spotted, left alone: the game badge on Crown Peak says 632 acres (`ownedAcres` uses the whole square, `PN²`);
  a slice is really 364.
- Phil's picks for the new map (Nov 3): 4 resorts, a long ridge with bases below, slices equally good rather than
  identical. Draft `MATCH_MAPS.ridge` (Long Ridge, `draft: true`, viewer only): four strips (`RIDGE.b`), each a bay
  between spur ridges with its own character (1 gentle, 2 big peak and bowl, 3 rugged, 4 mid bench). A map can now
  list its slices (`sliceAreas`, generic `SLICES`/`inPoly`), `bases`, extra carved `roads` (in `groundAt`),
  `viewCentre`/`viewSpan`/`viewAz`, and `farE` (Long Ridge 84, for the ridge ends). Strips are ~265 acres (Crown
  slices 364). To make it playable, a strip map needs sliding, not turning, in every player's game (`drawRivals`,
  `hazeAt`, parcels all assume Crown's rotation), and a world wide enough to show the far strips.
- Nov 4, Phil: a good flat summit on every slice. `height` wraps the old shape (`slope`): an oval (0.13 × 0.07 at
  `RIDGE.top`) levelled to its average height, easing out inside its own strip. The viewer now shows "flat summit"
  per slice (under 10% grade, top fifth): Long Ridge 22–26 acres, Crown Peak 11–12.
- Nov 4, Phil: long winding greens and blues from every top; less space behind the mountain. Ridge moved back
  (crest v 1.1), strips 0.5 wide (358 acres each), `farE` 100. Faces now an even pitch that levels into a natural
  flat top (no levelled oval any more: its fill made a cliff lip), gentle smooth sides and rougher middles, low
  broad spurs (their flanks were 40–60%). `viewRoute` lays example runs by walking down a step at a time at a
  target grade (green 12%, blue 30%), looking a few units ahead; `viewRuns` rates them with `analyzeTrail`
  ("Example runs" toggle). Now every slice: green 9,100–10,600 ft (steepest 17–22%), blue 5,600–6,800 ft
  (31–33%). Vertical ~1,180 ft. Trade-off: almost no advanced ground left (0–6%).
- Nov 4, Phil: a few blacks, and look more real (less like a wedge). `RIDGE.pitches`: one steep pitch per valley,
  off to one side under a spur (ground below it lowered, eased in near the base). Ribs and gullies down the faces
  (stretched `ridged`), a rocky skyline of peaks behind the summits (outside the slices), a wandering foot of the
  slopes and crest, knolls near the bases. Example runs keep to a lane away from the pitch (`runLanes`); a black
  example goes through it (`blackRuns`). Now every slice: green 10,100–11,100 ft (18–25%), blue 5,300–5,800 ft
  (30–34%), black ~5,000 ft (49–64%; slice 3 rates expert). Advanced+expert ground 3–15%.
- Nov 4, Phil asked about land to buy. `parcels` on the map: per slice, two 40 × 16 parcels (west and east of the
  base road) from the foot of the slopes down to the valley road, ~16 acres each, ~2% grade. Viewer only
  (`viewParcels`, "Land for sale" toggle); the game's parcel code (`PARCELS`, Crown-only angle test) doesn't use it yet.
- Nov 4, Phil: the first row of parking must not need bought land. `lotLandBlock` wants every corner of a section in
  your property; row 0 spans `roadEnd` −1.2 to +7.2 (z), so with the base road ending at v 0.04 it stuck 0.8 out.
  `RIDGE.base` is now 0.065 (all base roads end there). `viewLots` draws the main lot as `slotOrigin` lays it: 4
  sections a slice in row 0 on own land (east of the road, up to the slice edge), 4 more in row 1 on the parcels.
  Crown Peak, for comparison: row 0 grows to 9 sections on own land (1 + 8 in `lotReserve`).
- Nov 4, Phil: are the trees fair? Two things. The viewer drew only the PLAY strip at full density (the ring's
  scenery forest is thinner): now in `MAP_VIEW` every slice cell gets the full forest (2 tries, no 0.8 or `thin`),
  in `generate` and `generateFar`. And the real forest differed 8,300–9,900 trees a slice (20%) from the forest
  noise. New optional map hook `treeK(u, v)` multiplies the tree chance (both generators); Long Ridge's evens out
  each slice's expected forest (coarse sample: patches, treeline, cliffs), blended across the spurs. Now
  8,980–9,130 (under 2%), 96 ms once. Panel shows trees per slice. Viewer draws ~59k trees (was ~42k): watch phones.
- Nov 4, Phil: **Ridgeline in multiplayer (2.98, published Nov 4, green on e0aa296; match-maps.sql LIVE)**. Map id `ridge` (name Ridgeline, `strip: RIDGE.b`).
  A match always uses `ridge@<slot>`: `mountainDef` → `stripFrame(M, slot)`, the ridge slid by `du` so that slot's
  valley is at u 0.25–0.75 (heights, `treeK`, forest noise via `M.du` in both generators, all shapes), its own road
  from `roadFor(slot)` (valley road from the east, a tight turn, straight up; the rest of the valley road and the
  other bases' roads are `roads`, drawn as real roads in `buildRoad`, `mapRoadMeshes`), and its own two parcels
  (`PARCELS` = `V0`/`V1`). Rivals slide: `stripDx(slot)` in `drawRivals` (no rotation; `rivalLot` skips their road on
  strip maps), `rivalLand` gets `dx`, `hazeAt` uses `SLICES` + `polyDist`. `matchMt(lob, slot)`; `openMatch(lid, want)`
  loads the lobby first and reloads onto `matchMt` when the page isn't on it (BOOT carries `slot`); spectators'
  `matchSwitch` reloads onto the other valley. In slot 0's game the far east valley is past the ring, so not drawn.
  `?matchMap=ridge` / `?matchDemo=ridge` (3 pretend rivals) preview it. Server: `openResort(..., lobby, slot)` opens
  `?matchMap=${mapQuery(lobby, slot)}`; a late fresh joiner on a strip map gets evenly spread snow;
  `match/server-test.mjs` plays a 4-slot Ridgeline lobby (passes). SQL: `supabase/match-maps.sql` adds
  `match_create_on(pmap, …)` (Crown 2–3, Ridgeline 2–4; `match_create` untouched); 15 checks in
  `tests/sql/match-maps.sql` on a throwaway local Postgres 16 with Supabase stubs (auth schema and roles) after all
  the other match files. The other match SQL tests still pass, except match-custom.sql's length check, which
  already fails since match-season.sql. `admin_match_lobby` already took `pmap`: stats.html has a Mountain select.
  Window: two half pictures (`.mp-heroes`, `img/ridgeline.jpg` from `tests/capture-ridgeline.mjs`), Ridgeline tagged
  "New 4-player mountain"; tapping one opens Make a match on it (`data-mp="makeOn"`). Make a match: Mountain choice,
  resorts from `MP_SLOTS[map]`. Title card: both pictures, the same orange tag. No What next? on any match map
  (`body.matchmap`; the advice guard checks `MOUNTAIN.match`), so previews match real play. `ownedAcres` counts the
  slice (Crown Peak 364, was 632). Scenario 171-ridgeline-match; 165 updated. Publish: run match-maps.sql on live
  first (until then Make a match on Ridgeline says it isn't switched on); the server picks it up on restart.

### 2026-11-02 · Claude · Multiplayer plan (idea stage, nothing built)

- Phil wants persistent multiplayer: 2–4 signed-in players, official lobbies only (2–3 at a time, set up by Phil),
  about a real week per match, one game day per real hour, most season profit wins, build any time (big builds open
  next morning), several matches per player, badges for winners. Its own section with its own saves.
- Plan doc: https://claude.ai/artifact/JQgtJHs64mifbu15Qb1o7Y (Phil's, ask him for access to comment).
- `tests/catchup-bench.mjs` times whole headless days. Starter resort (~250 guests): 0.3–0.5 s a day, 1.6–2.3 s with
  CPU throttled 4×. Big resort (26 lifts, 110 trails, ~1,400 guests): 9–10.5 s, 53–60 s throttled. So phones can't
  catch up missed days; the plan is a small rented server running `index.html` headless (as the tests do) once an
  hour, writing results to Supabase. Supabase edge functions are too short-lived for a whole day.
- Step 1 done: `match/runner.mjs` plays 2–4 starter resorts in step (one page each, in parallel), one shared forecast
  (`state.wx` copied from player 1), and splits the town's skiers each morning (`splitSkiers`: town = biggest
  stand-alone demand + 0.4 × the rest, shared by demand^1.5), injected by swapping `demandForDay` around `openDay`.
  No `index.html` changes. 4 players × 21 days at $45/65/85/105: $65 won (+$77K), $45 was capped at ~250 guests a
  day by the starter's size (+$65K), $105 lost $107K. Whole match day for 4 small resorts: 0.3–1.2 s.
- Runner now plays Crown Peak (`?matchMap=1`, 3 players) from opening day. Season pass buyers are split like day
  skiers (`passBuyers` swapped around `openDay` too), and a resort that turned skiers away is offered only what it
  held next day (spill goes to rivals), probing +15% a day after. 21 days at $45/65/85, all $399 passes: $65 won
  (+$54K), $45 +$17K (340 turned away), $85 -$1K. With passes $299/399/499 the $299 pass sold $102K vs $33K at $499.
  Starter resorts roughly break even on ordinary days, so short tests are decided by pass money; a full-season
  match spreads it out.
- Database: `supabase/multiplayer.sql` is LIVE (Phil ran it in the SQL editor, Nov 2). Six match_* tables (RLS on,
  read-only for clients except own orders) and match_join / match_leave / admin_match_lobby / admin_match_close.
  Checked by `tests/sql/multiplayer.sql` (23 checks) on a throwaway local Postgres, not on live. Advisor warnings
  for these are the expected kinds (signed-in can call the security-definer functions; guests can read).
- Match server: `match/server.mjs` (loop each minute: start due lobbies with computer resorts in empty slots, play due
  days, apply `match_orders` overnight, finish with badges), shared rules in `match/market.mjs`, DB layer `match/db.mjs`
  (REST with service key, or in-memory). `node match/server-test.mjs` plays a 3-day match on the in-memory DB (22
  checks). Season profit = sum of daily operating profit, so building isn't a loss. The REST layer is untested against
  live from here (this container can't reach supabase.co); first real test is on the Hetzner box via
  `match/server-install.sh`.
- Live view (Phil's choice, Nov 2): the server plays each day in ~1.5 s per resort at the start of its hour and saves.
  The client replays the day in step with the clock (8 am at the hour, close ~45 min later, then night) as its own
  visual simulation of its slice and rivals' slices, from the saved resorts and that day's skier share. The server's
  numbers stay official; the replay only has to look right. No live streaming of skier positions.
- Live test, Nov 2: "Test Cup" lobby 731afdbb-... (Phil + 2 computers, 6 days of 10 min) on the Hetzner box. First
  install hit an empty-reply bug (fixed in db.mjs); the box now self-updates when the branch moves (verified).
- Match length (Phil, Nov 2): 30-minute days (:00 and :30; the last 5 min of each is night). Beta lobbies: 168 days
  (3.5 real days, one season). Normal: 7 days = 336 days, two seasons with a summer between; short-season option
  168. Summer and the second season are untested on the server: test before the first 336-day lobby.
- Chat (Phil, Nov 2): `supabase/match-chat.sql` (DRAFT until Phil runs it). One board per match; players post as their
  resort, signed-in spectators as their public profile name or "Spectator"; guests read only. match_say checks sign-in,
  chat bans, 10 s rate limit, 200 chars and `match_clean` (word list in match_blocked_words, DB only; whole words plus
  joined single letters, words of 5+ letters also inside others). Finished matches keep chat, closed to new posts.
  Six reaction emoji, reports, private mutes, admin_chat_reports / hide / ban. match_join now filters resort names.
  Server posts news (start, builds, ticket changes, powder days, final standings). 31 checks in tests/sql/match-chat.sql.
- Name (Phil, Nov 2): multiplayer is called **King of the Mountain** (title card and window).
- Late joining (Phil, Nov 2): `supabase/match-late.sql` (DRAFT until Phil runs it; 13 checks in tests/sql/match-late.sql).
  Per-lobby settings: `computers` (fill empty slices, or leave them dormant until someone joins), `keep_profit` (a
  takeover keeps the computer's season profit, or starts at $0), `late_days` (cut-off; default a quarter of the
  match), `late_bonus` $15,000 a missed day up to `late_bonus_cap` $1M, paid as cash (not profit) by the server at the
  next overnight. match_join_late takes a computer slot first, else an empty one. Server-test covers both kinds.
- Client (Nov 2): title card + window (lobby list, join, late join), match screen (your saved resort; rivals drawn
  turned onto their slices in `rivalGroup`, never in `world`), building in your own running match (`matchPlay`:
  visiting is null, saves blocked, commits become `match_orders`, prices synced, MATCH_ACTIONS allow-list), chat
  panel (`MC`, realtime channel plus 20 s poll), the live day (`startReplay`, automatic; a build tool pauses it, Explore resumes; plays day N locally with the server's
  share from match_days, paced so 8:00 to 17:15 fills the first 25 of each 30 min; ends with the server's own day report; Reports opens Money history).
  Scenarios 146 to 150. Not yet: skiers on rivals' slices, the Plans/remove/land/ops orders, stats.html tools.
- Match orders (2.84, Claude, Nov 3): the sheet click handler is now `sheetAct(b)`, wrapped by `matchGate` (allow-list, pause) and
  `matchBefore`/`matchAfter`. Settings (`MATCH_KNOBS`, `ops*`/`pk*`) send their new values as `ops` `{ set: { T<id>: [...], L<id>, A<id>,
  B<id>, ops, baseSm } }` (`matchKnobs`/`matchSetKnobs`), never toggles. One-off actions (`MATCH_ACTS`) send `other`/`remove`
  `{ ds, sel, on }`: the server's `matchDo` re-finds the object (`matchFind`: id, checked against position) and presses the same
  button with a stand-in (`sheetAct({ dataset })`); success = `matchSig()` changed. Land: `land` with `{ area }` (painted cells +
  areaBuild/hubLevel) or `{ brush }` (level/plant path, rounded to 0.01). Bulldozer: `remove` `{ doze }` via `dozeApply`. Actions
  needing the resort closed pause the live day (`matchPause`, then re-press the button). Panels show Remove and overnight buttons
  in a match during the day (`overnightOk()`). Not in matches yet: moving lifts/trails/buildings, trail shape/route, lift
  upgrades, mid-stations, terrain parks, blueprints (every match build already waits for the night). Scenario 153; server-test day 2.
- Order timing (2.84.3, Claude, Nov 3): the server marks a day's orders applied before it plays the day, and saves the
  resorts ~15 s later. `matchApplyPending` therefore also replays orders marked for a day newer than the copy shown
  (`applied_day` in shown+1..shown+2, without errors); before, things vanished in that gap and the cash shown was stale, so
  players ordered things the server then refused (Snowy's parking). Building orders now carry `tier` and `style`.
- Rule (Phil, Nov 2): in a match players must be able to do everything whenever they're on, even if it only queues for the next overnight. Build tools pause the live day; panel actions like parking (`lotBuildable()`) pause it too. Keep this for every new match action.
- Boundaries: for now each player's resort is its own copy of the map, and its property line is their boundary.
  A shared map needs one main lot, road and base per player inside their area; the engine assumes one main lot
  per resort, so a purpose-made match map (each player's page a window onto one range) is the likely route. Signed: Claude

### 2026-11-02 · Claude · Night lights refund (shipped in 2.82.1)

- Before 2.81.1 a day could run for game-weeks (guests circling a loop trail), and `nightCost` charged lights and
  crew for every clear-out minute. A live resort (Aspen Heights, Juniper) was charged $2.64M and $259K on two
  nights against a usual ~$14K–$24K.
- `maybeNightRebate` runs once per save (`state.nightRebated`; saves without the field get 0). It works out the
  most a real night could cost now (all lit trails and lifts, extra staff, until 9 PM plus 90 minutes), doubles it,
  and refunds any night in history above that down to the resort's median normal night, with a popup.
  Only the kept history (`HISTORY_DAYS`) is checked. Scenario `142-night-rebate`. Signed: Claude

### 2026-11-01 · Claude · Lift mid-stations (shipped in 2.77)

- One mid-station per chairlift or gondola (`L.mid = { s }`, the share of the way up; saved with the lift, so old saves
  are unchanged). Placed overnight from the lift panel (`openMidTool`, tool `'midstn'`, `midTap`, `midProblems`); at
  least `MID_GAP` (12 units) from each end. Costs `midCost` (30% of the type's base); running cost ×(1 + `MID_OP`).
- The network sees it as two stops (`syncMid`): `L.midLo` (a "top": trails start there, `departing`/`transfers`) and
  `L.midUp` (a "bottom" with its own `queue`; trails end there). Both have string ids (`'ml5'`, `'mu5'`) that
  `liftById` resolves, and getters that follow the lift (open, wind, type, name). `midParts()` lists them; tops are
  lifts + `midLo`s, loaders are lifts + `midUp`s. Riding guests keep `g.L` = the real lift.
- `stepLift` calls `midStop` when a chair passes `L.midP` (cable distance): riders compare `exitsV(midLo)` with staying
  on (`exitsV(L)` minus the upper ride) and may get off; then the mid line fills free seats. `L.midFree` tracks the
  share of free seats, which sets the mid line's capacity estimate. `vLift` counts getting off at the mid-station.
- Left for later (Phil's call): wind holds and night lighting by section, riding down from the mid-station, more than
  one per lift, angle stations. Phil didn't want extra stops on the village gondola.
- Scenario `134-mid-stations`. `tests/express-routing.mjs` extracts functions by name, so `midParts` and `exitsV` are
  plain `function`s and in its list.

### 2026-11-01 · Claude · Background music (shipped in 2.76)

- Menu › Game › **Music** (`mMusic`, a switch) shows a small player under it: play/pause, next song, volume (`mMusicBox`).
  Off by default; `mm.music` in localStorage keeps `{ on, vol }`. Clicking Music leaves the menu open so the volume can be set.
- Songs are listed in `MUSIC` (`{ file, title }`) and live in `music/`. Nothing downloads until music is on (`preload = 'none'`,
  the audio element is made on first use). Shuffled each session, then played in order.
- Songs play straight from the `<audio>` element (Phil heard nothing on Android with everything routed through Web Audio).
  Only iPhones with `navigator.audioSession` use a Web Audio gain node (they ignore `audio.volume`), with the session set to
  `'playback'` so the silent switch doesn't mute it; older iPhones play directly and hide the slider. Browsers need a tap before sound,
  so music left on starts on the first `pointerdown`/`touchend`/`keydown` (title screen included). Hidden tab: pause; back:
  resume unless the player paused by hand (`music.held`). If every song fails to load, music turns itself off with a toast.
- Songs are Phil's, made with Google Flow Music (credited in `guide.html` and the 2.76 changelog; keep it). First one: `alpine-arcade.mp3` (Alpine Arcade, 2:23). Re-encode each to 128 kbps
  without cover art (`ffmpeg -i in.mp3 -map 0:a -map_metadata -1 -b:a 128k music/<name>.mp3`), about 2.3 MB a song.
  Second: `first-chair.mp3` (First Chair, a slower take of the same tune, lowered 2.5 dB to match),
  `pixel-chalet.mp3` (−1.5 dB) and `snowy-save-point.mp3` (−2.8 dB), both 2:44;
  `powder-day.mp3` (Phil's Pixel Powder, −2.2 dB) and `fresh-tracks.mp3` (Pixel Slopes, −1 dB), both upbeat, about 2:42;
  `cold-snap.mp3` (Frostbite Peak, −3.7 dB, 2:54) and `last-run.mp3` (another Alpine Arcade take, −2 dB, 2:56). Then `apres-jam.mp3`
  (Pixel Jamboree, −2.3 dB, 2:52). Nine songs, about 24 minutes, Phil's full set for now. Match loudness with
  `-af volumedetect` (mean about −20 dB). Next song hides while there's only one. Scenario 133-music.

### 2026-11-02 · Claude · More decor (shipped in 2.81)
- Phil asked for trail map signs, string lights, seasonal lights and floodlights for extra-wide trails. New decor types (all `decor`,
  `plop`, `noPad` except `flood`): `tmap`, `strlight`, `xtree` (holiday tree), `flood`. Decor tab order: tree, bench, picnic, rack,
  tmap, firepit, lamp, strlight, xtree, tlight, flood.
- **Bulb colours:** `BULB_SETS` (warm white / holiday colours / icy blue), saved as `B.hue` (absent = warm, so old saves are fine).
  Picked on the card (`bulbHue`), free any time; `bulbPick` makes new ones match the last pick. Seasonal = the player's choice only,
  per Phil's Nov 1 call. Bulbs use shared `bulbMat(hex)` materials, dimmed by day and brightened at dusk in `bulbGlow`.
- **Trail map:** one shared canvas texture (`TMAP`, `drawTrailMap`), redrawn from `computeNetwork` only when its signature changes.
  Painted looking uphill (the way the lifts climb), hillshade, forest dots, trails by rating, lifts dashed, lot and buildings.
- **Floodlight:** `faceTrail` also sets `floodAt` (up to 8 units toward the nearest trail centre) and `floodR` (trail half-width + 2.5,
  6.5–9.5) for the light map. Night power: `FLOOD_POWER` (2.5) trail lights each. Placed lights only light the picture; there's still
  no gameplay effect of dark snow (auto poles sit at hw+0.55 on alternating sides, so trails wider than ~Wide show a dark middle).
- **Small effect:** `lightsNearVenues()` (string lights and holiday trees within 14 units of an après venue door, cached per game hour)
  adds 0.01 each to `apresChance`, capped at 0.04. Trail map boards have no effect yet (idea: fewer lost/mismatched trail picks).
- **Phil's preview feedback (Nov 2), addressed:** string lights are now a chain of tapped poles (`chainTap`, `evalChain`, `B.pts` local
  offsets from the first pole, `CHAIN_SPAN` 4 units, `CHAIN_MAX` 16; one building, one card; cost per pole + per unit of string;
  plans carry `pts`). Floodlights turn like buildings (lamps face +z; `aimFlood` lights 6 units ahead; `floodAimRot` faces the
  nearest trail until the player turns it, `draft.aimSet`). Selecting: `pickBldAt` raycasts building models (skipping ones behind
  the hill), then thin decor within 16/26 px on screen, before `pickFeature`'s ground box. Tree clearing: `footprintTrees` clears
  trees whose trunk is on the rotated footprint or within 0.35 (0.15 for decor), instead of a 1-unit grid of 0.95 brushes
  reaching ~1.5 units past the box.
- Headless renders need `patchNightMaterials()` before a night screenshot (it otherwise runs every 90 frames). Scenario 140.

### 2026-11-01 · Claude · Ski racks (shipped in 2.75 and 2.76.1)
- **2.76.1, after a player's feedback the same day:** placed racks looked as big as building racks but held 12 (now 40, drawn
  filling up the same way); placing them clears trees in their square (fewer are needed now: `RACK_SHARE` 1, a pair per seat +
  stall); gift kiosks are ski-in, ski-out (dropped from `RACK_TYPES`). Their "racks right by the kiosk, skis in the snow" didn't
  reproduce (4 kiosks with 2 racks each on the busy resort: none); most likely 12-pair racks filling behind a long kiosk line.
  Scenario 132 now checks the next free rack is used before the snow. Busy test resort with no placed racks: 174 guests with skis
  in the snow (122 at one overloaded café), down from 422 at 0.75; starter resort 0. The tuning numbers below are from 2.75.
- **Idea:** Phil's, from the decorations brainstorm: skiers take skis off before going indoors and walk in boots; too few racks and
  guests complain. Built as its own release before any other decor.
- **Rules:** `RACK_TYPES` (lodge, café, restaurant, fine, bar, store, gift, both restrooms) have a built-in rack for
  `RACK_SHARE` (0.75) of seats + stalls. Decor type `rack` holds 12 and serves any of those doors within `RACK_R` (3 units, 30 m).
  `startVisit` routes a skier to `pickRack(B)` (own rack first, then the nearest placed rack with room), `rackStop` drops the skis
  and walks to the door, `resumeGuest` → `fetchSkis` walks back for them. All full: skis in the snow by the door (`g.rack = -B.id`),
  −3 satisfaction and `complaints.rack`, once per guest per day (`g.snowSkis`); 4% of snowbank pickups find the wrong pair (−5).
  No sting for the first 5 operating days of season 1 (`rackGrace`, report flag `racks.easy`). Exempt: rental/tuning, truck, school,
  kids, clinic, hotel, decor; guests without skis (`sight`, `local`, `needsRental`).
- **State:** only `g.rack` and `g.snowSkis` (declared in `makeGuest`, so one guest shape). Rack use (`rackUse`) is recounted from
  guests every game minute (`rackCount`), so it can't drift; `goQueue`/`startSki` put skis back on if a pickup was ever skipped.
  Report: `r.racks = { n, at[top 3], easy }`, `today.rackAt`. Buildings save no new fields; `rackSpots` rebuilds positions on load.
- **Look:** figure skis are a separate instanced mesh (`figMeshes.skis`), hidden while racked. Racked skis are one InstancedMesh
  (`drawRacks`, redrawn when `rackVer` changes). The built-in frame sits in front of the model, clear of decks: `buildingVisual`
  measures ground-level parts (`b.rackZ`), so all three themes work. A building's rack is drawn shorter than it holds and shows
  fullness; a placed rack shows each pair.
- **Tuning (busy 1,400-guest Juniper test resort, one day):** built-in share 0.5 / 0.75 / 1.0 left 723 / 411 / 143 guests with skis
  in the snow; the 250-guest starter resort had 15 / 0 / 0. With 0.75, four racks per busy building took it from 422 to 0. Same
  sim speed. Scenario 132.

### 2026-11-01 · Claude · Terrain parks rebuilt (shipped in 2.70)
- **Why a rebuild:** Phil asked me to review ChatGPT's paused branch and to rebuild if needed. It was 35 commits behind `main`. Since then
  2.67 had shaped trails into per-section widths (`t.ws`, `sampleHW`), so its fixed `TRAIL_WIDTHS[t.width].hw` placement no longer
  matched trails. It had no guests using the features, no costs and no demand. Its models (`park-models.js`) were about 4× the skiers'
  scale (a 9 m-tall small jump). What I kept from it: the six feature types, its menu flow (pick → tap a trail → preview → confirm),
  slope-hugging placement and its icon ideas (redrawn at stroke 1.8). Nothing was merged from it.
- **Data:** `t.feats = [{ id, type, at, off }]`. `at` is the fraction down the trail and `off` is −1..1 of the room either side, so features
  survive Edit route and reshaping. Saved only when non-empty, so old saves are untouched. Derived on `buildFeats(t)` (called from `addTrail`
  and `refreshTrailMesh`): `t.fx` spots (`s0/s1/lat/hw/room/fr`), `t.fxPts[ability]`, `t.fxGroup` models. A trail with features is a park; there's no separate toggle.
- **Types** (`FEATS`): rollers, flat box, small jump (Small: intermediates and up), rail, rainbow rail (Medium), big jump/tabletop and halfpipe
  (Large). Medium and Large need ability 2 (`featAb`). Costs $6k–$250k, shaping $40–$900/night.
- **Models:** draped on the ground with `featGround` = max(`heightAt`, `meshY`). `meshY` matches the terrain's actual triangles. On curved
  ground they sit up to ~0.3 above `heightAt`'s bilinear blend; that's the pre-existing white patches you see poking through trail ribbons.
  Worth reusing anywhere small things must sit on the visible ground. Blue dye lines trace snow features (white on white was unreadable).
  Rails are painted dark, because bare steel vanished in sunlit snow. The halfpipe follows the trail's samples.
- **Guests:** new shape field `fs` (park fan: 18% of intermediates, 30% of advanced/experts). `trailFit`: fans +min(3.5, 0.6·fxPts),
  others −min(1.5, 0.3·count). `ridesFeat` uses a deterministic hash (85% of eligible passes), so the sim and the drawing agree.
  `updateSki` → `featHit` at each feature's end: +0.5·RUN_W, a small fall risk (×1.6 Large for non-experts, ×1.6 icy), thoughts.
  `guestPos` → `featPose`: riders line up, follow the shape, fly with a 360 on jumps, slide rails sideways and swing wall to wall in the pipe;
  others steer around. Non-fans finishing a park trail: −0.3·RUN_W.
- **Business:** `parkDraw` adds up to +8% to `amen` (0.008 × points of open park trails). Shaping is paid in `finishNight` inside the
  grooming bill (`state.nightCost.park`, `today.exp.park`). The report splits out "Terrain park shaping", and the Trails page notes rides.
- **Measured** (Juniper starter, Saturday, 6 features + a halfpipe): about 40 fans of 235 guests, 180–270 feature rides by 11 AM, 1–3 falls.
  Scenarios 112 (sim speed), 32 (old saves), 81, 84, 122, 124 and 125 pass. Not measured: a big resort with many parks (guestPos cost is
  per skier on a park trail, looping that trail's features).
- **Also fixed:** `76-roadmap-new` expected Hotels `ongoing`, but Hotels moved to Done on Nov 1, so it failed on `main`. It now checks
  Ski-in/ski-out, and sorts the tagged cards.
- **Finishing pass (Phil picked items 1–5 of the brainstorm, then roadmap card to Done):**
  - Report `r.park` (`parkReport`): fans by ability (`today.parkFans`), first-ride counts (`today.parkRode`, using guest field `fsr`),
    `featRides` by feature id, `parkFalls`, `parkCruise` (non-fan runs per park trail). Shown on a Park tab (`parkPageHtml`).
  - `parkAdvice` in What next?: no park but ≥15 fans asking (`complaints.noPark`, set in `parkArrival` with no satisfaction cost),
    falls with no patrol hut within 45 units, over 40% of fans riding nothing, cruisers outnumbering fans on a park trail.
  - Blueprints while open: plan kind `feat` (`trail, name, type, at, off`), `buildFeatPlan`, a blueprint-tinted `featModel`. Move:
    `parkMove` → `parkDraft.moving`, fee `featMoveFee` (20%), keeps the feature id. Moving and removing are overnight only.
- **Left for later (Phil: future updates):** park open/closed switch, wear and shaping levels, a slopestyle event, a freestyle crowd,
  and features hidden in summer (they follow the trail ribbon's visibility).
- Tools: scenario 126 (picker, placement rules, build/remove, undo, save, riders/avoiders, day, report, phone).

### 2026-10-31 · Claude · Event crowds faced away (shipped in 2.69.1)
- **Player report:** pond skim spectators all faced away from the pond. Cause: a flipped sign in `drawCrowd` (shared by race day
  and pond skim since they shipped). Figures face +z at yaw 0 (goggles at +z in `FIG_GEO.head`), and `raceLine`'s normal is
  `(-dz, dx)`, so the `+normal` side needs `yaw + PI/2` to look in; it had `-PI/2`. Same flip made pond waders walk out backwards.
- **Measured** (crowd = last 26 figures from `drawRace`/`drawPond`, facing vs direction to the centre line): main 0/26 facing in
  on both events (every one exactly away), branch 26/26; waders 0/19 facing their way on main, 19/19 after. Big 110-trail resort,
  pond day with forced 8,000 demand (lot caps it at 1,423): 26/26 at 11:40, 12:40, 1:40 and 2:40, 61 runs, no errors.
  Scenario 46 now checks both crowds and the waders, and fails on main.
- **Not changed, worth knowing:** event figures are drawn after every guest inside `MAX_G` (5,000). A resort with over 5,000 guests
  out at once would lose the crowd and skimmers first. Big test resorts never got near it (Juniper's lot), so it's unmeasured.

### 2026-11-02 · Claude · Condos (shipped in 2.80)
- **Phil's decisions:** sell *and* rent; owner mood has real consequences but builds slowly; slopeside from the start, but only low on
  the mountain; all nine models at once. Three sizes: Ski chalet (1 home), Duplex (2), Row of townhomes (5).
- **Type:** `BTYPES.condo` (`where: 'low'`, tiers with `units`, `value` per home, `dues` a day per sold home, `title` for the menu name via
  `tierName`). $220k/$360k/$800k. Models `modelCondo`, `modelCondoModern`, `modelCondoScandinavian` (helpers `classicHome`, `modernHome`,
  `scandiHome`, `woodpile`); test 139 checks footprints. Build tab `stay` is now "Lodging" (hotel + condo).
- **Placement:** `condoSpotProblem(door)`: base / base guest area, or `heightFrac(door) <= CONDO_LOW` (1/3) with a trail within
  `trailHW + CONDO_REACH` (5) of the door. Levelling a very low pad can drop the door into the base band, so a "slopeside" pick can
  come out as a base condo (owners then walk, like hotels); harmless.
- **Network:** `condoHomes()` (end of `computeNetwork`): `C.slope`, `C.home = {tid, at}` (nearest trail sample, also pushed to
  `T.homes`), `C.homeTrails` (trails that reach that sample: joins above it, branches onto it) and `C.homeLifts` (lifts without a hubTop
  whose departing trails are in the set).
- **Guests:** owners and renters are hotel-style guests (`g.hotel = condo id`); owners also `g.owner` (pass, own gear, no ticket). Slopeside:
  `skiOut` glides onto the home trail in the morning (falls back to `arrivalFlow`); going home `toHotel` → `toCondo` queues for the nearest
  home lift, then `homeBound(g)` makes `topDecision` and branch choices in `updateSki` follow `homeTrails`, and `skiHome` (called in
  `updateSki` before stops) sends them to the door at `T.homes`. Tired guests passing their door go in for a rest (`goNap`). `hotelWake`
  skis slopeside guests back out. Walk fallback after 3 tries or close. Busy Saturday probe: 48 owners, 51 ski-ins (incl. rests), 3 walks.
- **Money:** `condoMorning(room, short)` in `openDay` after `bookHotels`: sales (`CONDO_SELL` 7%/day per listed home × mood × reputation ×
  ski-in × market), dues (`today.rev.condo`, held back below mood 50), owner visits (weekend/holiday/powder × mood) pushed to
  `today.hotelOut` with `owner: true`. `bookHotels` also rents unsold homes (`CONDO_RENT` 2.5× room price, `CONDO_GUESTS` 4, inside the
  `HOTEL_MARKET` cap). Sales go to cash only, **not** into the day's revenue/profit (leaderboards unchanged); dues and rentals are
  `rev.condo`, report line "Condo dues and rentals". `condoMarket()`: about one home per 20 average recent guests; past that, sales slow
  to 3% and prices drop up to 30% (stops slopeside townhomes being an endless money printer: each nets ~$700k otherwise).
- **Mood:** `state.owners = { mood }` (default 70, saved in `clock`). `condoEvening` in `endDay`: mood += (owners' average sat − mood) × 0.06,
  only on days owners went home. Below 40: reputation −up to 0.004/day; ≥80: +0.001. Price × (0.7 + 0.5 × mood/100). Toast on falling
  under 50. Measured in test 139: 3 bad days 70 → ~60s; a bad month → under 40.
- **Saves:** buildings carry `sold`, `sales`, `keep` (not for sale); all optional. A sold condo can't be moved or removed (card hides it).
  **Rollback warning:** versions before 2.80 don't know `condo` buildings; tell Phil before rolling back past 2.80.
- Tests: new 139-condos; 82-building-styles counts 22/44 → 25/50; 76-roadmap-new expects Condos `ongoing`.
- Ideas not done: condos on bought land parcels as a "village" bonus, owners eating dinner/après at home, a resale market when owners
  sell up, mid-mountain condos (need a lift down at night).

### 2026-10-31 · Claude · Hotels (shipped in 2.69)
- **Phil's decisions:** rooms fill night by night (no guests kept overnight), three fixed sizes, base only, all nine models now,
  room deals later with a marketing update. Plan and reasoning: `HOTELS_BRAINSTORM.md`.
- **Type:** `BTYPES.hotel` (`where: 'base'`, tiers Small/Medium/Large: 12/40/120 rooms, $300k/$900k/$2.4M via `sizeCost`, upkeep
  $900/$2,600/$7,000). New build tab `stay` ("Hotels"). Models `modelHotel`, `modelHotelModern`, `modelHotelScandinavian` (tier
  arg) with helpers `roomRows`, `modernFloors`, `scandiRooms`/`scandiBlock`; no seats; all fit their footprints (test 125 checks).
  No upgrade path between sizes (Phil: fixed sizes).
- **Sim:** `bookHotels(n, short)` in `openDay` (after `initBldSim`, which moved up): `hotelShare(B)` = day-of-week × room price ×
  ski-in/ski-out (`skiInOut`, base lift bottom or trail end within `SKI_IN_R` 10 of the door, ×1.25) × eatery nearby (×1.08) ×
  reputation. Total hotel guests capped at `HOTEL_MARKET` 0.6 × the day's demand; day visitors trimmed so the total stays under
  `MAX_G`. Rooms are paid at opening (`today.rev.lodging`, `B.today.rooms`), `ROOM_GUESTS` 2 per room. Schedule entries
  `{ hotel: id }` → `hotelOut` (like `busUnload`, no car). Leaving: `goCar` → `toHotel` → `then.k: 'hotel'` → gone. New guest field
  `hotel` is in `makeGuest`'s shape list. Room price: `state.prices.room` (default 180; old saves get it from `PRICE_DEFAULTS`).
- **Rest in the room (Phil's follow-up):** once a day (`napped`), with time left to ski (`napOk`: before `closeTime() - 100` and 45 min before
  `leaveAt`), a hotel guest heads in to rest: `goNap` marks `nap` and reuses the going-home route (`goCar` → `toHotel`); `arrive` with
  `nap` → `hotelNap` (hidden, `st: 'room'`, 40–75 min, no needs ticking) → `hotelWake` (−60% fatigue, warmed, restroom reset, +5) →
  `baseDecision`. Triggers: legs worn out (`updateLeaving`, instead of going home) or tired at the base (fatigue > 60%, 20% chance per
  base decision). Big-resort Saturday: 461 of 774 hotel guests rested; most would otherwise have gone home. New guest fields `nap`,
  `napped` are in the shape list. `today.naps` → `r.hotel.naps`.
- **Report:** `r.hotel = { rooms, all, guests, naps }`, "Hotel rooms" revenue line, a "hotels were N% full" note (priority 2), `B.yday.rooms`.
- **Rollback warning:** a version before 2.69 doesn't know `hotel` buildings (`nextBuildingName`, `MODELS` lookups would fail).
  Tell Phil before rolling back past 2.69.
- **Measured** (`tests/hotel-bench.mjs`, the 110-trail Juniper resort, Saturday, same seed; its 576-space lot turns ~3,600 away):
  no hotels = identical to main (1,384 guests, profit $1,161,025). With 3 large + 1 medium ski-in hotels (400 rooms): 97% full, 774 hotel
  guests, 2,179 guests, 794 fewer turned away, profit +$118k that day, satisfaction 99 → 99, save 176 → 183 KB, day sim 7.5 → 11.4 s
  (57% more guests). Weekday share is about 45% with ski-in. Room money alone pays a hotel back in roughly 2.5–4 seasons; faster where
  the lot is full, because hotel guests also buy tickets and food. Tune `hotelPull`/costs if players find it too strong.
- Follow-ups not done: room deals/packages (Phil: with a marketing update), booking forecast, slopeside hotels, lot-full advice pointing
  at hotels. `76-roadmap-new` now expects Ski-in/ski-out `ongoing` and Condos `plan`; update it if those cards change again.
- Tools: test 125 (models fit footprints, bookings, day, report, closed hotel, reload, phone menu); `tests/hotel-bench.mjs`.

### 2026-10-31 · Claude · Trail popularity and batch closing (shipped in 2.68)
- **Player request:** sort trails by popularity, batch close/open trails and glades for conditions, an end-of-day popularity summary,
  and a whole-day heatmap. Phil approved all of Claude's picks: condition buttons + "all shown" (no tick boxes), heat along each trail,
  rank by runs, no automatic close rule yet.
- **Trails list** (`trailsList`) now lists items from `runItems()`: trails plus glades (`{kind, id, name, t|A, lines}`); use `itemOpen`,
  `itemStatus`, `itemRuns`, `itemRunnable`. New Glades tab, Sort: Popular (second in the cycle; `19-manage` updated). Batch buttons:
  `bulkOpen` with `bad` / `good` / `open` / `close` → `setItemsOpen` (one Undo overnight, one `computeNetwork` for glades).
  **Close icy and thin** marks each with optional saved `snowClosed` (trail and area); **Reopen good ones** brings back only marked
  ones with good snow, so trails closed on purpose stay shut. Opening or closing by hand clears the mark.
- **Whole-day traffic:** `heatSample` runs once a game minute (`today.heatT`) and counts skiers in `HEAT_BINS` (16) sections per
  trail (`today.heat`). At day end `state.dayUse = { day, runs, night, heat }` (saved in clock, about 5 KB on 110 trails, **not** in report
  history). `overlay.traffic` is now `false | 'now' | 'day'`; `cycleTraffic` steps through them. `prepHeat` normalises
  skier-minutes per area to the top 5% (red); `paintHeat` writes ribbon vertex colours and restores a saved copy (`t.baseCol`) when off.
  Glades have no ribbon, so they aren't on the heat map (they are in the list and report).
- **Report:** `r.trailsDay` (top 5, quiet open items under 1% of runs, totals, night runs), a Trails tab, a "Busiest trails" line in
  the summary and a **See today's traffic on the map** button (next morning, Popular sort, Day traffic on).
- **Measured** (`tests/heat-bench.mjs`, the 110-trail resort, same seed; Juniper's lot caps the day near 1,400 guests): guests, satisfaction,
  injuries and profit identical to main; painting the map 8 ms; list render 13 ms; report adds 350 bytes. Test 124.

### 2026-10-31 · Claude · Guest area walking fixes (shipped in 2.67.1)
- **Two player reports (same Twin Notch resort, public save).** Rebuilt it on fresh terrain from its lifts, trails, buildings and
  area cells (read through SQL, kept out of the repo; this container can't reach Supabase or mtmogul.com over HTTP) and ran a 4,400-guest day.
- **"Floating" down from the summit, thought "The lift was closed, so I had to hike out":** `seatTaken` (2.66) sent guests from a full seat in an area
  to a free one within 15 units, even outside the area (325 that day). Leaving it, `hubDecision` ran from off the painted cells, found no choices
  and fell back to `hikeOut` (−12, "stranded", straight walk to the car). All 108 strandings came from three benches beside the summit area.
  Fix: `seatTaken` keeps area guests in their area; `hubDecision` walks an off-area guest back to the nearest cell first (`then.k: 'hubBack'`). 108 → 0.
  `hikeOut` is a generic fallback with a closed-lift thought; worth a more honest message one day.
- **Walking through buildings:** areas walked over every painted cell, buildings included (42% of legs in that west base crossed a building).
  Now `A.walk` = painted cells minus building footprints (`boxOf(B, 0.15)`), plus the door step and a one-square path around each area building (so
  a door facing off the area still connects); `hubRoute`/`hubSees` use it, falling back to all painted cells (`A.routesAll`) if a building cuts
  the only way or a guest stands under one. `basePoint` and `hubBaseCell` now prefer walkable cells (the old base point sat under a ski school,
  so everyone heading home cut through it). 42% → under 0.5%. "Turning around at the door" was mostly restroom stops (30% of fine-dining visits).
- **`17-base-snow` flake fixed (it failed ~40% first try on main too):** on busy first days five or more priority-4/5 notes (goal, rescue,
  operations, lot full, left early) pushed the bare-base note (4, added late) past `NOTES_SHOWN` into "More about today". Now priority 5.
  Same 12 seeded days: hidden 5/12 → 0/12.
- Walkers may now step one square off the painted area around a building. Big 18-area resort: day time and `computeNetwork` unchanged. Test 123.

### 2026-10-31 · Claude · Widen and shape trails (shipped in 2.67)
- **Phil's decisions:** shape section by section (not one width); charge only new ground; grooming and snowmaking scale with
  width (Medium = the old price, so narrow trails got cheaper and wide ones dearer for existing resorts).
- **Data:** optional `t.ws`: half-widths at evenly spaced stations top to bottom (3–12 of them, `HW_MIN` 1.0 to `HW_MAX` 6.0), blended
  with smoothstep into `s.hw` on each sample (`shapeSamples`). No `ws` means the preset all the way; a shape equal to a preset is stored
  as that preset. `measureWidth` sets `t.hwMax`/`t.hwAvg`. Use `trailHW(t)` (widest) for "near the trail" checks and `sampleHW(t, s)`
  per sample; **never `TRAIL_WIDTHS[t.width].hw` on a built trail any more**. `widthFactor(t)` drives `groomCost(t)`, `gunCount(t)` and crowding.
- **Pricing:** `newGroundArea(samples, trails)` counts half-unit points across the new ribbon not already under any trail (0.1 tolerance;
  without it reapplying the same shape cost $2,000). × `GRADE_AREA` (135/unit², about the presets' rate). Plus trees, extra bridge deck
  (`BRIDGE_PER_HW`) and extra snow guns if snowmaking is on. **Edit route** now uses the same new-ground grading (it used to re-charge the
  whole trail) and keeps the shape.
- **Tool:** `startShape(t)` → tool `'shape'`, `draft.shaping`, `draft.ws`; edge dots from `syncShapeHandles`, placed in `updateHandles`.
  Open: a `kind: 'shape'` plan `{trail, name, pts, ws}` (one per trail), built by `buildShapePlan`, refused if the route changed.
- **Rollback warning:** a version before 2.67 would try to draw a saved `'shape'` blueprint as a building and fail. Shaped trails themselves
  load fine there (as their preset width). Say so to Phil before any rollback past 2.67.
- Full GitHub Tests run 41218089205 passed on `0318b61` (the first run failed only `81-glades`, whose expected grooming bill used the old flat formula).
- Test 122 (drag on a real dot at 1280×900 and 390×844, pricing, upkeep, save/reload, blueprint built overnight, Edit route pricing).
  `tests/shape-bench.mjs` measures it on the 110-trail resort (Juniper's lot caps it near 1,400 guests): evaluating a shape takes ~7 ms
  (worst 23 ms) per drag update; unshaped, the day is identical to main (same guests, satisfaction, injuries, revenue); grooming there
  rises $40,559 → $43,422/night from the width scaling; shaping 34 trails cost $203,850.
- Phones: the shape card opens compact (`layoutSheet` placing set). Zoomed out, the edge dots crowd a trail; zooming in fixes it.
- `17-base-snow` is flaky on main too (its report note sometimes loses to others); with the same seed main and this branch give identical days.
- No roadmap card covers this, so the roadmap is untouched.

### 2026-10-30 · Claude · Guest areas on any slope (shipped in 2.66.1)
- **Phil's request:** players with base villages built on slopes before 2.65 couldn't paint them. Steep ground no longer
  blocks painting; it shows amber (`HUB_STEEP_MAT`) and **Level steep ground** stays optional. `climbPace(g)` slows walkers
  on `hubWalk` legs uphill: `1 / (1 + 2.3 × grade)` over the next unit (about 60% pace at 30%, 30% at 100%), full pace
  downhill. No new fields. Test 118.
- **Bug found while testing (live since 2.65):** a hungry skier arriving at a lift top inside a guest area (`hubTop`) ran
  `topDecision → seekMeal({k:'top'})`, whose plan re-entered the area and chose "walk to this top": the same spot, every
  step. Loopers piled up from lunch (39 by 11:45) until a 26-lift resort with areas around every lift froze the browser
  (main too). Fix: start the plan from `outside: skipHub`. Test 121 reproduces it on 2.66 (79 decisions in 40 steps).
- **Big resort with 18 areas (8,151 squares, half steep), 5,000 guests:** whole day runs in about 60 s (it never finished
  before); slow climbing changes satisfaction 86 → 86. About 280 "stranded" complaints appear with or without slow climbing,
  so they come from something else: not investigated yet. Worth a look next.

### 2026-10-30 · Claude · Seats and lift lines (shipped in 2.66)
- **Phil's decisions:** seats have no line at all ("skip the line", not a shared waiting area); for lifts, both a check
  before joining a long mid-mountain line and switching from far back in a slow line.
- **Seats:** `outdoorSeat(B, svc)` (decor + seat pool) and `seatTaken` in `joinBuildingQueue`: a full bench, table or
  fire pit sends the guest to the nearest free one within 15 units (fire pits only for warm-ups and après fires), else a
  café/lodge for warm-ups, else they carry on (`restT` set so they rest again in ~15 min). `bldStep` releases old seat lines
  from earlier saves the same way. No new guest or save fields.
- **Lifts:** `lineAhead(L, k)` (`liftWait` uses it), `liftsBeside(L)` (mid lifts: `liftTransferMode` from the bottom; base lifts:
  same base area within `TRANSFER_R`), `shorterLift` (only for waits of 5+ min, only lifts at least 3 min shorter, compares
  `vLift` so terrain from the top still counts; a +2 margin for losing a place) and `hopLine`. Used at trail ends at
  mid-mountain lifts (`endOfTrail`) and every 3 game-minutes in `case 'queue'` (reuses `g.qLook`, a food-line field).
  `today.lineHops` counts switches (not shown to players yet). Test 120.
- **Measured** (`tests/line-probe.mjs`: big Juniper resort with a transit center, ~5,000 guests, 64 seats and 6 fire pits,
  three seeds): seat waits over 5 min 708–855 → 0, annoyed give-ups 126–153 → 0, seat visits −2%, satisfaction unchanged,
  same speed. Long base-lift joins rose 8–22%: the seat change alone does that (guests ski instead of standing in seat lines).
  That resort's mid-mountain lifts never had long lines, so lift switching (13–42 a day there) is proven by test 120,
  not by a big resort.
- **`22-topbar` flake fixed:** random fresh snow adds "+2″" to the weather, and at 900 px the tightest one-row layout then
  fits with only 16 px spare, short of the 24 px a fresh fit wanted, so `fitTopBar` dropped to `tb-low`. The step before
  `tb-low` now accepts a plain fit. Main failed the first try about 1 in 3; 8 of 8 first-try passes after.

### 2026-10-30 · Claude · Guest areas taken over (`claude/guest-areas`)
- Phil handed ChatGPT's `feature/paintable-areas` to Claude; ChatGPT has stopped on it. Leave that branch as is. Its GitHub
  runs were red; locally 115 raced the 0.6 s title fade (fixed with a wait).
- **Walking:** guests used to step cell by cell along one shared BFS tree per destination (single file, on grid lines).
  `walkHub` now keeps only the corners (`hubSees` line-of-sight over painted cells), shifts corners by a per-walk lane,
  bends long legs and stores a pace `sp` in the walk's `then` (no new guest fields; `case 'walk'` multiplies `WALK`).
  Every leg is checked to stay painted; the destination is exact. Test 117.
- **Phil's decisions:** 30% walking limit (`HUB_MAX_GRADE`, same `GR` the game uses), **lifted in 2.66.1** (see the note above);
  `hubLevel` cut-and-fills the area to 30% with a bank up to 6 points outside (capped at 90% or the original slope,
  whichever is steeper; a 3-point bank made 214% cliffs), never moving trail ribbons, lift
  stations (3.5), buildings, lot, road or creek; cost uses `GRADE_COST`. 15 free acres per resort across all guest areas
  (`HUB_FREE_CELLS`), then $5,000/acre; a free allowance instead of a cash gift, so balances and leaderboards are untouched.
  Base-only buildings (`where: 'base'`) may go in an area with a base edge. Test 118.
- **Integration fix:** guests arriving from the lot used to glide straight to a lift or shop up in a base-touching area
  through the trees (273 moves in test 119's day on the old code, 0 now). `viaHub` sends them to the nearest base-edge
  cell (`A.baseCells`) first; `goCar` walks inside the area down to its base edge. Routes to uncommon cells are computed
  lazily by `hubRoute` and cached until the next `computeNetwork`; don't precompute every base cell (hundreds of floods).
- **Audit results:** network checks see areas first; Twin Notch with painted areas at both bases plays normally (no strandings,
  walkers stay inside); trail/lift/building moves rebuild the network only on confirm. Injured skiers out on a trail still
  walk straight down (existing behaviour, not area-related).
- **Rollback warning:** a version before 2.65 loads `kind: 'hub'` areas as learning areas (groomed nightly, beginner
  routing). If 2.65 ever needs rolling back, say so to Phil first.
- Tools: `tests/big-resort.mjs` builds a 26-lift, 110-trail Juniper resort (about 3 minutes; Juniper's lot caps near 576
  spaces); `tests/hub-bench.mjs` compares main, the old branch and this one on it; `tests/hub-walk-probe.mjs` measures walkers.

### 2026-10-30 · ChatGPT · Painted guest areas (2.65 candidate)
- Further preview edits: fences and selected orange outlines now leave gaps across entire trail ribbons, refreshed on every network rebuild (including new/moved trails). A shared spatial mask avoids repeated full-trail searches for each boundary section.
- Bulldoze targets cached individual fence sections and snow gun models. Optional saved `areas[].noFence` stores canonical edge keys; optional `world.noGuns` stores owner/position keys. Both default empty in older saves and participate in existing Undo. Gun effect positions, operating snowmaking, gun counts and expenses are retained; only instanced models are hidden.
- Added 116 for whole-trail gaps, changing crossings, phone hit testing, free one-section removal, hidden model versus running effect/costs, real reload and Undo. Local Three.js geometry, model visibility and route checks pass; Chromium remains unavailable locally. Full GitHub run is required and Phil will report the result.
- Phil’s preview revisions: preserve ground/snow/trees; remove the filled tint in drafts and built areas; `areas[].fenced` is optional and defaults off. The area card toggles the fence independently of routing. Starting a new paint stroke inside an existing area edits it automatically. Partly blocked successful strokes no longer spam warnings; disconnected patches remain invalid.
- Paint strokes now draw once per pointer sample and keep only draft-cell undo history, avoiding whole-resort snapshots for each draft stroke. Added 115 to exercise actual mouse/touch canvas painting at 390×844 and desktop; expanded 114 for unchanged terrain/trees, extending areas and saved fence switches.
- Prior GitHub run 41098821006: scenario 113 passed; 32-old-saves passed all 48 fixtures. Full run failed in the extracted `tests/express-routing.mjs` setup because new hub dependencies were absent. Updated that setup to load the real hub functions/constants; it now passes locally. Updated full suite still required.
- Local Three.js geometry checks pass for outline-only drafts, extending existing areas and fences on/off. No 2.65 crash records were found during this investigation; the exact wording of any remaining player-visible errors is still needed if they persist. Browser execution remains unavailable locally.
- New branch from current main, ignoring `feature/paintable-guest-hubs-preview`. `kind: 'hub'` areas use the real terrain brush, connected-cell validation, free launch pricing (`HUB_CELL_COST`), rename/edit, per-stroke Undo/Clear, selection outlines and an optional saved boundary fence (off by default).
- `computeNetwork` caches each area’s endpoints, buildings and cell-parent walking routes. Hub reachability/return propagation covers trail/lift chains and base-touching areas. Guests use existing `then`/`resume` fields for serializable walking, with no added per-guest fields. Food routing includes areas; Twin Notch’s base/crossing rules remain in use.
- Area snowmaking uses `gunCount`/`snowmakingCost`, adds ground snow like base guns, and joins the existing snowmaking expense accumulator/report. Saved optional `areas[].sm`; older saves need no migration. Expanding an equipped area charges for additional equipment.
- Added 113 (mid/summit/base transfers, cost/report, reload) and 114 (390×844 and desktop cards, free paint, rename/edit, equipment, visit guard). Optional `SHOTS=1` captures real rendered day/night views in `/tmp/painted-area-shots`.
- Local JavaScript syntax and focused extracted-game-function checks passed (network chains, route values, connected paths, area snowmaking, and food reached via an upper lift). Browser scenarios including `32-old-saves` could not start: Chromium is absent and its download failed. Full GitHub suite is required; phone/desktop visual QA remains pending. Pause for Phil’s test result after pushing; do not merge.

### 2026-10-29 · Claude · Tidied this file
- Phil asked for a tidy-up: the notes had grown to about 600 lines of release logs. I removed the notes for
  shipped work (2.47–2.62.6) and moved what still matters into Current status, Known issues and Decisions and
  lessons. Nothing that's still open was dropped. The full notes are in git history before this commit.
- Corrected the `index.html` size (about 18,000 lines) here and in `CLAUDE.md`.

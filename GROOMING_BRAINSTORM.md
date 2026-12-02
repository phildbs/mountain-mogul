# Grooming fleet: brainstorm (Dec 2, 2026)

**Phil's decisions (Dec 2):** a hard switch, so grooming needs your own garage and groomers. Current resorts get a one-time
free garage and groomers, plus a grace week. Players see the groomers: they come out on their own as each trail's lifts
close, with no extra overnight stretch. Grooming affects both money and guests (how happy they are, and injuries). A
garage goes anywhere its groomers can reach the trail network. All three sizes in every style in the first release
(Phil said three styles; the game has four with Retro, so twelve models). No shifts: the work done is however much the groomers manage in the time left before morning.

Design sketch by Claude after reading the grooming, snow, patrol and day-end code. Nothing is built. Numbers marked
*first guess* get tuned in a test resort before release.

## Why
- Grooming today is a switch per trail and a flat nightly bill (`groomCost` = length × `GROOM_PER_UNIT` 4 × `widthFactor`,
  paid in `finishNight`). There are no machines, no limit and no choices.
- Live data (resorts saved in the 14 days to Dec 2, 1,084 of them): 95% of trails are groomed (12,183 of 12,801), and only
  113 resorts leave any trail ungroomed. Nightly bill: median $1,900, top quarter $5,000, top tenth $8,600. Trails per
  resort: median 5, top quarter 14, top tenth 31, top 1% about 90.
- Grooming barely changes a day. `surfacePref` gives groomed snow 1.5 for beginners and 0.8 for others. Moguls only come
  from days since snow (`sinceSnow >= 2`), not from skiers.
- Players asked: "Add pumphouses and garages for groomers" (Oct 27), and cat skiing (Nov 5).

## The idea in one line
A **garage** holds **groomers**. Every night, while trails are closed, the groomers drive out from it and groom as much as
their hours allow, in your order of priority. You see them working with their lights on. What they don't reach is left
ungroomed and turns to moguls and ice, which guests notice.

## 1. Garage and groomers
- **Garage** (`BTYPES.garage`, a new building type): three sizes with 2, 4 and 8 bays. *First guess:* $120k, $200k and
  $340k, upkeep like other service buildings. All three sizes in all four themes (twelve models).
- **Groomers** are bought on the garage's card, one per bay. *First guess:* $180k each. They're saved on the garage
  (`B.cats: n`), so a garage keeps working with any number up to its bays.
- **Reach:** a garage's door must be within a short distance of a trail (like a ski patrol hut's snow apron). Groomers
  travel the trails both ways (uphill too), plus short hops where trails touch, cross or meet at a lift station. They
  don't use roads or lifts. While placing a garage the card says "Reaches 22 of 26 trails" and the map shows which trails
  it can't reach. A pod cut off by a road or creek needs its own garage.
- **Crew:** a driver per groomer, paid for the hours worked, shown with payroll. No shifts (Phil).

## 2. The night
- **The work:** no shifts (Phil). Each trail can be groomed from when it closes until morning (*first guess* 6 am), and
  the groomers' time goes to the trails in order: the drive there and back, then each trail's area (length ×
  `widthFactor`, the same measure as today's cost). More groomers, or trails closing earlier, means more gets done. *First guess:*
  a groomer grooms about 60 units of that an hour, so one covers about the median resort and the top tenth needs 4 to 5.
- **Order of priority** (Manage › Grooming): beginner first, then busiest yesterday, then the rest. Each trail's switch
  stays: off means never groomed. Learning areas and terrain parks count against capacity too (park shaping already sits
  in the grooming bill).
- **Night skiing eats the shift:** a trail can only be groomed once it closes. Trails lit until 9 pm get the late slot or
  none. Trails closed for the day can be groomed while the rest are open.
- **Running cost:** fuel per hour driven plus the drivers. *First guess:* about $1,000 a groomer-night all in, so a
  typical resort's nightly cost stays near today's. Owning the fleet is the new cost.
- **Report:** a Grooming line ("4 groomers, 22 of 26 trails, 31 hours, $3,900"), with the trails missed and why: not
  reached, out of hours, or still open at night.

## 3. What guests notice (Phil: both money and guests)
- **Moguls from skiing, not only from days:** an ungroomed trail builds moguls from the runs skied on it, so busy ungroomed
  blues turn bumpy within a day. Grooming resets it.
- **Beginners and intermediates on moguls or ice:** lower satisfaction, and a higher chance of a fall (the existing injury
  rolls). Ice left ungroomed after a freeze is the worst.
- **Fresh corduroy:** a small satisfaction lift in the morning and thoughts like "Perfect corduroy first thing!"
- **Powder nights become a choice:** leave the new snow for experts, or groom it for the beginners.
- Later: corduroy wearing off busy trails through the afternoon.

## 4. Seeing them at night (Phil: a must)
- **As soon as the lifts close** (Phil): groomers leave the garage on their own and work the trails that have closed, with
  headlights, an amber beacon and a soft light on the snow, while the last guests ski down, head to après or go home.
  With night skiing they work the day trails while guests ski the lit ones, and the lit trails once they close.
- **No extra overnight stretch** (Phil): the day ends as now, and the rest of the night's work is worked out when the
  report comes up. Trails a groomer has finished on screen show corduroy straight away.
- **In the morning:** groomed trails show fresh corduroy, and ungroomed ones look bumpy (a mogul texture). Between days
  the groomers are back in the garage.
- **Model:** a classic groomer (red cab, white tracks, front blade, rear tiller with corduroy, beacon, `BM.glow` lights).
  The garage has bay doors that are open while groomers are out.
- **Cost to the frame rate:** at most about 30 groomers, each a few boxes. Low.

## 5. Current resorts (Phil: hard switch, with a one-time garage and groomers)
- **A free grooming fleet, as a voucher rather than cash,** so it can only go on grooming. On first load after the
  update, a card explains the change: "Grooming now needs your own garage and groomers. Here's a free garage with N
  groomers: enough for every trail you have today." N is worked out from the resort's current trails (capped, *first
  guess* at 12). A Place it button starts placing the garage. The free groomers can go in any garage, so a big resort can
  also buy a second one.
- **A grace week (Phil: yes).** Until the free garage is placed, a hired crew grooms as today at today's price,
  for up to 7 game days. Then trails go ungroomed. Many players press Open for the day without reading cards, and a sudden
  field of moguls and injuries would look like a bug. 
- **Placement isn't automatic:** dropping a garage onto 1,000+ resorts risks slopes, roads and lots. The player places it.
- **New resorts:** no voucher. A small garage with one groomer is about $300k of a $2M start. What next? asks for a garage
  once there are 3 trails, and a trail no groomer reaches says so on its card.
- **Saves:** new fields default for older saves (`B.cats`, `state.groomPlan`, the voucher's state `state.fleetGift`).
  Sandbox: free as always. Visits show other players' garages.

## Progress
- **Step 1 done (Dec 2):** `BTYPES.garage` (3 tiers: 2, 4 and 8 bays), `modelGarage`, `modelGarageModern`,
  `modelGarageScandinavian`, `modelGarageRetro`, `modelGroomer`, `garageLayout(tier)` (door positions, apron, office
  `ax`, shared by every style so groomers park the same way), `GROOM_ON` (`?groom=1`) shows it under Services.
  building-preview.html shows it (`?b=garage&t=classic,modern,scandi,retro`) with a groomer in front of each door.

- **Step 2 done (Dec 2):** reach (`groomGroups`: trails joined where samples come within `GROOM_JOIN` 2.5, ends within
  `GROOM_ENDS` 8, or ends within `GROOM_STATION` 6 of the same lift station; memo on `netGen`), `garageExit` (front of
  the apron), `garageReach(B)`, `fleetReach()`, `fleetSize()`, `reachText`. Placement is refused when there are trails
  and none is reached. The garage card (`garageSheet`): groomers − / + overnight (`buyGroomer`, `B.cats`, saved; $180k,
  sells back for half; `B.spent` counts them for salvage) and what it reaches. No opening hours (`planBlds`,
  `assetPlans`), no day staff (`bldStaff`), shut in summer (`SUMMER_SHUT`). Scenario 262. Not yet: roads between a
  garage and a trail aren't checked; the map doesn't highlight trails out of reach.
- **Step 3 done (Dec 2):** `planGrooming(nightUntil)`: groomers (one per bought groomer, up to the bays) work from
  `DAY_CLOSE` to `GROOM_MORNING` (6 am); learning areas first (by the groomer free soonest), then trails that are on, open
  and have snow, in `state.groomOrder` ('easy': by sign then busiest; 'busy': by last day's runs, `state.dayUse.runs`), each
  to the reaching groomer that finishes soonest (driving at `GROOM_SPEED` 600 an hour, straight line × 1.3, plus
  `groomArea` / `GROOM_RATE` 45 an hour). Lit trails wait for `state.groomAfter` (night end, set in `endDay`). Misses:
  'reach', 'time', 'fleet'. `groomNight()` in `finishNight` sets `t.gn` (groomed last night, saved, a `LINK_KEYS` key),
  clears ice on groomed trails and charges `GROOM_HOUR` $140 an hour worked; `updateTrailSnow` reads `groomedNow(t)`.
  Report: `r.groom` and `groomNotes`. Trails list: `groomTonightHtml` (tonight's plan, Groom first: Easiest / Busiest);
  a trail's card: `groomTrailText`. Without `GROOM_ON` nothing changes. Scenario 263.
- **Step 4 done (Dec 2):** `t.bumps` (runs since last groomed, per unit of `groomArea`, saved; `wearTrail` in `runDone`):
  powder turns 'variable' at `BUMP_AT`/2, an ungroomed trail 'moguls' at `BUMP_AT` 4, during the day and next morning
  (`updateTrailSnow`); grooming resets it, 4"+ of snow halves it. `surfRisk(surf, ab)`: moguls ×2 (beginners) / ×1.5
  (intermediates), ice ×2.5 for both. `surfacePref` 'variable': −1 / −0.5 / +0.3. Fresh corduroy before 11 am: +0.8 and
  a thought (15%). `today.bumpy` (runs by ab ≤ 1 on moguls, ice or chop on trails not groomed last night) → `r.bumpy` and
  a report note at 10+. All gated on `GROOM_ON`. Juniper starter, 3 days each: satisfaction 69% all groomed vs 60% all
  missed and bumpy. Scenario 264.
- **Step 5 done (Dec 2):** `planGrooming` now gives each groomer `c.jobs` ({ t or A, e: entry end, passes, from, to,
  leave, arrive, end }), driving from where the last job ended (`c.pos`) to the nearer end of the next trail; passes =
  `widthFactor` × 2 (1–4), across the width, turning back each pass. `drawGroomers()` (in `frame`, after `drawPeople`):
  one clone of `modelGroomer` per groomer (`catGroup`, own `CAT_GLOW` lights and flashing `CAT_BEACON`, a headlight pool
  `CAT_POOL` faded in by `duskK`), parked in front of the doors (past the doors, inside), and from `DAY_CLOSE` on the
  open day following `today.gplan` (planned once, `planGrooming(nightEnd())`) via `catAt(c, T)`. Trail looks
  (`syncTrailLooks`, every 0.5 s): `CORD`, `POWDER_TEX` or `BUMPS_TEX` by surface, and `CORD` once a groomer has finished
  it (`today.gplan.done`). Garage label: "N out grooming", never Closed; left out of the report's Operations list.
  Scenario 265. Not done: groomers drive straight between trails (through trees), and don't avoid skiers.
- **Grooming in the day (Phil, Dec 2):** `dayGroomTick()` (from `simStep` once a game minute while open): a closed trail
  with Groom on that `needsGroom` gets the free groomer that reaches it and can be home before `DAY_CLOSE`; jobs in
  `today.dayGroom.jobs` ({ t, c: { B, i }, e, passes, from, to, leave, arrive, end, back: home trip }), drawn with
  `catAt({ jobs: [j, j.back] })`. Done: `t.gn`, bumps 0, no ice, `updateTrailSnow`, a toast with Reopen. Reopened early:
  called off (`cut`), the groomer turns for home. Paid at `GROOM_HOUR` for the whole trip (`dayCost`), into
  `today.exp.grooming`. Trail card: `dayGroomText`. Report: `r.dayGroom` note. Scenario 266.
- **Step 6 done (Dec 2), 4.32 candidate:** `GROOM_ON` is on by default (`?groom=0` turns it off). Hired crew: `state.hired`
  (default 7, `GROOM_GRACE`) nights while `fleetSize()` is 0 (`hiredOn`, `hiredNight`: the old per-trail price, all
  groomed). Gift for saves from before (no `fleetGift` key in the clock; `hired` and `fleetGift` are only written when
  `GROOM_ON`): `fleetGiftFor()` { tier, cats: ceil(hours / 10) capped at `GIFT_MAX` 12, garage, seen }. `evalBuilding`
  makes the first garage free up to the gift's size (`v.gift`); `commitBuilding` → `useFleetGift` fills it with free
  groomers (`B.free`); the rest come free with the next ones bought; a free one sold goes back to the gift
  (`buyGroomer`); removing a garage returns its free ones (`returnGift`). `maybeFleetCard` (once, `seen`), Trails list
  and report notes for the hired crew, "Place my free garage", What next? advice. Changelog 4.32, guide. Scenario 267.
- **Routes (Phil, Dec 2):** groomers drive along the trails, not through the trees. `groomRoutes()` (memo on the
  `groomGroups` key): points every `ROUTE_STEP` 6 samples along each trail, linked along it, where trails touch or cross,
  between close ends and through lift stations (same rules as reach). `garageSrc(B)` (apron onto the trails beside it),
  `nodeSrc(n)`, `routeFrom(src)` (Dijkstra, cached per start; Float64 distances: Float32 made the start skip itself),
  `routePts`, `alongRoute`, `routeLen`, `jobRoute(job)`. Planning and day jobs time drives by route length / `GROOM_SPEED`
  (no straight-line × 1.3); `catAt` follows the route. Scenario 265 checks every drive stays on or beside the trails.
- **4.32.1 (Phil, Dec 2: "many trails not covered even though base areas and trails connect them"):** one network for
  reach and routes (`groomRoutes`; `groomGroups` is gone; `garageReach` = trails with a finite route from
  `garageSrc`). Joins: snow touching (points closer than their half-widths + `GROOM_JOIN` 0.5 + 1.5 for the spacing),
  each trail's `t.from`/`t.to` (a trail: its nearest point; a lift or top: stations within `TRANSFER_R`), ends within
  `GROOM_STATION` of a station, a trail passing a station, ends within `GROOM_ENDS`, and `places`: everything in the same
  base (`'b' + baseOf`, ends and stations with `isBase`) or the same guest or learning area (`snowPlace`) is joined. A
  garage seeds from points by its apron, stations by it, and its base or area. Six live public resorts (17–40 trails):
  before, two split into groups (one trail's snow overlapped its neighbour's; three base trails by another lift); after,
  all one network, a garage by the main base lift reaches every trail, the gift fleet grooms every trail, build 4–10 ms.

## 6. Releases
- **First release (big):** the garage in 3 sizes, groomers, reach, nightly capacity and order of priority,
  Manage › Grooming, report lines, a map toggle for groomed trails, guest effects (moguls from skiing, falls,
  corduroy), groomers seen working from lift closing, the voucher and grace week, guide, scenarios.
- **Build order:** (1) the twelve garage models and the groomer, in a preview page like `building-preview.html`, for Phil
  to see first; (2) the garage as a building, reach and buying groomers; (3) the night's work, costs and report;
  (4) guest effects; (5) groomers driving on screen; (6) the voucher, grace week and old saves; then the full suite.
- **Later:** winch groomers for black and double-black trails (normal ones can't), grooming half a trail's width,
  corduroy wearing off through the day, breakdowns on old groomers, and groomer skiing tours on terrain with no lift.

## Open questions for Phil
All four answered Dec 2: grace week yes; groomers come out as the lifts close, no overnight stretch; all nine garage
models; no shifts (time left decides). Still open: voucher size (assumed "enough for every trail you have today", capped).

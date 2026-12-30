# Snow tubing: brainstorm and plan (Dec 28, 2026)

**Published Dec 28 as 4.94.0.** What changed from this plan is under "As built". Written by Claude after reading the rink, pool, zip line,
magic carpet and snowmaking code in `index.html`. Numbers marked *first guess* get tuned in a test resort before release.

## The short version
1. **A Tubing hill is one attraction, like the skating rink**, not a new kind of trail. Two taps place it: the top of the
   hill, then the bottom. It comes with its own hut, lanes, run-out and conveyor.
2. **It brings its own visitors.** Families who don't ski drive up just to tube. That's what makes it more than a second rink.
3. **It looks great from above:** bright tubes sliding down groomed lanes, a conveyor carrying people back up, lamps on by dusk.
4. **One release** for the hill, open 10 am to 7 pm. Nights until 9, linked tubes and summer tubing wait for feedback.
5. **In the main game at publish, but not in First Tracks**, so it can't change anyone's season score.

**Phil's answers (Dec 28):** yes to visitors who come only to tube. One attraction with 2 to 8 lanes, not built in pieces, but it
has to **show how many lanes fit** on the ground. Close at 7 pm to start.

**Preview:** `tubing-preview.html` shows the hill at 2 to 8 lanes, the four huts, day and dusk, and choosing a spot with the number
of lanes that fit. In the game, `?tubeDemo=1` opens a starter resort with a busy hill and never saves.

## As built (Dec 28)
- **Tube colours:** mixed, one of seven single colours, blue and yellow, pastels, or your own, free on its card (`TUBE_SETS`, `DECOR_PICKS.tubing`).
- **Not in First Tracks** (Phil): `tubeOk` hides it from the menu and refuses it in a season entry until that season is over. So the
  release no longer has to wait for January 1.
- **How many lanes fit** is worked out strip by strip from the real ground (`evalTubing`). A built hill keeps the digging limits its preview
  showed (`tub.wall`), because shaping it evens out the ground beside it.
- **5.7 (Dec 30, forum thread 78):** 230 ft is the shortest and 40 ft the most earth (`TUBE_LEN`, `TUBE_DIG`); ground under 8% is built up into a mound
  (`mound`); what stands beside a hill keeps its ground (`tubeBeside`), and a bank over `TUBE_BANK` right against it is refused. `findTubeFits`
  looks for places that fit, a slice each frame, and shows up to 16 in green. The rules further down are the original plan.
- **Costs:** a building's $600 crew is part of the "cost a day" below, so its own upkeep is $15 plus $150 a lane.
- **Tubers** (`tuberDemand`): 72 on a fine Saturday for two lanes, about 1.7 times as many for twice the lanes, 40% of that midweek. In a
  14-day test at a starter resort with plenty of parking, a 4-lane hill made about $1,300 a day and an 8-lane one about $2,200. With the lot already
  full most days, 4 lanes made about $300 and took no skiers (215 a day with it, 218 without).

## Is it worth building?
**Direct demand is thin.** One player asked for tubing in the Feedback box (Dec 9, naming Gunstock and Loon). Forum thread 46
asks for a bobsled track (2 votes), and Phil's reply there says a tubing hill is on the list. Two others asked for a
mountain coaster.

**Use of similar things is good.** Of 242 resorts saved online in the last 4 days with 5 or more buildings (First Tracks
entries left out):

| Has | Resorts |
|---|---|
| Ski school | 216 (89%) |
| Magic carpet | 143 (59%) |
| Indoor pool or water park | 73 (30%) |
| Skating rink | 66 (27%) |
| Bike trails | 55 (23%) |
| Zip line | 21 (9%) |

The rink is 12 days old and already in about a quarter of them. The zip line, which needs a lift top and a base tower lined
up just right, is in 9%. So tubing should be as easy to place as the rink.

## How real tubing hills work

| | Real life | In the game |
|---|---|---|
| Lane | [500 ft long with 40 ft of drop](https://summitatsnoqualmie.com/snow-tubing) up to [1,100 ft with 100 ft, over half of it run-out](https://www.snowtrails.com/go-tubing/quick-details) | 330–590 ft of hill, plus a run-out |
| Way back up | Usually a conveyor | A magic carpet: ours already goes up to 590 ft |
| Ticket | About two hours: [$34](https://www.donnerskiranch.com/test), [$24–$42](https://www.skilouise.com/?p=2487) | $30, editable |
| Rides | [About 10–12 a session; one park sells 125 tickets an hour and holds 250](https://www.saminfo.com/archives/2010-2017/2018/may-2018/life-in-the-fast-lane) | About 12 people a lane |
| Design | [Lanes nobody can switch out of, and plenty of run-out](https://www.saminfo.com/archives/2010-2017/2015/september-2015/totally-tubular) | Snow walls between lanes; run-out always included |

A real park packs in about 22 a lane (a tube every 30 seconds, five or six rides each an hour). Phil found that too crowded to look
at, so it's 12: a tube a minute or so.

**There's room on the mountains.** I tested every spot on the base ground of five mountains for a strip four squares wide with
a natural 8–22% slope and a nearly flat finish. Out of the box every one has hundreds: Raven Peak has the fewest (322), Juniper
Ridge the most. That didn't count parking lots or things players have built, so a busy base will have far fewer.

## What the player sees
**Placing it.** Build › Leisure › Tubing hill. Tap the top, then the bottom, like a zip line. The preview shows lanes, hut,
conveyor and run-out in green or red, with plain reasons:
- "Too steep for tubing. Try a gentler slope."
- "No room to slow down at the bottom. Move it up a little."
- "A trail crosses here."

**How many lanes fit (Phil's ask).** Once the top and bottom are tapped, the game checks the ground either side of that line, one
lane's width at a time, until something stops it. The hill then says **"Up to 5 lanes fit here"**.
- On the ground: the lanes you've chosen are solid blue, spare ones that would also fit are pale blue, and the first strip that
  won't fit on each side is red, with its reason: "The creek is in the way", "The ground drops away", "A trail crosses here".
- On the card: eight small squares, filled for chosen, outlined for spare, striped for no room. + stops at the most that fit.
- Trees don't use up lanes. They're cleared, and the card counts them and adds the cost.
- The hill slides sideways to make the most of the space, and the conveyor (two lanes' width) goes on the roomier side.
- **After it's built,** the card shows the same squares, so you can see whether there's room to add lanes. Moving a building
  out of the way can free some up.
- The least it needs is 2 lanes and the conveyor. Less than that: "No room for a tubing hill here", with why.

**Rules.** 330–590 ft of hill at an 8–22% average slope. The bottom must be on base ground so people can walk to it. The ground is
smoothed into an even slope, and the price of that shows before you build.

**Its card:**
```
SNOWBALL EXPRESS                       Open till 7 pm
On the hill                                  31 / 48
In line                                4 · ~3 min
Tubing ticket                       [−] $30 [+]
Lanes                                [−]  4  [+]
Today        134 tubers · 52 came just to tube
Yesterday      $4,020 in · $1,215 costs · +$2,805
```
Lanes change overnight, from 2 to 8. Moving or selling it works like other buildings.

**Watching it.** Tubes in six bright colours, spinning a little, with people sitting in them. They walk a few steps across the
run-out, sit back in their tubes for the ride up the conveyor, and go again. Tap anyone to follow them.

## Who comes
1. **People who come only to tube** (new). They park, tube for 60–90 minutes, maybe get a snack or hot chocolate, and go home. No
   lift ticket. *First guess:* 12 a lane on a good Saturday, about 40% of that midweek; less in rain, bitter cold or at a
   high price. They need parking and count toward the daily guest limit, so a full resort gains less.
2. **Skiers finishing their day.** They already get one chance to skate or swim on the way home. Tubing joins that same
   choice, so a guest does one or the other. Owning both adds some, not double. Families like it most.
3. **Hotel guests,** who tube and walk back to their room.

A resort with no tubing hill rolls no extra dice, so its days come out exactly as before.

## Money (first guess)
Hut $70k, $20k a lane, and the conveyor at today's carpet price (about $74k at 525 ft). Grading and trees are extra.

| Lanes | On the hill at once | Build | Cost a day | Tubers to break even |
|---|---|---|---|---|
| 2 | 24 | $184k | $915 | 31 |
| 4 | 48 | $224k | $1,215 | 41 |
| 6 | 72 | $264k | $1,515 | 51 |
| 8 | 96 | $304k | $1,815 | 61 |

With 120 tubers a day, a 4-lane hill makes about $2,400 and pays for itself in about 94 open days: most of a winter. It
should be a nice earner, never a replacement for skiing.

## Snow
- Winter only, and it needs **8 inches** *(first guess)*. Short of that it stays shut, and the card says why.
- **Snow guns** can be added from its card. T-bars got guns of their own in 4.93, so the hill joins the same queue for water.
- Grooming is part of its daily cost. It doesn't take a groomer from the trails.

## How to build it
**The main choice: a self-contained building, not trails plus a lift.** Real trails and lifts would bring every routing rule with
them: skiers riding the tube conveyor, tubers sent to the summit, lift counts, leaderboards, wind holds. Learning areas and their
carpets already have many special cases. As a building it behaves like the rink, and skiers never see it.

| Piece | Reuse | New work | Size |
|---|---|---|---|
| Two-tap placing | `CHAIN`, `evalChain`, `rideProblems` (zip line) | Slope, run-out and width checks along the whole strip | Medium |
| How many lanes fit | `tubeFit` (built, tested) | The real reasons for each strip: creek, road, trails, buildings, lots, ponds, property line, too much digging | Medium |
| Smoothing the ground | `levelRect` and its undo, cost and saving | A version that levels to a slope, not a flat pad | **Medium, riskiest** |
| Conveyor | `carpetVisual`, `liftLayout` | Drawn by the building; not in `world.lifts` | Small |
| Lanes, walls, hut, lamps | Rink hut and themes, trail snow material | New models | Medium |
| Capacity, line, price, takings | `POOL`, `svcPrice`, `LEISURE`, `rev` (rink) | A `tube` service | Small |
| People on the hill | `skatePos`, which works out where a skater is from the clock | `tubePos`: up, along, down. Needs a lane and turn for each person so tubes never overlap | Medium |
| Tubes | Instanced drawing, like chairs | One extra draw call for every tube at the resort | Small |
| Tubing-only visitors | `eveningGuest`: locals who drive up only for the bar | `tubeSchedule`, `tubeGuest` | Medium |
| Skiers staying on | `maybeLeisure` | One roll shared with the rink | Small |
| Snow and guns | `smLifts` and `L.snow` (4.93) | The same for the hill | Medium |

Laps are drawn from the clock, not simulated ride by ride. Skipping ahead, fast speeds and mid-day saves then keep working, and
a full hill costs next to nothing to run.

**Saves.** A new building type with a few fields (`pts`, `lanes`, `sm`); `prices.tube` defaults to 30. Older saves need nothing. An
old copy of the game opening a newer save is already handled (4.72.1). No database changes.

**What could go wrong**
- *Ground.* Smoothing a 590 ft strip could disturb trails or buildings beside it. Refuse to build when the banks reach one.
- *Parking.* Extra cars could crowd out skiers. Compare test resorts with and without a hill, near the guest limit.
- *Rink income.* It must not collapse when a hill goes up beside it. Measure both together.
- *First Tracks.* Left out of season entries (done).

## Order of work
1. **Models first.** A preview page with the hill at 2, 4 and 8 lanes, all four themes, day and dusk. Phil judges the look
   before any rules are written, as with the rink.
2. **Placing and ground:** two taps, checks, smoothing, move, sell, undo, save.
3. **Guests and money:** both kinds of tubers, price, card, day report.
4. **Snow:** the 8 inches, guns, closed in summer.
5. **Demo:** `?tubeDemo=1`, a starter resort at 2 pm with a busy hill, buttons for dusk, lanes and following a tuber; never saves.
6. **Balance, guide, changelog,** then the full GitHub run.

**Tests.** A new `tubing-hill` scenario: placed on a good slope, refused on bad ones; lanes change price and room; both kinds
of tubers come and pay; parking and the guest limit hold; shut without snow and in summer; no two tubes overlap; save and reload
mid-day; a resort without one plays the same day as before. Rerun rink and pool, zip line, evenings, snowmaking, costs,
`old-saves` and `285-old-resort-files`.

## Later, if players like it
- **Tubing under the lights until 9.** Real hills sell evening sessions. But night crowds were cut in 4.92.1 for being too big, so
  this needs its own look.
- **Families in linked tubes,** two to four together.
- **Glow tubing** as an event, with coloured lamps.
- **Summer tubing** on mats: Ober Mountain and Massanutten both do it.
- **A bobsled track or mountain coaster** (thread 46). The code for placing the hill and moving riders would be a head start.

## Next
Phil looks at the preview. Then steps 2 to 6 above, starting with placing and the ground.

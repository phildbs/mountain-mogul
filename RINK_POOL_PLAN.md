# Ice rink and indoor pool: scoped plan (Dec 16, 2026)

A plan for Phil to approve or change. Nothing is built yet. Written by Claude after reading GPT's "Village life" brief
and the après, building, parking-lot and summer code in `index.html`. Numbers marked *first guess* get tuned in a test
resort before release.

**Why:** Ryan d's forum post "New Lodging" (Dec 16) asked for an ice rink, indoor pool, apartments and staff housing.
Phil's call: no caves. Claude's advice, which Phil asked for: skip apartments (chalets, duplexes and townhomes already
cover them) and staff housing (a number in the bills that nobody sees). Build the rink, then the pool.

**Phil's answers (Dec 16):** sizes from pond to hockey are right. The ice is **free shape**, with ready-made rectangles
and ovals too. Yes to the pool's rain-day draw in summer. Skating $15 and swims $20 to start, **editable** like every
other price. **One release** for both (4.70). **Two pools:** an Indoor pool and an Indoor water park. The skate hut,
pool and water park all come in every theme (Classic, Modern, Scandinavian, Retro).

**Preview of the models:** `village-preview.html` (the models live in `index.html` beside the theme list, used by
nothing in the game yet). It shows the four themes side by side, the ice shapes, day and evening, and skaters going
round.

**One release:** 4.70 Village: ice rink and indoor pool. Each building still works without the other.

---

## 1. Ice rink

### What the player sees
An outdoor rink at the base with low white boards, warm lamps and a small skate hut. From about 2:30 pm, guests walk
over, rent skates at the hut and skate laps: beginners hug the rail and confident skaters cut round the middle.
Afterwards they walk back to their car or hotel. Tap a skater to follow them.

### Any shape: painted freehand, or a ready-made rectangle or oval (Phil's ask)
The rink is two parts: a **skate hut** placed like any building, and a **sheet of ice** beside it.

- **Paint the ice** with a brush, the way a learning area is painted, on a finer grid (half-square cells) so curves
  look smooth. The outline is rounded off and drawn with low boards. Three brush sizes. Undo works.
- **Or pick a shape:** Rectangle or Oval. Drag from one corner to the other, like a parking lot (`lotFromDrag`).
  It snaps to half squares and takes rounded corners. A shape can be painted onto afterwards to change it.
- **Size limits:** from about 2.4 × 1.4 squares (a pond rink, about 20 skaters) to about 7 × 3.5 (hockey size,
  about 120 skaters), counted as area: **5 skaters per square of ice** *(first guess)*. One piece of ice per rink;
  it must touch the hut's gate side.
- **The live preview** while painting or dragging shows capacity, price and grading, with the same green/red ghost as
  lots: "**About 45 skaters at once** · $96,000 · $4,200 grading".
- **The skate hut** comes in every theme, like other buildings. Its door faces the ice, with a gap in the boards (the
  gate) nearest its door. It's placed first; the ice is painted next to it straight after.
- **Change it later,** overnight only: paint more or erase. More ice costs its price and grading. Less ice gives
  nothing back, which keeps it simple.
- **Ground:** the ice must be flat. Each painted patch is levelled once (`levelRect` over its box), and the grading cost
  shows as you paint. Too steep turns red: "Too steep for flat ice here."
- **Cost by area** *(first guess)*: the hut $30k, then $8k per square of ice; upkeep $150 + $40 per square a day.
  A pond rink is about $57k and $285/day; hockey size about $226k and $1,130/day.
- **Saved as:** the hut is a building (`type: 'rink'`); its ice is `B.ice`, a list of painted cells (like an area's
  cells), with the smoothed outline worked out on load. Older saves have no rinks, so they need no defaults.

### When it's open
- **Winter only.** In summer it's shut at closed upkeep (30%), like the pavilion in winter. A summer use (decking,
  roller skating) is left for later.
- **Opens at 2:30 pm**, when `maybeApres` starts.
- **Closes at 7 pm**, or at last call if that's earlier. It's a family venue, so late last calls don't keep kids
  skating till 1 am. Uses `venueClose`.
- **With après off**, it closes an hour after the lifts, so it still earns something.
- **Staff:** a normal building crew in the day, plus evening crew through `apresStaff` (`APRES_CREW.rink = 1`) while
  après is on.

### Rolling entry, not fixed sessions
GPT suggested fixed 25-minute sessions. Its own example has a family give up while waiting for the next start.
Instead:
- **A place opens each time a skater leaves.** Use the existing queue and slots: a `skate` pool with capacity = the
  rink's size.
- **Each skater stays 25 to 45 minutes** *(first guess)*. Beginners stay shorter.
- A long line puts guests off through `estWait`, the same way it does at a bar.

### Who comes
1. **Ordinary après guests.** The rink is one more choice in `maybeApres`. It scores well for families (+3) and poorly
   for big spenders and night owls. Price and walking distance count, the same as the other venues.
2. **Families who were heading home.** Today families are 15 points less likely to stay for après. When a guest fails
   the après draw, an open rink is within reach and it isn't after 6:30 pm, roll **one more time**: 30% for families,
   12% for others *(first guess)*, lowered for a long walk or a high price. Roll once per guest however many rinks
   there are. A success counts as **"Stayed to skate"**.
   - This roll only happens when a rink exists, so resorts without one play exactly as before.
   - Never for guests getting a refund, in a lesson or kids' camp, at an event, or night skiing. They finish what
     they're doing first, through the normal `baseDecision` order.
3. **Hotel guests** skate, then walk back to their hotel instead of their car. The existing return trip covers this.

### Price
One resort-wide price, **Skating (skates included)**, editable under Business › Prices and with − and + on the rink's
card, like every other price. Starts at $15 (range $5 to $60). Uses `svcPrice('skate')`, with `state.prices.skate`
defaulting to 15 for older saves.

### Rink card
```
PINE LIGHTS RINK                     Open till 7 pm
On the ice                               31 / 45
In line                               4 · ~3 min
Skating (skates included)          [−] $15 [+]
Today              54 skaters · 17 stayed to skate
Yesterday               $810 in · $520 costs · +$290
[ Change the ice ] (overnight)
```
"Stayed to skate" means guests who were going home and stayed because of the rink. The après page of the day report
lists the rink with the other venues (`today.apres.byB`), plus one new line: "17 guests stayed to skate".

### Art
- White boards, pale blue-white ice, lamps on the corners, and a timber hut with a SKATES sign.
- The hut uses the building themes. The ice and boards keep one look, like trucks.
- **Skating:** a guest on the ice follows a rounded loop just inside the boards. The loop is set back further from the
  rail for better skaters. They glide with a slight sway, with no new character model.
- **Closed:** gate shut and lamps off.
- **Ice marks:** a faint scuffed texture (in the preview); later it could build up as the day goes on.
- Night lighting comes from the existing glow-light system.

### Not in this release
Fixed sessions, hockey or lantern nights, summer use, a second gate, joint passes, a warm drink after skating, and
holes in the ice (an island in the middle is painted as solid ice).

### Tests (new scenarios plus the existing ones)
- **New "ice-rink":**
  - Paint a freehand rink, and drag out a rectangle and an oval: check capacity, cost and grading.
  - Steep ground is refused, and ice must touch the hut.
  - Paint more and erase overnight; the price can be changed on the card and under Prices.
  - Families stay to skate and the count shows on the card.
  - The rink is full, guests queue, and places open as skaters leave.
  - It shuts at 7 pm with a late last call, and an hour after the lifts with après off.
  - Hotel guests return to the hotel, and nobody skates in summer.
  - Save and reload partway through.
- **Unchanged:** a resort with no rink gets no extra random rolls, so its day comes out the same.
- **Existing to rerun:**
  - 52 and 192 (evenings)
  - 64 and 302 (skipping ahead)
  - 117–119 and 270 (walking)
  - 156 and 236 (costs)
  - 215 (following a guest)
  - old-saves and 285
- **Tier:** a feature, so the full GitHub run.

---

## 2. Indoor pool and water park

### What the player sees
A glass pool hall behind a themed entrance: a wall of turquoise glass on the front, a sawtooth roof of snowy slopes
with skylight strips, and towels drying by the door. Two sizes, chosen in the build menu like lodges:

| Size | Look | Swimmers | Build *(first guess)* | Upkeep a day |
|---|---|---:|---:|---:|
| Indoor pool | Glass hall, outdoor hot tub on the deck | 40 | $240k | $1,000 |
| Indoor water park | Bigger hall, slide tower with three tube slides, a splash pool outside | 110 | $650k | $2,600 |

- Every theme: the entrance wing, wall colour, window frames and roof follow Classic, Modern, Scandinavian or Retro
  (Retro gets an A-frame entrance and orange, mustard and teal slides).
- Placed like any base building, with the usual pad, rotation and grading.
- The water park pulls a bit harder: families and kids score it higher, and it adds more to the rain-day draw.

### When it's open
- **All year.** It's the one building that changes how a bad day plays in both seasons.
- **Open 11 am until an hour after the lifts close.** With après on, it stays open until 7 pm at the latest.
- **Rolling entry,** like the rink: each swimmer stays 40 to 60 minutes, and a place opens when they leave.

### Who swims
It doesn't invent extra guests. It gives guests who are already here something better to do:
- **Winter: a guest about to call it a day** (cold, tired, sore, or a family with a worn-out first-timer), on a day
  that's rain, freezing rain, high winds, heavy snow or bitter cold. They may swim instead of going home.
  - *First guess:* 25% on a bad day, 8% on a fair one, plus a little for families.
  - Lowered for price and a long walk.
- **Hotel guests** who would take a nap in their room may swim instead. Naps stay free and still happen.
- **Summer:**
  - Sightseers back from the ride, and bikers after their last lap, are offered a swim before they go home.
  - It never interrupts a ride, a concert or a booked event.
- **One big activity a day:** a guest who skated doesn't also swim, and the other way round.
- **A rain-day draw in summer (Phil: yes).** Rain cuts summer guests to half today (`WX.rain.demand = 0.5`). An open
  pool softens that to about 0.6, a water park to about 0.65 *(first guess)*, the way a zip line adds 8% to summer
  demand. Only on wet days, and only while the pool is open.

### Price and card
- **Swim pass:** one resort-wide price, editable under Business › Prices and on the card. Starts at $20 (range $5
  to $80); the water park charges the same pass.
- **Card:** swimmers now, line, price, today's swims, "swam instead of leaving early", and yesterday's in, costs and
  net.
- **Break-even:** with these numbers the pool needs about 80 swims a day and the water park about 160 before the
  crew and upkeep are covered.
  - The card shows yesterday's result so players can judge it.
  - The pool can be closed for the season like other buildings, at 30% upkeep.

### Not in this release
Hotel swim packages, a smaller hotel bathhouse, a spa or hot tubs, a pool and rink joint pass, and evening swims past
7 pm.

### Tests
- **New "indoor-pool":**
  - A rainy winter day versus a clear one, with more swims on the rainy day from the same guests.
  - A summer sightseer swims after the ride, and a biker only after their last lap.
  - A hotel guest still naps or swims.
  - Nobody both skates and swims.
  - When the pool is full they go home as before.
  - Closed for the season.
  - Save and reload.
- **Unchanged:** a resort with no pool behaves the same.
- **Existing to rerun:**
  - 125 and 139 (lodging)
  - 203 (summer events)
  - 306 (weather)
  - 156 and 236 (costs)
  - old-saves and 285
- **Tier:** the full GitHub run.

---

## Still open
- Water park numbers (110 swimmers, $650k) are first guesses; they get tuned in a test resort.
- Whether the slides should be a different colour set per theme beyond Retro.

## Previews when built
- **Rink:** a starter resort in winter, with buttons to jump to 2:30 pm and to follow a family to the rink. Could be a
  `?rinkDemo=1` like `?schoolDemo=1`, or just a test save.
- **Pool:** a summer and a winter day with a weather switch. `?summerDemo=1` already has weather buttons.

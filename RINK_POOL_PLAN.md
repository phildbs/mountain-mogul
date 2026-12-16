# Ice rink and indoor pool: scoped plan (Dec 16, 2026)

A plan for Phil to approve or change. Nothing is built yet. Written by Claude after reading GPT's "Village life" brief
and the après, building, parking-lot and summer code in `index.html`. Numbers marked *first guess* get tuned in a test
resort before release.

**Why:** Ryan d's forum post "New Lodging" (Dec 16) asked for an ice rink, indoor pool, apartments and staff housing.
Phil's call: no caves. Claude's advice, which Phil asked for: skip apartments (chalets, duplexes and townhomes already
cover them) and staff housing (a number in the bills that nobody sees). Build the rink, then the pool.

**Two releases:** 4.70 Ice rink, then 4.71 Indoor pool. Each one stands alone.

---

## 1. Ice rink (4.70)

### What the player sees
An outdoor rink at the base with low white boards, warm lamps and a small skate hut. From about 2:30 pm, guests walk
over, rent skates at the hut and skate laps: beginners hug the rail and confident skaters cut round the middle.
Afterwards they walk back to their car or hotel. Tap a skater to follow them.

### Drawn to any size (Phil's ask)
The rink is **dragged out like a parking lot**, not dropped as a fixed box. `lotFromDrag` already does this for lots:
drag from one corner to the other, and it lines up with the nearest road and snaps to whole steps.

- **Drag a rectangle** on base ground. It snaps to 0.5-square steps and gets rounded corners, so it reads as a rink.
  The long side follows the drag. Lining up with the nearest road or building is optional.
- **Size limits** *(first guess)*: from 2.4 × 1.4 squares (a pond rink, about 20 skaters) to 7 × 3.5 (a big rink,
  about 120 skaters, about the size of a hockey rink).
- **The live preview** while dragging shows capacity, price and grading, using the same green/red ghost as lots:
  "**About 45 skaters at once** · $96,000 · $4,200 grading".
- **The skate hut** sits outside the boards on one long side, and its door is where guests come in. It starts on the
  side nearest the lift plaza or lodges. Tap the hut in the preview, or use a Flip button on touch, to put it on the
  other side.
- **Resize later**, overnight only: drag a corner handle on the selected rink, the same way lot handles work. Growing it
  costs the difference plus grading. Shrinking it gives nothing back, which keeps the rules simple.
- **Ground:** the ice must be flat. It gets one pad levelled with `levelRect`, and the grading cost shows in the
  preview, like any building. On steep ground the preview turns red: "Too steep for flat ice here."
- **Cost scales with area** *(first guess)*: $30k + $8k per square of ice, and upkeep of $150 + $40 per square a day.
  So a small rink is about $57k with about $285/day upkeep, and the largest is about $226k with about $1,130/day.
- **Saved as:** `B.w`, `B.d` (ice size) and `B.hut` (0 or 1, which side). `bspec` reads the size from `B` for rinks
  only, so every other building is untouched. Older saves have no rinks, so they need no defaults.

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
One resort-wide price, **Skating (skates included)**, under Business › Prices and on the rink's card. *First guess:*
$15. Uses `svcPrice('skate')`, with `state.prices.skate` defaulting to 15 for older saves.

### Rink card
```
PINE LIGHTS RINK                     Open till 7 pm
On the ice                               31 / 45
In line                               4 · ~3 min
Skating (skates included)          [−] $15 [+]
Today              54 skaters · 17 stayed to skate
Yesterday               $810 in · $520 costs · +$290
[ Resize ] (overnight)          [ Flip the hut ]
```
"Stayed to skate" means guests who were going home and stayed because of the rink. The après page of the day report
lists the rink with the other venues (`today.apres.byB`), plus one new line: "17 guests stayed to skate".

### Art
- White boards, pale blue-white ice, lamps on the corners, and a timber hut with a SKATES sign.
- The hut uses the building themes. The ice and boards keep one look, like trucks.
- **Skating:** a guest on the ice follows a rounded loop just inside the boards. The loop is set back further from the
  rail for better skaters. They glide with a slight sway, with no new character model.
- **Closed:** gate shut and lamps off.
- **Ice marks:** a faint scuffed texture that builds up as the day goes on.
- Night lighting comes from the existing glow-light system.

### Not in 4.70
Fixed sessions, hockey or lantern nights, summer use, a second gate, joint passes, and a warm drink after skating.

### Tests (new scenarios plus the existing ones)
- **New "ice-rink":**
  - Drag out a small and a large rink, and check capacity, cost and grading.
  - Steep ground is refused.
  - Resize overnight, and the hut flips.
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

## 2. Indoor pool (4.71)

### What the player sees
A building with a blue glass sawtooth roof. In the day the glass glows turquoise, there are wet footprints at the door,
and towels show on a rack when it's busy. It's a **fixed-size building**: one size to start, with Small/Large tiers
later if it earns them.

- *First guess:* $240k to build, 40 swimmers, $1,000 a day upkeep (heating included).
- Placed like any base building, with the usual pad, rotation and grading.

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
- **Phil's call: a small rain-day draw in summer.** Rain cuts summer guests to half today (`WX.rain.demand = 0.5`). An
  open pool could soften that to about 0.6, the way a zip line adds 8% to summer demand. That *does* bring a few
  more people on wet days, which GPT's brief warned against. Claude thinks it's fair, since a real resort pool is a
  rainy-day draw, but it's off by default in this plan until Phil says yes.

### Price and card
- **Swim pass:** one resort-wide price. *First guess:* $20.
- **Card:** swimmers now, line, price, today's swims, "swam instead of leaving early", and yesterday's in, costs and
  net.
- **Break-even:** with these numbers it needs about 70 swims a day before the crew and upkeep are covered.
  - The card shows yesterday's result so players can judge it.
  - The pool can be closed for the season like other buildings, at 30% upkeep.

### Not in 4.71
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

## Questions for Phil
1. **Rink size range:** pond rink (about 20) up to hockey size (about 120). Is that the right spread, or should it be
   bigger or smaller?
2. **Free-form shapes:** should the rink only be rectangle or oval, or paintable in any shape like a learning area?
   Claude recommends a dragged rectangle: it's clearer on a phone, simpler for skaters' laps, and the same gesture
   as parking.
3. **Pool rain draw in summer:** yes or no? (See above.)
4. **Prices:** skating $15, swim $20. Do those sound right?

## Previews when built
- **Rink:** a starter resort in winter, with buttons to jump to 2:30 pm and to follow a family to the rink. Could be a
  `?rinkDemo=1` like `?schoolDemo=1`, or just a test save.
- **Pool:** a summer and a winter day with a weather switch. `?summerDemo=1` already has weather buttons.

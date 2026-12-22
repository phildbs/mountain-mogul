# Realistic snowmaking: brainstorm (Dec 22, 2026)

> **Built, Dec 22, 2026, as one release (4.85.0), not the four below.** First Tracks entries keep the old snowmaking until
> that season closes; later seasons need `rules: 2`. Changed from the plan: compressors are their own building, not part of
> a pumphouse; the pumphouse grows with its pumps instead of coming in sizes; a creek beside a pond doubles its refill
> instead of a creek pumphouse of its own. Left out: snowmaking by day on closed trails, guns placed by hand, drawn pipes.


Design sketch by Claude for Phil. **Nothing is built.** Numbers marked *first guess* get tuned in a test resort before any
release. It follows the way `GROOMING_BRAINSTORM.md` worked, because grooming made the same jump from a switch to a system.

## The short version
1. **Snow guns work in order, not all at once at half strength.** When water is short, get one trail open, then the next.
   Small job, no new buildings, and the most realistic single change. Do this first.
2. **Pumphouses with pumps you buy,** like groomers in a garage. Pumps set how many guns run at once. Ponds set how many
   nights you can keep going, and they drain and refill.
3. **Colder, drier nights make more snow,** counted in hours. Compressors get you snow on the borderline nights.
4. **Things to see:** hydrants, guns that move between trails, heaps of new snow for the groomers to push out.

Release 1 and 2 are the heart of it. 3 and 4 can wait for feedback.

## What players asked for

| Request | Who | In this plan |
|---|---|---|
| Pumping stations you build, then upgrade with more pumps | Pistenbully600W, forum thread 43 (4 votes) | Release 2 |
| "Pumphouses" | the old roadmap idea, thread 15 (27 votes, planned, now hidden) | Release 2 |
| A pond higher up costs less, as there's less pumping | 2ez, thread 43 | Release 2 |
| A building for compressed air | 2ez, thread 43 | Release 3, as part of the pumphouse |
| 400+ guns at once isn't real; Killington runs about 250 | 2ez; James Rothman already turns guns off to feel realistic | Releases 1 and 2 |
| "You can't run all of the guns at once", "only on certain trails" | Feedback box, Nov 1 and 6 | Release 1 |
| More guns per trail, and guns you can move | 2ez, thread 43 | Release 4 |
| See which trails have snowmaking on the map | Feedback box, Nov 30 | Release 1 (map colours) |

Thread 43 has only a few voices, but the same wish came through the Feedback box on Oct 27, Nov 1, Nov 6 and Dec 17.

## How it works today
- A trail gets guns about every 200 ft (more on wide trails), at $9,000 a gun plus pipe. A full-strength night adds 5
  inches and costs $170 a gun. (`runSnowmaking`, `gunCount`, `smEfficiency`)
- Village water runs 120 guns. Each acre of pond adds 60 guns, for ever, 45% cheaper.
- Short of water, **every gun makes its share**: with water for a third of them, every trail gets a third of the snow.

**Where that isn't realistic:**
- **Ponds never run dry.** By my sums a game gun at full strength uses about 60,000 gallons a night. One acre of pond
  feeding 60 guns is 3.5 million gallons a night: a pond 10 feet deep, emptied every night.
- **Village water is enormous.** 120 guns is roughly 9,000 gallons a minute. For scale, Killington's 2025 plan took one
  pumphouse from [1,800 to 2,500 gallons a minute](https://unofficialnetworks.com/2025/09/18/killington-new-snowguns-2025).
- **Sharing is backwards.** Real crews finish one trail and move on.
- **The weather hardly matters.** In 300 simulated winters per mountain, on Juniper, Maple, Birch and Raven, guns could
  run on 99–100% of nights from Dec 10 to the end of January, and 80–100% before Dec 10.
- **Where water comes from doesn't matter:** a pond at the base feeds the summit for the same price.

**2ez is right about the numbers.** Snapshot of the 4,725 resorts saved in the last 30 days, First Tracks entries left out
(guns are my estimate from trail length, trails only, ignoring width):

| | |
|---|---|
| Resorts with trail snowmaking | 968 (730 of the 1,174 with 8+ trails) |
| Guns each | median 80, top quarter 184, top tenth 307, most 1,026 |
| More than 120 guns / more than 250 | 372 / 151 |
| Have dug a pond themselves | 521, median 4.8 acres in all (water for 288 guns) |
| Trails with guns set to Always | 35% (4,142 of 11,707) |

## Release 1: guns work in order
**The change:** with less water than guns, water goes to trails in turn, each at full strength:
1. trails not yet deep enough to open (plus a few inches to spare), in your order;
2. trails below their Auto target;
3. trails on Always.

Your order: easiest first, busiest first, or lifts' main runs first, the same control as Groom first. A trail can be
bumped to the front. Learning areas and the base count as step 1 while they're bare.

**What it does.** Six identical trails on Juniper Ridge, water for two, 200 simulated winters from Nov 15:

| | First trail opens | Third opens | All six open | Open trail-days by Dec 15 |
|---|---|---|---|---|
| Today (shared) | day 14 | day 14 | day 14 | 89 |
| Trails in order | day 8 | day 15 | day 17 | 99 |
| **Opening depth first, then top up** | **day 8** | **day 12** | **day 15** | **106 (+20%)** |
| Today, 4°F milder | day 24 | day 24 | day 24 | 37 |
| **Opening depth first, 4°F milder** | **day 16** | **day 23** | **day 25** | **52 (+39%)** |

The first trail opens about 6 to 9 days sooner, and the last about a day later. Same water, same cost.

**Also in it:**
- Tonight's plan in Manage › Snow: "Tonight: 120 of 184 guns. Cruiser, Lodge Run, Easy Street. Waiting: Ridgeline, Bowl Out."
- A trail's card says why its guns are idle: waiting its turn, warm, or deep enough.
- Only the guns that ran blow snow on the map (they already follow `smRanTonight`), so big resorts look right at once.
- A Snowmaking map colour: running, waiting, no guns.

**Size:** small. No new save data beyond the order, no new models. The only cost to players: the last
trail opens about a day later.

## Release 2: pumphouses, pumps and ponds that drain
One clear job each:

| Piece | Decides | You improve it by |
|---|---|---|
| **Pumps** | how many guns run at once | buying another pump |
| **Pond** | how many nights you can keep going | digging a bigger one |
| **Height** | what a night costs | putting the water higher up |

- **Pumphouse:** every pond already has one on its bank. Its card gets pumps − / +, like groomers on a garage's card.
  *First guess:* 30 guns a pump, $60k each, room for 2, 4 or 8 pumps as you extend it (three sizes, in every theme).
- **Streams:** a pumphouse can also stand by the creek with no pond. Small but steady, fewer guns when it's very cold.
- **Ponds drain and refill.** You see the water drop, with a "7 nights left" line. Streams, rain and melt fill it back up.
  *First guess:* a pond with its matching pumps lasts about 10 full nights and refills a twentieth a night. A true
  pond would last about one night, which would be miserable, so this is deliberately kinder than life.
  A trail on Auto used 17 full nights of its guns a winter on Juniper, nearly all before January, and 30 when it was
  4°F milder. So a pond that's too small runs low around Christmas, and **the question becomes "do I open more trails now,
  or save water for the January thaw?"** That's the best new decision in the whole plan.
- **Height:** pumping one gun's water up 1,000 ft takes about 20 kW, about $27 a night on a $170 gun. So *first guess* 16%
  more per 1,000 ft the water climbs and nothing extra downhill. A summit pond pays off slowly but truly, as 2ez says.
- **Village water** stays as the easy start, for *first guess* 40 guns in new resorts. A small resort never has to think
  about pumps.
- **Pipes stay automatic.** Any pumphouse feeds every gun. Drawing pipes and joining networks is a lot of tapping, worse on a
  phone, for little fun.

**Current resorts must not lose snow.** As with the free groomers: on first load, every pond's pumphouse gets free
pumps for all the guns it feeds today, village water stays at 120 for that resort, and ponds start full. One card explains it.
What changes for them is only that ponds can run low.

**Size:** the big one, about like the groomers. The three pumphouse sizes in every theme are the largest part.

## Release 3: weather and compressed air
- **Hours, not nights.** Work out how many hours are cold enough between the day's high and the night's low. A quick dip
  gives 3 hours, a cold snap gives 14. "Guns ran 9 hours" is easy to understand.
- **Dry air helps.** Snowmakers go by wet-bulb temperature, which counts humidity:
  [about 27.5°F](https://www.wikipedia.com/wiki/Snowgun) is the usual start. A clear, dry night at 31°F can work; a damp one at
  29°F may not. Take humidity from the day's weather type, so there is no new random draw and everyone in a Season still
  gets the same weather. Players see one word: Poor, Fair, Good or Great snowmaking tonight, in the forecast too.
- **Compressors, in the pumphouse rather than as their own building.** Air matters most when it's barely cold: one maker's
  patent gives [440 cubic feet a minute at 28°F but 190 at 15°F](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7131598).
  So a compressor means more snow on borderline nights and nothing extra on cold ones. Pumps are for cold mountains,
  compressors for mild ones such as Maple and Birch. That's a real choice, not just a second bar to fill.

**Watch out:** this makes snowmaking weaker in early winter unless the numbers are rebalanced. Simulate opening dates on
every mountain before and after.

## Release 4: things to see and move
- **Hydrants** along trails with pipe, in place of permanent guns everywhere.
- **Portable guns:** a pack of sled guns you send to any trail with pipe. They move overnight for free. Cheaper than fixed
  guns on every trail, and it answers 2ez's sleds without placing guns one at a time.
- **Heaps ("whales"):** new machine snow lies in piles until a groomer spreads it. An open trail with heaps skis rough.
  This ties snowmaking to the groomers.
- **Daytime snowmaking** on closed trails on cold days, plumes and all.
- **Fan guns or towers** as a look, per trail.

## What I'd leave out
- **Placing every gun by hand:** a median snowmaking resort has 80. Fun for three guns, a chore after that.
- **Drawing water and air pipes,** as above.
- **Pressure, gallons a minute and nozzle settings.** "Guns at once" and "nights left" say the same in plain words.
- **Cooling towers, power bills by the hour, breakdowns.** More to manage, no better decisions.
- **A hard cap of 250 guns.** Pumps and water should make 400 at once expensive, not forbidden.

## Things to be careful with
- **First Tracks:** the season locks Dec 30 and closes Jan 1. Changing snowmaking before then would change the
  contest part-way through. Release after it closes, or keep the old rules for season entries.
- **35% of trails are on Always.** In plain list order they'd take the water from trails that aren't open yet. Opening
  depth first (Release 1) fixes that; it needs a test.
- **Beginners:** a new resort must work without knowing any of this. Defaults: Auto, easiest first, village water.
- **Scenarios with "no snowmaking"** hide pumphouses too. Shared mountains that come with a free pond get a pumphouse
  with matching pumps.
- **Skipping days** must stop or warn when a pond gets low.
- **Saves:** new fields (pumps, pond level, order, this resort's village water) need defaults for older saves. Run
  `old-saves 285-old-resort-files`.
- **Tests:** scenarios 186, 241 and 259 check today's sharing and pond numbers and will need updating.

## Questions for Phil
1. **Go ahead with Release 1 on its own first?** I'd say yes: small, almost no downside, and it answers half the thread.
2. **Should ponds run low?** I'd say yes, gently. It's what makes pumps and pond size two separate choices. It's also the
   one part some players will grumble about.
3. **Keep village water?** On Nov 6 you wanted ponds optional. I'd keep that, but give new resorts 40 guns, not 120.
4. **Compressors inside the pumphouse, or their own building as 2ez asked?** I'd put them inside.

## How the numbers were made
- Live figures: totals only, from resorts saved Nov 22 to Dec 22.
- Winters: the game's own weather, melt and gun code, run in the test harness. The six trails are copies of one wide
  2,210 ft Juniper run, needing 12 inches to open, Auto to 30, with a 3 inch cushion on the opening step.
- Water: 5 inches over a medium-width gun's 0.77 acres is 0.32 acre-feet of snow, at about 180,000 gallons an acre-foot
  (a common rule of thumb I didn't find a source for), over 12 to 14 hours.
- Pumping: 75 gallons a minute up 1,000 ft at 75% efficiency for 12 hours, at an assumed $0.12 a kWh.

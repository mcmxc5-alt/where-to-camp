# Good Dirt: lead notes

Source of truth for this project. This repository is public: never write names, emails, home locations, trip dates or permit details here.

## Goal
Turn the live "Where to camp" app into Good Dirt: the approved design, with real weather and rules that can be trusted. It shows where to car camp with a dog on a free weekend, and works with no signal.

## Priorities
1. Fix pull request 3's snow gap and the Mountain Palm Springs fee note. **Live. Merged as 46cfdd3 with the owner's approval, which also completed pull request 3.**
2. Build Good Dirt with real weather, keeping offline use and the permit and limits already saved on the phone. **Done.**
3. Tests for fit, weather and road decisions. **Done: `.github/scripts/logic.test.mjs`, run on every pull request.**
4. Private working preview for the owner to try on an iPhone. **Done. The owner tried it and approved it.**
5. Launch, with a way to roll back. **Approved by the owner on 2026-12-27. Includes the canvas landscape and the "Before you go" list.**

## Who owns what
| Work | Owner |
|---|---|
| Everything in this repository, on branch `claude/quirky-planck-pyw5dp` | Lead session |
| Weekly rule check: commits `places.json` straight to `main` on Thursdays | Scheduled task, approved by the owner |
| Good Dirt mockup, pull request 3, safety checks | Earlier sessions, all idle. The lead can't message them. |

## Rules
- Ask the owner first, one yes/no at a time: merging to `main` (this publishes the app), deleting data, spending money, publishing outside the project, security or credentials, and changes to goal, scope or anything users will clearly notice.
- Decide without asking: implementation, order, bug fixes in the plan, tests, docs, branches and commits. Log anything notable below.
- At most 3 workstreams, never two on the same files. Check diffs and run tests before accepting work. After two failures on one problem, rethink.
- Report only milestones, blockers and decisions, in five lines at most. Silence is never a yes.

## Decisions
- The owner approved the plan, with this session as the only lead.
- The owner chose earlier: paved roads count as confirmed without a dated page. Unpaved roads still need an official description from the past 12 months.
- Lead: on paved roads above 2,000 feet, unknown snow means "call first". Below that, snow isn't a concern.
- Lead: Good Dirt keeps the app's address, file names and phone storage keys, so the home screen icon, permit and usual limits carry over.

- Merging from here: GitHub's merge endpoint is refused, so approved merges are a normal, never forced, git push to `main`.
- Lead: a camp counts as fitting only with a full forecast. Otherwise it says "No forecast yet", or "Call first" if a rule also needs a call.
- Lead: rain marks on the 2 weeks tab show only when rain is likely at half the camps or more.
- Lead: "Make these my usual limits" stays, because the current app has it and the mockup didn't.
- Lead: the home screen picture is unchanged.
- Rollback: revert the launch merge on `main`. Phones pick up the old page the next time they open the app with a signal, and saved data uses the same names in both versions.
- Lead: the page itself never scrolls. One box inside it does, and in 2 weeks only the grid moves, so a drag can't slide the header or the bottom bar.
- Lead: tapping a day or a neighbor redraws without moving what was tapped (`keep()` in `index.html`). Notices above it used to push it away.
- The owner picked the Sagebrush colors on 2026-12-27. Colors are variables in the `:root` at the top of `index.html`, plus `const P` for the drawings. Change them there, not with new hex codes in the rules.
- The owner approved the canvas landscape, the smoother redraws and the reorganized camp screen. "Use the flat drawing" at the bottom of This trip turns the canvas off.
- New phone storage keys: `todo` (ticked checklist items) and `flatScene` (the landscape switch).
- Backpack's phone storage keys: `backpack` (gear and settings), `backpackPrevious` (gear before the last import) and `backpackUnreadable` (a copy kept if saved gear can't be read). Plan: `docs/backpack-plan.md`.
- iPhone top blur: iOS 26 and later blur the page under the clock unless the top of the page is a fixed, full-width bar in one solid color. `#top` is that bar, so keep it opaque and unfiltered. Don't add the `black-translucent` status bar style. Background: https://github.com/rexdotsh/ios-pwa-top-blur

## Stage 1: one question per screen (live 2026-12-29, approved by the owner)
The owner's new direction, replacing every earlier layout. Four stages, each needing the owner's OK before the next: 1 trip screen, results and filters. 2 trip plan with packing and shopping lists. 3 map. 4 one-time setup for friends. Publish nothing without the owner's OK.
- Flow: **When are you going?** (dates, nights, longest drive), **Where to go** (best three rows, Show more, one Filters panel), then one place. Say "filters", never "levers".
- Built from the live app. `<script id="logic">` is unchanged, so ranking and safety rules are the same. The canvas landscape, camp signs, 2 weeks grid and limits tray are gone.
- `hills()` draws the small, still picture. Each camp's dot sits at its drive time and lines up with the slider.
- Weather filters use minus and plus buttons, because sliders move by accident when a thumb scrolls past them.
- Filters, nights and drive save themselves under `usual`. New storage key `trip`: arrival day, screen and place. After the trip ends the app asks for dates again. Within 30 minutes it reopens where it was. `flatScene` is no longer used.
- My Gear and the permit are behind one link at the bottom of the first screen until stage 2.
- When nothing works, the app offers the nearest dates with a full forecast and nothing to call about. It never offers to relax a safety rule.
- An earlier layout that was never released (Blend) is on branch `claude/quirky-planck-pyw5dp` at `33d7ad4`: saved plan, packing list, a service worker that updates files as one set. That branch contains, then undoes, pull request 6, so stage 1 was squashed into `main`. To roll back, revert that one commit.

## Stage 2: the trip plan (live 2026-12-29 Pacific, approved by the owner)
- Tapping a place opens one page of parts that open and close: Getting there, What it costs, What to bring, What to buy, Don't forget, then Rules, About this place and Day by day. Only Getting there and Don't forget start open, so the page stays short. "Call before you go" stays above everything.
- The packing list from pull request 6 is absorbed here. Its separate sheet is gone: `backpack.js` hands the plan two lists through `Pack` (`counts`, `bring`, `buy`, `notes`, `move`).
- A missing item carries a `cause`. No item, one that isn't warm enough, one that needs repair or too few go to What to buy. An item with no rating saved is "Look at these first", never a purchase. With no gear saved, everything goes on the bring list.
- `got` (bought) and `done` (packed) are separate marks. Bought gear joins the bring list.
- A new arrival day moves the lists and ticks to it, unless that day already has its own.
- The day of driving home counts for rain and wind.
- Lead: no store prices and no meal plans.
- Owner asked for a calendar that scrolls instead of month arrows. It is always on the first screen, in its own scrolling box, so "Choose another date" is gone. It covers 13 months.

## Stage 3 and the first new places (live 2026-12-30)
- Four places approved by the owner: William Heise, Idyllwild, Jumbo Rocks, Indian Cove. Their monthly temperatures are estimated between four real months, and only show past the 16-day forecast. The weekly check can't read Joshua Tree's alerts, so closures and campfires there say "Ask".
- `booking` on every place, in the normal rule shape. `state`: `required`, `optional`, `first` (first come), `season` (bookable from `bookFrom` to `bookTo`, first come the rest of the year), `bookable` (a booking page exists, nobody says it's required) or `unknown`. `book` is the booking page. "Bookable" must never read as "required", and an unconfirmed answer is "ask", never a yes.
- `yearly` on a closure or fire rule: `{state, from: "MM-DD", to: "MM-DD", text}`. `banned` for fires, `closed` or `part` (some sites only) for closures. It counts even when the rest of the rule isn't confirmed, because it only makes the app more careful.
- Closed with no reopening date: ruled out for trips in the next 14 days, "Call first" for later ones.
- "See all places": no dates, no weather, its own four filters that start open and aren't saved. "Plan a trip here" asks for a date and goes straight to that plan.
- "Sort by" on both lists, asked for by the owner. Storage key `sort`. Unknown costs and forecasts always go last, and "Call first" labels stay whatever the order.
- `map.js` draws the map on the phone. Roads, unpaved ones included, come from OpenStreetMap through Overture Maps, and the credit under the map is required. `make-map.py` in `.github/scripts` rebuilds the data after camps are added. Nothing is sent to a map company, and it's part of the matched offline set. Tapping where pins overlap shows every place under the finger.
- When a rule shows "Ask", its official wording is always shown word for word under Rules, or "No official wording found" (asked for by the owner).
- The weekly check may not touch `booking` or `yearly`. Its instructions don't mention them yet: changing them needs the owner's OK.

- The other 71 researched places: approved by the owner and live 2026-12-30. Official pages were read twice through a page reader; where the readings disagreed, the stricter answer was kept. Rules shared by three or more places are named `auto...`.
- Joshua Tree closures and campfires are all "Ask", because its live alerts can't be read automatically. A booking page listing no closure doesn't confirm a Forest Service camp is open.
- Rules that repeat across three or more places are shared rules named `auto...`, so one update covers them all.

- Bottom bar on every screen (Trip, Places, All places), asked for by the owner, so the trip is one tap away from anywhere. It replaces the "See all places" link, and the trip card no longer sticks to the top.
- `away` is the shortest drive, saved with the other filters. It always stays below the longest drive.
- Map: names are placed once per zoom for the whole map and the finished drawing is moved while a finger is down, so names never jump.

## Stage 4: the one-time setup and the Gear tab (live 2026-12-30, approved by the owner)
- First opening asks three questions, one per screen: starting city, vehicle, dog. Storage key `setup` = `{from, car, dog}`. Until all three are answered nothing else is saved, so leaving midway asks again. A phone that already has saved choices is given San Diego and the Crosstrek without being asked.
- `personal(raw, drives, setup)` returns the list of places with that person's drives, gas mileage and vehicle. The rules are never touched. Tests check that San Diego with a Crosstrek equals places.json exactly.
- `drives.js` holds minutes and miles from 10 more cities, worked out ahead from OpenStreetMap roads by `make-drives.py`, so it works offline. Speeds were fitted to the San Diego drives: on camps left out of the fit, the typical error is 2 to 3%, and the worst were about 40 minutes off (Superstition Mountain, Sawtooth Canyon). Extra time a camp's last stretch takes is added in full, and times round up to 5 minutes. Shown as "About". A new camp needs the script run again; until then it gets a slow guess and a test fails.
- Vehicles: a regular car calls first on every unpaved road, even one the park marks OK for 2WD. A 4x4 still calls first on 4WD roads. No vehicle ever turns "Call first" into a yes. 30 and 20 mpg are assumptions.
- Descriptions that gave the distance from San Diego ("under two hours away") lost that part, since the drive is shown beside them.
- Gear is the fourth tab, asked for by the owner. The campfire permit sits at the top of it. The link at the bottom of Trip now opens the setup answers.

## Map zoom (live 2026-12-30, approved by the owner)
- The map zooms to 32x instead of 8x, asked for by the owner. Highways are drawn from both of their sides in more detail, because the single simplified line showed gaps up close. Closer than 32x the roads and pins would look more exact than they are. map.js is about 100 KB more to download.
- Fixed: a redraw while the map was open (a forecast refresh, for example) put the zoom buttons before the drawing and broke the map.

## Stage 5: the Plan tab (live 2026-12-30, approved by the owner)
- Asked for by the owner. The Plan tab holds one chosen trip. Storage key `plan` = `{id, s}`, where `s` is the arrival day, nights and the filters it was chosen with, so looking at other dates or changing filters never changes the plan. `inPlan(f)` runs `f` with those in place.
- A place's page is for deciding: summary, call first, fire and stove reminders, "Add to my plan", then directions, cost, rules and about. The packing list, shopping list and "Don't forget" are on Plan only. The dog and campfire switches for the plan sit in its packing list.
- "Add to my plan", not "Plan this trip", which sounded like booking in earlier tests, with "This doesn't book anything" under it.
- Adding another place swaps it in and offers Undo. The same place on other dates says "Move my plan to ..." and brings its ticks and lists. Lists and ticks of other places are never moved or deleted.
- The plan clears itself the day after the drive home, or with "Remove from my plan", which also has Undo. The app opens on Plan when there is one, unless it was left less than 30 minutes ago on another screen.
- Bottom bar: Trip, Places, Plan, Gear. "All places" is a switch at the top of Places, and Places opens on it when no date is picked.
- A phone from before this tab: if one place has ticks or a packing list for the current trip, it becomes the plan.

## Free hour (live 2026-12-30, approved by the owner)
The owner gave one hour of free rein on 2026-12-30. Everything is on `free-hour`, on top of `b4c6dcd`. To drop it, delete the branch. `FREE-HOUR.md` is the plain-English tour.
- `sky.js`: sun, moon, four planets and about 1,000 stars, worked out on the phone. Checked against the astronomy-engine library: positions within half a degree, times within 4 minutes. Star data is from d3-celestial (BSD 3-Clause, credit kept at the top of the file); `make-sky.py` rebuilds it.
- "Night sky" is a part on each place's page and in the plan, closed to begin with, with one row in the summary. The chart uses minus and plus buttons, not a slider. All times are Pacific.
- City glow is an estimate from town sizes and distances (`TOWNS` in `sky.js`), always labeled as an estimate. It is a score for ranking, with cut-offs set against known dark and bright places.
- Leave-by time: sunset, minus the drive, minus an hour to set up, rounded down to 15 minutes. It is also a "Don't forget" item, so plans made earlier show one more thing left.
- `extras.js`: backup camps (same trip, not ruled out, no reservation required, a different park when one is close) and the trip as a text message. Miles between camps are straight-line.
- `plan.was` is what the weather and the place looked like when the plan was last looked over. The Plan tab lists what changed since. A plan from before gets one on first view.
- The forecast request now also asks for `cloud_cover_mean`. It could not be tested from here. If Open-Meteo refuses it, the app falls back to the old request, then to the oldest.
- During a trip the plan's chart is for tonight (`skyDay`), and before noon that means the night just ending.
- Asked for by the owner (he picked "tidy columns" from four options): the picture over the drive line stacks the places in columns, one per 15 minutes, so height means how many. The hills are gone.
- Asked for by the owner: the drive line on Trip has a handle at each end (`#away` and `#drive`). Only the handles take a finger, and a tap on the line moves the nearer one. The shortest drive in Filters is the same number.
- Calendar days carry a dot for the new moon and a ring for the full moon.
- Compare (asked for by the owner, 2026-12-31): up to three places side by side. "Compare" beside Sort puts a box on each row, and a place's page has "Add to compare". The list is kept on the phone for a week (`compare`). A tag such as "Shortest" goes only to a place that isn't ruled out, and only when every answer in that row is known (`Extras.best`). A row where every answer is the same is written once.
- New files are in the service worker's list. `extras.test.mjs` runs with the other tests.

## Lock in and print (built on `claude/project-thread-by3n99`, not live until the owner says so)
The owner's spec is `docs/lock-and-print-spec.md`, word for word, and the plan is `docs/lock-and-print-plan.md`.
- The lock is `lock: {at}` inside `plan`, so a plan for another place or other dates never has one and Undo brings it back. Gear, lists, ticks, dog and campfire never touch it. Only a required reservation without its tick stops it, on the last known answer (`lock.js`).
- `plan.was` also keeps the place's answers as they were on the day the rules were checked, so rules going out of date never looks like a change.
- Killing a browser right after a save loses ordinary storage. The plan and ticks are also written to IndexedDB (`plan` in `files`, strict durability), numbered by `planAt`, and the newer copy wins on opening. "Locked in" waits for that write. Save the plan only through `savePlan`.
- The locked colors are on the Plan screen only (`body.locked`). Icons in the bottom bar are drawn inside a box the size of the dark pill, because iPhones cut off SVG drawing that sticks out of its box.
- `print.js` writes a two-page US Letter PDF and the share sheet prints it. `window.print()` did nothing from the owner's home screen (iOS 27.2). Text is measured first, never shrunk or cut, and what doesn't fit is named and goes on an extra page. All 86 places fit, up to 7 nights.
- A ticked call or booking has a note beside it in `todo`: `{id, dates, ...}`. A call's note lists what was asked and the answers then, so later questions show as "New" (`Lock.since`). On other dates a call counts as not made and "Book a site" asks if the reservation matches. Read a job's `done` from `todos(v)`, never from the tick alone.
- Checks that need a browser: `.github/scripts/lock-and-print.browser.js`.

## Open questions
- Cottonwood: are dogs allowed, and is McCain Valley Road okay? Needs a call to BLM, 760-337-4400.
- Arroyo Salado: is the road from S-22 to the camp okay? Needs a call to the park, 760-767-4205.
- San Elijo: a March 2026 park order may ban fires. The app says "Not confirmed" for fire, which is the safe answer.

## Checks
```
node --test .github/scripts/*.test.mjs
node .github/scripts/check-places.mjs
```

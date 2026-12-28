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

6. The Blend layout, picked by the owner on 2026-12-28 after a design review of five layouts. **Built on this branch with the packing list (pull request 6) included. Waiting for the owner to try the private preview. Not live.**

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
- Backpack's phone storage keys: `backpack` (gear and settings), `backpackPrevious` (gear before the last import) and `backpackUnreadable` (a copy kept if saved gear can't be read). `backpackTrips` holds packing lists, and `backpackTripsUnreadable` a copy kept if they can't be read. Plan: `docs/backpack-plan.md`.
- iPhone top blur: iOS 26 and later blur the page under the clock unless the top of the page is a fixed, full-width bar in one solid color. `#top` is that bar, so keep it opaque and unfiltered. Don't add the `black-translucent` status bar style. Background: https://github.com/rexdotsh/ios-pwa-top-blur

### The Blend layout (2026-12-28)
- Three places in the bottom bar. Camps compares camps (Drive, 2 weeks, Compare). My trip is about one planned trip. My stuff is true on every trip (gear, permit, usual limits, about). A new feature goes in one of these three, never as a new button on the first screen.
- The canvas landscape stays, at the top of Camps, 200 px tall (160 on short phones). `H` sets the height and `V` in `Scene` scales the drawing. My trip shows a still of it.
- `trip` is the new phone storage key for the planned trip: camp, dates, its own limits and plan B. The search keeps its own dates and limits. `resume` remembers where you were for 30 minutes. After that, a planned trip opens first, and the camps otherwise.
- Ticks and the packing list move with a trip's dates, unless the new dates already have their own. After the last day the trip says it's over and stops opening first.
- Pages are drawn by `PAGES`, opened with `push()` and closed with `pop()`. Backpack draws into them through `Host`. Only Backpack's `packed()` numbers are read outside its own pages.
- `service-worker.js` saves and serves the files as one matched set. A late update waits for the next opening. Any new file must be added to `FILES`.
- If Open-Meteo refuses the sun and steady wind numbers, the forecast loads without them.
- "Works" replaced "Fits" on screen. Gone from the old layout: the drive limit's line on the landscape, the skyline over the 2 weeks grid, and the short one-limit panel. The moon moved into Weather.
- Rollback: revert the merge. The old version reads the same storage keys and ignores `trip` and `resume`.

## Open questions
- Cottonwood: are dogs allowed, and is McCain Valley Road okay? Needs a call to BLM, 760-337-4400.
- Arroyo Salado: is the road from S-22 to the camp okay? Needs a call to the park, 760-767-4205.
- San Elijo: a March 2026 park order may ban fires. The app says "Not confirmed" for fire, which is the safe answer.

## Checks
```
node --test .github/scripts/*.test.mjs
node .github/scripts/check-places.mjs
```

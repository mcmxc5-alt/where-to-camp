# Lock In and Print Implementation Plan

> **For agentic workers:** use superpowers:executing-plans, in one session. The owner asked for a single thread.

**Goal:** A chosen trip can be locked in, the Plan symbol shows it, and a locked trip prints on two US Letter pages from the iPhone home screen app.

**Architecture:** The lock is one more field on the saved plan, so Undo, changed dates and swapped places handle it without extra rules. Printing builds a PDF on the phone in a new file, `print.js`, and opens the share sheet, where Print is. No libraries.

**Spec:** [lock-and-print-spec.md](lock-and-print-spec.md), word for word. Line numbers below refer to it.

**Status:** the owner approved the plan, the print test from the iPhone home screen and the padlock on 2026-12-31. Lock in and Print are built on the branch.

## Why a PDF
`window.print()` has been reported to do nothing, with no error, in home screen web apps, including early iOS 27. One tester saw it work on 27.3 ([report](https://tips.ojapp.app/en/ios-pwa-window-print-2/), [another app](https://github.com/kylehoehns/benchcard/issues/500)). It also leaves margins and page breaks to the phone, so lines 12 and 15 couldn't be promised. A PDF fixes the page size, and its text is measured before printing. Step A tests both on the owner's phone. If the share sheet fails there, stop and rethink.

## Constraints
- Works offline. No new dependencies. New files go in the service worker's list.
- `places.json` and the ranking and safety rules don't change.
- Nothing merges to `main` without the owner's yes.
- This repository is public: no real trip, gear or home details in tests or pictures.

## Decisions where the spec leaves room
1. "Required" means `bookingState` is `required`, confirmed or not (7 places today). Settled by line 18, which also wants the reason to say the rules are out of date. "Can be booked" isn't required, so it doesn't block.
2. The date beside "Locked in" is the day it was locked.
3. The locked colors are on the Plan screen only: near-white background, near-black text, at least 15:1 contrast. Elsewhere the padlock shows the state.
4. Settled by line 17: changing the number of nights counts as changing the dates. Dog, campfire and packing changes don't unlock.
5. Unticking "Book a site" at a place that requires it doesn't unlock, but the plan says so at the top. So does a place that starts requiring a reservation later.
6. Settled by line 19: Undo after changing or removing a locked trip brings the lock back.
7. Page 1's checklist is "Don't forget". Page 2 is "What to bring", with "Still to get" under it so nothing missing is left off the paper. Things already packed print with a tick.
8. Text is never smaller than 10 point. If page 1 doesn't fit, the app names what won't fit before printing and offers an extra page. The same goes for page 2.
9. Weather prints with the day it was saved. With no forecast it prints the usual weather for the month, labeled so.

## Review focus
- A plan saved by today's app has no lock: it opens unlocked with everything kept.
- A forecast refresh or the weekly check arriving while locked never unlocks.
- The phone won't save: the app says so and doesn't show "Locked in".
- The phone is offline or the forecast is old: it still prints, and the page says how old the forecast is.
- Long packing lists and the longest checklists: measured for all 86 places.
- Names with accents, curly quotes or emoji in items the owner typed: letters print, and anything the font lacks is reported.

## Task A: print test and padlock samples (lines 7, 8, 16)
**Files:** create `print-test/index.html`, `print-test/manifest.json`; modify `service-worker.js`, `.github/scripts/service-worker.test.mjs`.
- [x] Failing test: opening `<scope>/print-test/` isn't answered with the app's own page. Today the service worker answers every address under the app with the app.
- [x] Let `/print-test/` through. The test page has its own name and icon, and doesn't touch the app or its saved data.
- [x] Two buttons: "Share a PDF" (two Letter pages with a border half an inch in, a ruler, 10 and 11 point text) and "Phone's print screen". It shows whether it was opened from the home screen.
- [x] The Plan symbol in the real bottom bar at real size: none, open, closed, plus a button that plays the closing and opening.
- [x] Commit. Publishing the test needs the owner's yes. Wait for the owner's OK on both, then remove the page before the final merge (removed on the branch).

## Task B: lock in and padlock (lines 1 to 10 and 17 to 21)
**Files:** modify `index.html`; create `lock.js`, `.github/scripts/lock.test.mjs`.
**Produces:** `plan.lock = {at: ms}`; `Lock.blocked(booking, start, nights, ticked, rulesAge) -> ""|reason`; `Lock.answers(place, trip, data)`, `Lock.changed(before, now) -> string[]`.
- [x] Failing tests for `blocked`: required and unticked gives a reason; required and ticked, can be booked, first come, ruled out and "Call first" all give "".
- [x] Failing tests for `changed`: each answer (closure, road, dogs, reservations, fire, fee, phone, water) reported once, and rain amounts shifting by a tenth of an inch not reported.
- [x] Failing test, line 18: with rules over 10 days old, a required and unticked place is blocked and the reason says the rules are out of date. Ticked, it isn't blocked.
- [x] `plan.was` also keeps the place's answers. Locking refreshes `was`. The existing "what changed" box shows both kinds of change.
- [x] `readPlan` keeps `lock`. `addPlan` drops it when the place, arrival day or nights differ.
- [x] Button after the lists, the reason under it, "Locked in" with the date at the top, "Unlock this trip" at the bottom.
- [x] Padlock on the Plan symbol with its label: "Plan", "Plan, not locked", "Plan, locked in". Animation under half a second, none with reduced motion.
- [x] Browser checks for lines 1 to 10 at 390 and 320 wide.
- [x] Browser check, line 17: while locked, edit gear, people, packing, shopping, dog, campfire and "Don't forget" ticks, "Book a site" included. The lock and its date don't change.
- [x] Browser check, line 19: open a backup from a locked plan and come back, still locked. Add the backup, unlocked. Undo, the original trip with its original lock date and ticks.
- [x] Browser check, line 20: the lock is in the phone's storage before "Locked in" appears. Close the whole browser right after the tap and reopen it from the same saved data. iPhones may write storage to disk a moment later, which can't be tested here, so force-closing is on the phone checklist. Killing the desktop browser right after the tap did lose the lock, so a second copy goes to IndexedDB with strict durability, and "Locked in" waits for it.
- [x] Browser check, line 21: two quick taps give one lock, one save and one animation, and don't hit whatever appears where the button was. Lock on one day, unlock, lock on the next: the new date shows.
- [x] Commit.

## Task C: print (lines 11 to 17)
**Files:** create `print.js`, `.github/scripts/print.test.mjs`; modify `index.html`, `service-worker.js`.
**Produces:** `Print.layout(trip, printedAt) -> {pages, over: {front, back}, lost}`; `Print.pdf(pages) -> Uint8Array`.
- [x] Failing tests: 612 by 792 points; black, white and gray only; every checklist item present, done or not; both pages carry the printed date and time; exact words "Not known, bring all you need"; blank lines for nearest gas and directions to the highway; `wontFit` names what doesn't fit, and nothing is dropped.
- [x] Unticked calls print in a heavy black box, with the phone number and a line for the answer.
- [x] "Print this trip" shows only when locked. It's built on the tap itself, which is quick enough that the iPhone still opens the share sheet, so a reprint never carries old ticks (line 17). Test: print, tick an item, print again, and the second copy shows the tick.
- [x] Lay out all 86 places with long lists. Render sample PDFs to pictures and look at them. Commit.

## Task D: evidence
- [ ] All tests once. Lines 1 to 21 one at a time. Both pages for Jumbo Rocks (reservation required) and Blair Valley (water unknown). Short phone checklist. Update `LEAD.md`. Wait for the owner's yes to merge.

## Task E: fixes from the inspection (approved by the owner)
- [x] Failing tests first, in `lock.test.mjs` and in the browser parts `reopen`, `move` and `notes`.
- [x] `Lock.answers` and `Lock.changed` cover the yearly rules, road type, permit, toilets, fire rings, food storage, dog in the tent, the catch, entry fee, office and the phone for each rule. `plan.was.asks` keeps the questions, so a new one is reported with its reason.
- [x] `Lock.note` and `Lock.since`: a ticked call covers only the questions and answers that were there when it was ticked.
- [x] Ticks for calls and bookings belong to their dates. The reservation question, and Undo.
- [x] Judgment calls: an answer that goes from "not confirmed" to confirmed as fine doesn't reopen a call, because nothing is left to ask. A question already answered isn't asked again when the forecast goes back and forth.

## Later
Nothing yet.

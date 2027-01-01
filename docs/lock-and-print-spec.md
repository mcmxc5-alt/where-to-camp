# Lock in and print a trip: the owner's spec

Saved word for word on 2026-12-31. The plan built from it is in `lock-and-print-plan.md`.

---

Feature: Lock in and print a trip

Start from the latest main, on a new branch. Save this spec in docs/. Show me a plan and wait for my OK before building.

Why: After the checklists, my trip still feels like a draft. I want it to feel decided, with a paper copy to take. The app should remove the logistics that stop me from going camping, not add more.

LOCK IN
1. The Plan tab has a "Lock in this trip" button.
2. If a reservation is required and "Book a site" isn't ticked, I can't lock in, and the app says why. Nothing else blocks it.
3. Once locked, the background and text colors change, it says "Locked in" with the date, and it's easy to read in sunlight.
4. If weather or place information changes, it stays locked and shows what changed.
5. Changing the dates or the place unlocks it. My ticks stay.
6. I can unlock it myself.

PADLOCK ON THE PLAN SYMBOL (bottom bar)
7. No trip in the plan: no padlock. Trip not locked: small open padlock, outline. Trip locked: small closed padlock, solid.
8. It closes with a brief animation when I lock in, and opens if the trip unlocks for any reason. Skip the animation if my phone is set to reduce motion.
9. Tapping the symbol only opens the Plan tab. It never locks or unlocks.
10. VoiceOver reads the state, such as "Plan, locked in".

PRINT
11. Only a locked trip prints. US Letter, black and white.
12. Page 1, one page only: place, dates, leave-by time, phone numbers, coordinates, water at camp, weather, and every checklist item, done or not. Unanswered "call first" items stand out.
13. Page 2: packing list with boxes to tick by hand.
14. Unknown water prints "Not known, bring all you need". Nearest gas and directions to the highway print as blank lines to fill in.
15. Both pages show the date and time printed. If something won't fit, tell me. Don't shrink the text or cut it silently.
16. Printing works from the app on my iPhone's home screen.

NOT BUILDING
Emergency or evacuation plans, sharing, booking, or finding gas stations and highway directions. If I bring up a new idea during the build, add it to a "Later" list and keep going.

ORDER
A. First, make a small print test I can try from my iPhone's home screen, and show me the padlock at actual iPhone size in all three states. Wait for my OK on both.
B. Build Lock in and the padlock.
C. Build Print.
Commit after each step.

WHEN YOU'RE DONE
Go through lines 1 to 16 one at a time and show me the evidence for each. Show me both printed pages for a place with a required reservation and a place with unknown water. Then give me a short checklist to try on my phone. Don't merge until I say so.

---

Spec additions, saved word for word, added by the owner later on 2026-12-31:

17. Locking fixes only the place and dates. Gear, packing, shopping and checklist ticks stay editable, and changing them never unlocks the trip. I can reprint anytime.
18. If the rules are out of date, a place whose last known answer was "reservation required" still blocks lock-in until "Book a site" is ticked. Say the rules are out of date.
19. Opening a backup place doesn't unlock the trip. Adding it to my plan does. Undo brings back the original trip, still locked.
20. The lock survives force-closing the app right after I lock in.
21. Double-tapping Lock in does nothing extra. Locking again after unlocking shows the new date.

Add tests for 17 to 21, and include them in the line-by-line evidence at the end.

---

Approved by the owner on 2026-12-31 after an inspection of the build. The owner's words: "If I move a trip to new dates it should ask for confirmation that the reservation aligns with the new dates If there is a material change to something ticked as done (line 12) then we should unlock it I think. What do you suggest?" and then, about the proposal below, "send them both".

- Moving to new dates: if "Book a site" was ticked, the app asks "Is your reservation for Jan 11 to 13?" with the new dates. "Yes" keeps the tick. "Not yet" clears it, and where a reservation is required the trip can't be locked in until it's booked. "Call and ask" clears without asking. Undo brings back the old dates and both ticks.
- A material change to something ticked as done: the trip stays locked. The call unticks itself and shows only the new question, marked new. Earlier answers still show as done. The top of the plan says what changed, and the paper prints that question in the black "Call first" band. Material means a new question to ask, or a changed answer on closures, roads, fire, dogs or reservations. Small weather shifts don't count.
- Line 4: every change that matters is shown.

# Backpack phase 3: the packing list for a real camp (plan approved 2026-12-28)

**Status:** My Gear is live. Phase 3 is built and waits for the owner's yes before merging. Differences from this plan: camp facts also record that dogs sleep inside at the Anza-Borrego camps (`dogInside`, from the park's dog page), camp style is `established`, `primitive` or `roadside`, and unreadable lists are copied to `backpackTripsUnreadable`.

**2026-12-28:** The packing list now opens from My trip, and gear from My stuff, in the Blend layout. See LEAD.md.

This repository is public. Never add real gear, dog details, trip dates or personal settings here.

## Context
Backpack will tell you what to bring from your own gear, what's missing and why. The overall plan you approved is in `docs/backpack-plan.md`. This is the detail for phase 3.

- **Phase 1, packing rules:** merged.
- **Phase 2, My Gear:** built, tested and waiting in pull request 5. It isn't in the live app.
- **The gap:** the rules only run on made-up trips. Phase 3 connects them to your camps, dates, weather and gear.

**Your answers**
- You'll try My Gear first. Nothing goes live until you say so.
- Where only campers report a toilet, pack a few wag bags as backup.

## Order of work
1. You try the My Gear preview. I fix what you find in pull request 5.
2. **You say "launch My Gear."** I merge it and check the live app. Approving this plan is not that yes.
3. I restart the branch from the latest main and build phase 3 as its own pull request, with a new private preview.
4. Phase 3 also waits for your yes before it goes live.

## What you'll see
- In a camp's **To do** tab, "Pack for this camp" becomes a button: **Open packing list**. It keeps its own tick box.
- The list uses the camp and dates already chosen in Good Dirt. You set people, dog, campfire, and car or motorcycle. Dog and campfire start from your Good Dirt settings.
- **At the top:** the weather it planned for, labeled as a forecast, an early look or usual temperatures. If weather didn't load, it says so.
- **Bring, Missing, Leave home:** each item has a one-line reason, and amounts show their math. Missing items are marked essential or nice to have.
- Check off, add, remove and change amounts. Removed items can be put back.
- A fire note with the date last checked, the official link, and a reminder to confirm with the agency.
- Your sleep setting and dog's weight, changeable from the list and stored only on your phone.
- From Backpack's main page, you can reopen saved lists.

## Changes to shared files (all in the plan you approved)
| File | Change |
|---|---|
| `places.json` | Add a `site` section to each of the 11 camps: style, water, toilet, fire ring, shade, food storage. Each fact is yes, no or unknown, with its source and date |
| `.github/scripts/check-places.mjs` | Check those facts. A yes or no must name a source. The weekly check may not change them |
| `index.html` | Ask Open-Meteo for UV and steady wind too. Replace the "Pack for this camp" item in `todos()` |

Backpack's own files also change: `backpack.js`, `backpack.css` and `backpack-rules.js`.

## Camp facts
I'll read each official page again before writing a fact. What's on file now:

| Camp | On file now |
|---|---|
| Paso Picacho | Water, flush toilets, fire ring |
| San Elijo | Drinking water, showers. Fire ring to be checked |
| Cottonwood | No running water, vault toilets, fire rings |
| Blair Valley, Arroyo Salado, Culp Valley, Mountain Palm Springs | Vault toilet, reported by campers only |
| Coyote Canyon, Mine Wash, Nude Wash, Quartz Vein | No toilet listed |

- Anything an official page doesn't state stays "Unknown, check before you go", and the list plans for the safer case.
- **New rule from your answer:** where only campers report a toilet, pack 1 wag bag per person for the trip and say it isn't confirmed. It goes in the threshold table.

## How it's built
- **`Trips` in `backpack.js`, no screen code:** turns a Good Dirt camp into the trip that `Backpack.plan()` expects. It reuses `weather()`, `ruleOK()`, `rule()`, `snowNear()` and `Backpack.darkHours()`, so fire and dog rules match the rest of the app.
- **An older saved forecast** has no UV or steady wind. Those count as unknown, never as zero.
- **Saved lists** go under a new name, `backpackTrips`, one per camp and start date. Your checkmarks, added items, removed items and amounts are kept apart from the suggestions, using the rules' fixed ids (`gear:`, `supply:`, `need:`).
- **If the forecast changes,** your edits and checkmarks stay from day one of phase 3. The "What changed" note comes in phase 4.
- **Reading saved data** follows My Gear's safeguards: version number, a kept copy if it can't be read, and a clear message if the phone won't save.

**Left for phase 4:** the "What changed" note, a full no-signal test of saved lists, and final polish.

## Checks
Tests are written first and seen failing.

- **Every camp:** all 11 produce a list with a reason for each item. Any camp without confirmed water calls for carrying it.
- **Your required trips,** now run through real camp data: warm dry desert, freezing mountain night, rain and wind, established campground, dispersed site during a fire ban, with and without a dog, empty gear, no weather.
- **Edits:** a new forecast keeps every checkmark, added item, removed item and amount.
- **Nothing lost:** your gear, limits, permit and checklist ticks are unchanged.
- **Commands:** `node --test .github/scripts/*.test.mjs` (202 pass today) and `node .github/scripts/check-places.mjs`.
- **In a phone-sized browser** at 320, 375 and 390 wide: open a camp, build a list, edit it, reopen the app, and check the existing screens still work.
- **You, on your iPhone:** short steps with the new preview. My checks don't use a real iPhone.

## Undoing it
Reverting the phase 3 merge brings back the old "Pack for this camp" item. Your gear and saved lists stay on your phone.

## What the official pages said on 2026-12-28
These are now in the `site` part of each camp in `places.json`.

| Camp | Fact | Source |
|---|---|---|
| Paso Picacho | "Water faucets a located every few campsites." "Restrooms with flush toilets and pay showers are in the campground." "Each campsite has a picnic table and a fire ring." | [Cuyamaca Rancho](https://www.parks.ca.gov/?page_id=667) |
| San Elijo | The page lists "Drinking Water Available" and "Restrooms / Showers". The campground map says fires are allowed only in campground fire rings | [Park page](https://www.parks.ca.gov/?page_id=662), [campground map](https://www.parks.ca.gov/pages/662/files/SanElijoSBCampMap_11x17_092825_FINAL.pdf) |
| Cottonwood | "There is no cell phone service and no running water." Two double-vault toilets on each side. "Each campsite has a fire ring with a grill attachment" | [BLM](https://www.blm.gov/visit/cottonwood-campground) |
| The 8 Anza-Borrego camps | The page doesn't say whether these camps have water, toilets or fire rings, so all three stay unknown | [Park page](https://www.parks.ca.gov/?page_id=638) |
| Shade and food storage, all camps | No statement found on these pages, so unknown | |

The Anza-Borrego page also bans open fires at Blair Valley, Culp Valley and backcountry sites during extreme heat or fire danger warnings, while allowing portable propane or gas stoves in designated campsites and day-use areas.

# Backpack plan

Approved by the owner. This repository is public: never add real gear, a dog's details, trip dates or personal settings here.

## Context
Good Dirt tells you where to camp. Backpack will tell you what to bring from the gear you own, what you're missing, and why, for one camp and one set of dates. Today nothing in the app knows your gear.

**Decisions**
- Build the rules first. Screens wait until you launch Good Dirt.
- Car and motorcycle trips now. Hike-in waits until the app has hike-in places.
- Only your gear. You still enter how many people are going.
- The app's sleep setting defaults to "Not sure", which plans as a cold sleeper.
- Weight and packed size are optional, with a simple total and no optimizing.
- Backpack replaces the short "Pack for this camp" item in Good Dirt's checklist.

**Not in this version:** hike-in trips, plus everything on your own "not in this version" list.

## Phases: one pull request each, nothing merged without your yes

| Phase | What you get | How you try it on your iPhone |
|---|---|---|
| 1. Rules | Packing rules and automated tests. No change to any screen. | A private page showing the sample trips and the list each one produces |
| **Pause** | Over: Good Dirt launched before phase 1 was finished | |
| 2. My Gear | Add, edit, delete and search gear, "always bring", quick-start checklist, export and import | Private preview, like the Good Dirt one |
| 3. Packing list | Lists for real camps and weather: Bring, Missing, Leave home | Private preview |
| 4. Offline and polish | Saved lists without signal, "what changed" after a new forecast, final checks | Private preview, then your home screen app after you approve launch |

- **First step after approval:** save this plan as `docs/backpack-plan.md`, commit and push it.
- **Branch:** `claude/sweet-hopper-zh4wvm`, which already matches the latest main. I commit and push after every working step, and refresh it from main after each merge.
- **Preview limit:** a preview keeps its data apart from the real app, and may not keep it at all. I'll check this in phase 2. Until launch, enter only a few test items, or export them.

## Changes to shared parts: approving this plan approves these

| Shared part | Change | Phase |
|---|---|---|
| `.github/workflows/check-places.yml` | Also run the Backpack tests | 1 |
| `index.html` | Load Backpack and add one button that opens it | 2 |
| `service-worker.js` | Keep Backpack's files on the phone for use without signal | 2 |
| `places.json` | Add sourced facts to each camp: camp type, water, toilets, fire rings, shade, food storage | 3 |
| `.github/scripts/check-places.mjs` | Check those new facts | 3 |
| `index.html` | Also load UV and steady wind from Open-Meteo | 3 |
| `index.html` | Replace "Pack for this camp" with a button that opens your list | 3 |

Anything beyond this, I'll ask first. If the design with the checklist isn't the one you launch, there's nothing to replace.

## How it's built
- **`backpack-rules.js` (new):** all thresholds sit together at the top, with the rules below. It has no screen code, so the app and the tests use the same file.
- **`backpack.js` and `backpack.css` (new):** the screens, using Good Dirt's existing colors, buttons, slide-up page (`sheet`) and tick boxes.
- **Reused from `index.html`:** `weather()`, `ruleOK()`, `rule()`, `headline()`, `addDays()`, `store` and the chosen camp and dates. A fire or dog rule therefore reads the same everywhere.
- **Darkness:** worked out from the date and location, so it needs no signal.

### Saved data
- Everything stays on your phone under new names: `backpack` (gear and settings) and `backpackTrips` (saved lists). Your limits, permit, forecast and checklist ticks aren't touched.
- The data carries a version number. Before any import or format change, the app keeps the previous copy so it can go back.
- Export makes one backup file you can save to Files. Import shows what's in the file, then asks whether to add to your gear or replace it.
- Deleting the home screen app deletes its data, so the app will remind you to export.
- The project is public, so your gear, dog's weight and trips never go into it. Tests use invented gear.

### Saved lists
- Your checkmarks, added items, removed items and changed amounts are kept apart from the suggestions. A new forecast can't erase them.
- When the forecast changes, a "What changed" note shows old and new, such as "Low went from 41°F to 29°F".
- If a changed forecast affects something you edited, your version stays and the new suggestion appears beside it.

## Thresholds, approved as listed
**Sourced** means I found it published. **My judgment** means no source gave a number, so please look at those most closely.

### Sleep
| Rule | Value | Basis |
|---|---|---|
| Rating types you can record | Comfort, limit, survival (extreme), not sure | Sourced: [NEMO](https://nemoequipment.com/blogs/journal/decoding-sleeping-bag-temperature-ratings) |
| Survival rating | Never counts as warm enough | Sourced: NEMO describes a "serious risk of death from hypothermia" |
| Limit rating, or type not sure | Add 10°F to estimate comfort | My judgment |
| Safety margin below the expected low | Cold or not sure 5°F, average 0°F, warm may go 5°F past comfort | NEMO says to leave a margin but gives no number. The numbers are my judgment |
| Blanket or liner | Counts as 3°F, once | [Bushbuck](https://bushbuck.co.nz/blogs/campfire-chats/sleeping-bag-temperature-ratings-explained) says 2 to 5°C. I use less |
| Bag with no rating | "Can't tell if it's warm enough" | Safer case |
| Pad R-value | Low of 50°F or more: any pad. 32 to 49°F: R 2. 20 to 31°F: R 4. Under 20°F: R 5.5 | Sourced: [REI chart](https://www.rei.com/learn/expert-advice/sleeping-pads.html), rounded to the safer side. I saw it in search results because REI blocked the page itself |

*Example:* the low is 28°F and your bag has a 22°F limit rating. Its comfort is about 32°F, and you'd want 23°F or lower, so it's flagged as not warm enough.

### Water and supplies
| Rule | Value | Basis |
|---|---|---|
| Per person | 1 gallon a day | Sourced: [Anza-Borrego](https://www.parks.ca.gov/?page_id=638) |
| Per person, high of 90°F or more | 2 gallons a day | [Mojave National Preserve](https://www.nps.gov/moja/planyourvisit/safety.htm) says 2 for hikers and cyclists. Using it for camping at 90°F is my judgment |
| Dog | 1 ounce per pound a day | Sourced: [PetMD](https://www.petmd.com/dog/nutrition/evr_dg_the_importance_of_water) |
| Dog, high of 80°F or more | Double | Sources say "more" without a number. My judgment |
| Dog's weight not entered | Assume 60 pounds, and say so | My judgment |
| Days | Nights plus 1 | Counts arrival and departure days |
| Spare | One extra day | My judgment |
| No water or unknown | Carry all of it | Your rule |
| Drinking water confirmed at camp | Carry one day's worth, plus containers | My judgment |
| No toilet or unknown | One wag bag per person per day | My judgment |
| Food | Person-days, and dog-days | No meal planning |

*Example:* 1 person, 2 nights, a 60-pound dog, mild weather, no water. That's 3 days plus 1 spare. You need 4 gallons and the dog needs 1.9, so bring 6 gallons.

### Weather
| Rule | Value | Basis |
|---|---|---|
| Rain gear | Nice to have at 30% chance. Essential at 50%, or 0.25 inch | 50% matches Good Dirt. The rest is my judgment |
| Snow | Any snow: warm waterproof layers, and check chain rules | Matches the app's snow rule |
| Wind: stakes and guy lines | Gusts of 25 mph | My judgment |
| Wind: leave the canopy home | Gusts of 35 mph | Sourced number: [NWS San Diego](https://www.weather.gov/media/sgx/documents/WWA_Criteria.pdf) advisory level for coast and valleys. Applying it to canopies is my judgment |
| Wind: "consider another date" | Gusts of 35 mph coast, 45 desert, 50 mountains | Sourced: NWS San Diego advisory levels |
| Sun protection | UV 3 or more, or UV unknown | Sourced: [EPA](https://www.epa.gov/sunsafety/uv-index-scale-1) |
| Extra shade | UV 8 or more, or a high of 80°F with no confirmed shade | UV sourced: EPA. The 80°F is my judgment |
| Warm layers | Low of 45°F or less | My judgment |
| Hat, gloves, keep water from freezing | Low of 32°F or less | Freezing point |
| Gas canister stove | Warn at 32°F. Bring a backup at 20°F or less | [Reports from users](https://backpackinglight.com/effect_of_cold_on_gas_canisters/), not an official limit |
| Light | A headlamp per person always. A lantern when darkness is 12 hours or more | My judgment |

### Forecast you can't rely on yet
| Situation | What the list does | Basis |
|---|---|---|
| Trip ends more than 7 days out | Plan 5°F colder and label it "Early look" | 7 days matches the app. The 5°F is my judgment |
| Beyond the forecast, or it covers only some nights | Use the camp's usual month, 15°F colder at night and 10°F hotter by day, clearly labeled | My judgment. Culp Valley's usual December low is 44°F, but a camper reported 28°F |
| Weather won't load, no saved copy | Say so, and show no forecast numbers. Usual-month temperatures appear only with that label | Your rule |

### Added while building phase 1, approved 2026-12-28
| Rule | Value | Basis |
|---|---|---|
| Firewood | 1 bundle a night | My judgment |
| Steady wind: "consider another date" | 25 mph coast, 30 desert, 35 mountains | Sourced: the same NWS San Diego table as the gusts |
| Power bank | Nice to have on trips of 2 nights or more | My judgment |
| Dog bedding | Low of 45°F or less, or where dogs must sleep inside | Same number as warm layers |
| Dog coat | Nice to have at a low of 32°F or less | Same number as hat and gloves |

### Added in phase 3
| Rule | Value | Basis |
|---|---|---|
| Toilet that only campers report | 1 wag bag per person for the trip | The owner's choice, 2026-12-28 |
| Snow in the week before the trip | Bring chains and check the road | Good Dirt already asks for a call about the road in this case |
| Stoves, where campfires are confirmed as allowed | Counted as allowed | My judgment. Anywhere else, stove rules are unknown |

### Place rules
- **Campfire:** firewood and fire gear go on the list only if you want a fire and it's confirmed as allowed today. Otherwise it says "Unknown, check before you go", with the official link, phone number and date last checked.
- **Stove:** if stove rules aren't confirmed, bring the stove plus food that needs no cooking.
- **Every trip:** the fire section tells you to confirm with the managing agency.
- **Dog:** a leash of 6 feet or less. At the Anza-Borrego camps, dogs must sleep in the tent or car, so the list includes dog bedding.
- **Food storage:** unknown at every camp so far. The list suggests a closed hard container kept in the car, or a sealed one on a motorcycle.
- **Motorcycle:** items marked large are left home if a smaller one works. The list shows the weight of the water, since 6 gallons is about 50 pounds, and says the app's road ratings are for your car.
- **Weight:** the total says how many items have no weight entered.

## Tests
**Phase 1 trips, all required to pass:** warm dry desert with no water; freezing mountain night; rain and wind; established campground with water and fire rings; dispersed site during a fire ban; with and without a dog; empty gear list; no weather available.

**Also in phase 1:**
- Dates beyond the forecast, and a forecast covering only some nights
- A bag with a survival rating or no rating
- Two people but one bag, and gear that needs repair
- A motorcycle trip
- Every suggestion has a reason, and every amount shows its math
- A site with no water always calls for carrying water

**Phases 2 to 4:**
- Gear survives closing, reopening and updating the app
- Export then import gives back exactly the same gear, and a damaged file changes nothing
- A new forecast keeps every edit and checkmark
- A saved list opens with no signal
- Your existing limits, permit and checklist ticks are unchanged
- All 80 existing tests still pass, plus any that Good Dirt adds

**How I check it:** run `node --test .github/scripts/*.test.mjs` and `node .github/scripts/check-places.mjs`, then use the app in a phone-sized browser. That isn't a real iPhone, so each pull request gives you short steps to try on yours, including a timed check that gear entry takes under 10 minutes.

## Undoing it
Each phase is separate, so one can be undone without the others. Undoing a phase leaves your saved gear on your phone.

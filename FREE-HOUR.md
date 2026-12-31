# The free hour

Started 3:39 PM Pacific on December 30, 2026. Nothing here is live. Your app on your phone is exactly as it was.

## The idea I picked

Good Dirt already answers "where can I go, and is it allowed?" It said nothing about the best part of camping in the desert: the night. So the app now knows the sky. For any place and any date it works out, on the phone and with no signal, when the sun sets, when it gets fully dark, what the moon is doing, which planets are up, and what the stars will look like.

I picked it because it changes what the app is for. Before, it helped you avoid a bad trip. Now it can also help you pick a great one, such as a moonless weekend in Anza-Borrego.

## What changed, and how to see each one

Open the trial copy, answer the three questions, tap "Next weekend", then "Find places", then any place.

1. **Night sky.** Each place has a new "Night sky" row. Tap it. You get a sentence that tells you the answer ("Dark all night, with no moon"), the times, and a round star chart for that camp on your first night. Tap plus and minus to move through the night and the sky turns. "Watch the whole night go by" plays it from dusk to dawn.
2. **The chart is honest.** Open San Elijo, then Blair Valley. The beach shows far fewer stars and a grey horizon because of city lights. A full moon washes the chart out too. Try a date near a ring on the calendar.
3. **Moons on the calendar.** On the Trip screen, a dot marks each new moon (the darkest nights) and a ring marks each full moon.
4. **Darkest sky.** In "Sort by" on either list of places, choose "Darkest sky".
5. **When to leave.** Under "Getting there": "Sunset on Jan 8 is 4:54 PM. Leave San Diego by about 2:00 PM to set up in daylight." It is also a tick box in your plan.
6. **If it's full.** The app used to say "arrive with a backup in mind". Now a row called "If it's full" names two real backups that suit the same trip and don't need a reservation. Tap one to open it.
7. **What changed since you planned.** Add a place to your plan. When you come back days later, a yellow box on the Plan tab tells you if the rain, wind or cold has moved a lot, or if the place now needs a call. You won't see it in the trial unless the forecast changes while you have it.
8. **Send this trip to someone.** At the bottom of the Plan tab. It writes a text with where you'll be, the map link, the ranger's number, and when you'll be home.
9. **Tonight.** Once your trip has started, the chart in your plan shows tonight at the current hour, so you can hold it up at camp with no signal.
10. **Small things.** Sunset and sunrise in "Day by day", which side the sun comes up on, and cloud cover for the first night.

## What stayed the same

Every screen, button and saved thing you had. I had a helper write 272 automatic checks of the old app before I changed anything (setup, dates, filters, map, plan, packing, gear, permit, offline). All 272 still pass, along with the 401 checks the project already had. Your saved gear, plan, ticks and filters carry over.

## How I worked

- I listed ten ideas (below), picked the sky, and built it myself.
- Helpers ran alongside: one built the backups and the message, one built the 272 checks, two tried to break the new parts, one reviewed the code, and two looked at the design with fresh eyes.
- The two breakers found no bugs. The code review found three small ones, now fixed. The design reviews led to about ten changes, mostly cutting things so the screens stay calm.

## The ten ideas, ranked

1. The night sky for every place and date. **Built.** You'd never have asked for it.
2. Name real backup camps. **Built.**
3. Tell you what changed since you planned. **Built.** You'd never have asked for it.
4. When to leave to set up in daylight. **Built.**
5. Send the trip to someone at home. **Built.** You'd never have asked for it.
6. Moon marks on the calendar. **Built.**
7. Tonight's sky once you're at camp. **Built**, in a small way: during your trip the chart in your plan opens on tonight, at the hour it is now.
8. Photos of each place. Not built: I can't check picture rights from here.
9. A new home screen picture in the Sagebrush colors. Dropped: I looked at the current one and it's charming, and it already shows a night sky.
10. Faster first load. Not built: it already opens quickly.

## What I tried and dropped

- A slider to scrub through the night. Earlier tests found sliders get moved by accident while scrolling, so it's plus and minus buttons.
- The backups list inside "Getting there". A fresh-eyes review said it looked bolted on, so it has its own row.
- A paragraph about which way the sun rises. Too wordy, so it's now one small line under Sunrise.
- Showing the sky part open by default. It made the page long, so it starts closed with a one-line answer in the summary.

## What I'm unsure about

- **I couldn't test on a real iPhone**, only on a simulated phone. The chart is the part most likely to look different.
- **Cloud cover is untested against the real weather service**, because this workspace can't reach it. I built it so that if the service refuses the new question, the app quietly asks the old one, and you'd just see "No forecast yet" for clouds.
- **City glow is my estimate, not a measurement.** It comes from how big and how far the cities are. The order looks right (Joshua Tree and Anza-Borrego darkest, the coast brightest), and the app always calls it an estimate. Real measured maps exist and would be better.
- **Sun and moon times are good to a few minutes.** I checked them against a trusted astronomy library: within 4 minutes and half a degree. Hills around a camp can hide the sun earlier.
- **Miles to a backup camp are straight-line**, so the drive is longer. The app says "roughly".
- **A plan you already have will show one more thing to do** ("Leave by about...").
- The star data is free to use with credit, and the credit is in the file.

## The three things I'd do next

1. Try it on your iPhone and fix whatever looks off on the real screen.
2. Replace my city glow estimate with a real measured darkness map.
3. Show the best night for stars across a longer trip, and a "dark places" layer on the map.

## How to open it, keep it, or throw it away

- **Open it:** tap the file "good-dirt-free-hour.html" attached to my message in the project. It's the whole app in one file. It's a trial copy: it won't work with no signal and it starts fresh each time, like a new friend's phone.
- **Keep it:** tell me "keep it". I'll put it up for your review the usual way, and it goes live only after your yes.
- **Throw it away:** tell me "throw it away" and I'll delete the trial files. Nothing was merged, pushed or published, so there's nothing to undo in the live app.

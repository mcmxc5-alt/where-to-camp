// Made-up trips and gear for testing Backpack. Never put anyone's real gear, dog or trip dates here.
const fact = (state, extra) => ({ state, checked: "2026-12-27", link: "https://example.com/camp", phone: "555-555-0100", ...extra });
const mild = { mode: "normal", high: 70, low: 50, gust: 10, wind: 5, rain: 0, wet: 0, snow: 0, uv: 2, typical: { high: 68, low: 48 } };

// `change` can replace top-level fields. Weather, place and rules are merged, so a test names only what matters to it.
export function trip(change = {}) {
  const { weather, place, rules, ...rest } = change;
  return {
    type: "car", people: 1, dog: false, nights: 2, wantFire: false, darkHours: 11, ...rest,
    place: { name: "Sample camp", kind: "desert", style: "established", office: "the ranger office", water: fact("yes"), toilet: fact("yes"), fireRing: fact("yes"), shade: fact("yes"), cell: fact("yes"), foodStorage: fact("unknown"), ...place },
    rules: { fire: fact("allowed"), stove: fact("allowed"), dog: fact("allowed"), ...rules },
    weather: weather === null ? null : { ...mild, ...weather },
  };
}
export const dispersed = { style: "dispersed", water: fact("no"), toilet: fact("no"), fireRing: fact("no"), shade: fact("no"), cell: fact("unknown") };
export const unknownPlace = { water: fact("unknown"), toilet: fact("unknown"), fireRing: fact("unknown"), shade: fact("unknown"), cell: fact("unknown") };

let n = 0;
export const item = (kind, name, details = {}, rest = {}) => ({ id: "g" + ++n, kind, name, category: "other", qty: 1, condition: "ready", always: false, details, ...rest });
export const fullKit = () => [
  item("tent", "Two-person tent"), item("bag", "Summer bag", { ratingF: 40, ratingType: "comfort" }), item("bag", "Winter bag", { ratingF: 0, ratingType: "comfort" }),
  item("pad", "Foam pad", { rValue: 2 }), item("pad", "Insulated pad", { rValue: 6 }), item("stakes", "Stakes and guy lines"), item("canopy", "Pop-up canopy"),
  item("rainJacket", "Rain jacket", { waterproof: true }), item("warmLayer", "Puffy jacket"), item("hatGloves", "Beanie and gloves"), item("sunHat", "Wide-brim hat"), item("sunscreen", "Sunscreen"),
  item("stove", "Two-burner stove", { fuel: "propane" }), item("fuel", "Propane bottle"), item("cookset", "Pots and pans"), item("lighter", "Lighter"),
  item("waterContainer", "Water jug", { capacityGal: 7 }), item("foodBox", "Lidded food bin"), item("headlamp", "Headlamp"), item("lantern", "Lantern"),
  item("firePan", "Metal fire pan"), item("bucket", "Bucket and shovel"), item("map", "Paper map"), item("firstAid", "First aid kit"), item("tireKit", "Tire repair kit"), item("chair", "Camp chair", { size: "large" }),
  item("leash", "Six-foot leash"), item("dogBowl", "Dog bowl"), item("dogBed", "Dog bed"), item("dogWaste", "Dog waste bags"),
];

// The trips the plan promises to cover. The try-it page shows the same ones.
export const SAMPLES = [
  { id: "desert", title: "Warm, dry desert with no water", trip: trip({ place: dispersed, weather: { high: 92, low: 58, uv: 9 } }) },
  { id: "freezing", title: "Freezing mountain night", trip: trip({ place: { kind: "mountain" }, weather: { high: 48, low: 28 }, darkHours: 14 }) },
  { id: "storm", title: "Rain and wind", trip: trip({ place: { kind: "coast" }, weather: { rain: 80, wet: 0.6, gust: 38, wind: 20 } }) },
  { id: "established", title: "Established campground with water and fire rings", trip: trip({ wantFire: true }) },
  { id: "ban", title: "Dispersed site during a fire ban", trip: trip({ wantFire: true, place: dispersed, rules: { fire: fact("banned"), stove: fact("unknown") } }) },
  { id: "dog", title: "With a dog", trip: trip({ dog: true, place: dispersed, rules: { dog: fact("allowed", { insideAtNight: true }) } }), settings: { dogWeightLb: 60 } },
  { id: "noforecast", title: "Weather won't load", trip: trip({ weather: { mode: "none", high: null, low: null, gust: null, wind: null, rain: null, wet: null, snow: null, uv: null } }) },
  { id: "empty", title: "Nothing in My Gear yet", trip: trip({ place: dispersed }), gear: [] },
];
export { fact };

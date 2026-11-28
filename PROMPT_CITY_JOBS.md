# Prompt: "KL Life" — a jobs game inside the KL 3D city

Copy everything below the line into the coding agent.

---

You are continuing **KL 3D**, a 1:1-scale Kuala Lumpur city built in three.js r160 from OpenStreetMap. Your job is to turn it into a game.

The player walks and drives around the real city. They pick up jobs at real places, and each job is a short game of its own. Some jobs stay in 3D (driving); entering a workplace building (hospital, pizza shop, hawker stall...) switches to a **2D mini-game** and then returns to the 3D city. The city around the jobs must be rendered as richly as the browser allows.

## 0. Read first

- **Project:** `C:\Users\user\Documents\KL 3D ASSET\kl3d`. Read `README.md` and `HANDOFF.md`; `HANDOFF.md` describes unfinished race code you will reuse.
- **Run:** `node server.js`, then open http://localhost:8787. Never use `python -m http.server`.
- **Repo:** https://github.com/Pyth66666/malaysia-kuala-lumpur. Code lives on `main`; the live site is `gh-pages`, at https://pyth66666.github.io/malaysia-kuala-lumpur/. `gh-pages` differs from `main` in two ways: its import map loads three from the jsDelivr CDN, and the `data/*.bin` files are force-added there.
- **Coordinates:** metres from KLCC (lat 3.1578, lon 101.7117). x points east, z points south, y is up.
- **Terrain:** `groundAt(x, z)` (also `window.groundAt`) gives the terrain height. A drape pass in `index.html` adds `groundAt` to every vertex of large meshes. Author geometry as "height above local ground".
  - A mesh with a non-zero `position` is lifted as one piece instead.
  - Use `userData.noDrape` to skip draping.
- **Test hooks:** `window.__kl` exposes `{ scene, city, camera, renderer, setView, getState, setNight, teleportTo, toast }`.
- **Existing assets you can reuse:**
  - Landmark models in `landmarks/`.
  - 3D roads in `roads/roads3d.js` and `data/kl_roads.json`. The roads have street names, layers, bridge/tunnel flags and heights.
  - A car physics model in `race/vehicle.js` and a car model in `race/carmodel.js`. Neither has been tested.
- **This machine is slow:**
  - Reading the 250 MB `data/malaysia-singapore-brunei.osm.pbf` with pyosmium takes about 15 minutes, so run it in the background. Run Python with `-I -X utf8`.
  - The browser can drop to about 2 fps, so wait before taking screenshots.
- **Content rules:**
  - Use no real brand names, logos or trademarks. Invent names for the ride-hailing app, the pizza chain, the hospital chain and so on.
  - Real public places (Hospital Kuala Lumpur, Jalan Alor, KL Sentral) may be named, because they are real places, not brands.
  - Keep it family-friendly.

## 1. The game loop

1. The player spawns in the city, at night or by day (the existing day/night toggle). They start with a little money (RM 50), a phone, and no job levels.
2. **The phone** opens with the `P` key or a button. It has four apps:
   - **Jobs:** a list of open jobs with pay, distance and difficulty.
   - **Map:** a full-screen map with job markers and GPS route lines along real roads.
   - **Wallet:** money and earnings history.
   - **Profile:** a level per job, XP, rating and achievements.
3. Picking a job puts a marker on the map and a route line on the road. The player walks or drives there.
4. Each workplace has a **glowing door marker** at its real entrance. Pressing `E` or tapping it fades the screen and starts the job's 2D mini-game. The door's outline comes from OSM; put the marker on the street-facing edge.
5. A shift lasts 2–5 minutes. It ends with a results card showing pay, tips, XP, a star rating and what to improve. The player then fades back out to the street at the door.
6. Money buys things that show in the 3D world:
   - better cars or a motorbike;
   - clothes, which change the player's avatar;
   - an apartment (a teleport point and a save spot);
   - upgrades for each job (a faster oven, a better stethoscope).
7. Save everything to `localStorage`, versioned, with an export/import JSON button.

## 2. The first 5 jobs

Each job is its own ES module, `jobs/<id>/index.js`, exporting the same interface:

```js
export const meta = { id, title, icon, place: {name, x, z}, minLevel, payRange };
// Called when the player enters the door marker. Owns its own <canvas> overlay (2D jobs)
// or uses ctx.scene (3D jobs).
export async function play(ctx) {
  // ctx = { root: HTMLElement, level, profile, rng, audio, input, kl: window.__kl, done }
  // ...
  return { pay, tips, xp, stars, notes };   // the shared results card renders this
}
```

All 2D games use a canvas sized to the screen. They need:
- keyboard, mouse, touch and gamepad input;
- a pause menu;
- difficulty that grows with the job's level;
- 60 fps on a mid-range phone.

The art is drawn in code (canvas paths and gradients) or as sprites. Keep one clean, readable cartoon style, the same across every job.

### Job 1 — Ride-hail driver ("Kereta" app). 3D, the flagship job
- **Where:** a real taxi/e-hailing pickup point at KL Sentral, from OSM.
- **The car:** finish and use `race/vehicle.js` (real gravity, suspension, tyre grip, gears) and `race/carmodel.js` for the player's car. First fix the bugs listed in `HANDOFF.md` and test the physics.
- **Trips:**
  - A trip request appears on the phone: pickup at a real address, a drop-off, and the fare.
  - Pickup and drop-off points are snapped to the side of real named streets from `kl_roads.json`. Use the landmarks as destinations: "KLCC", "Merdeka 118", "Masjid Jamek", "Bukit Bintang".
  - The GPS line is an A* route over the road graph (see `tools/make_track.py` for how to build it). It follows one-way rules, which can be read from the `o` field.
- **Scoring:** fare from distance and time; passenger rating from speed, smoothness (hard braking or crashes hurt), staying on roads, and red lights (see section 4).
- **Camera:** a chase camera with `C` to switch to a hood view.
- **Controls:**
  - keyboard: WASD or arrows, Space for the handbrake;
  - gamepad: triggers and stick;
  - touch: steering buttons and pedals.
- **Physics checks before you call it done:**
  - the car settles at rest without bouncing;
  - it reaches about 250 km/h on a long road;
  - it can't pass through barriers or buildings (add simple box colliders from the building footprints);
  - it stays on elevated decks.
- **Traffic:** the existing city cars become obstacles the player can't drive through.

### Job 2 — Doctor (2D). Location: a real hospital
- **Where:** the nearest real hospital in OSM within the map area. Check `amenity=hospital`; Prince Court Medical Centre near Jalan Kia Peng is one candidate. Mark its real entrance.
- **Game:** emergency-room triage. Patients arrive with:
  - an avatar;
  - a symptom card ("fever 39 °C, rash", "chest pain, sweating");
  - vitals: heart rate, blood pressure, temperature, SpO₂.
- **Each patient:**
  - Pick tools to examine them (thermometer, stethoscope, X-ray, blood test). Each takes time and reveals clues.
  - Diagnose them from 3–4 options.
  - Treat them by dragging items (bandage, drip, medicine). Simple timing mini-games:
    - stitches: trace a dotted line;
    - injection: stop a moving needle in the green zone;
    - CPR: tap in rhythm at 100–120 per minute.
  - Send them home, to the ward, or to surgery.
- **Pressure:** the waiting room fills and urgent (red) patients must go first, so wrong order costs stars.
- **Content:** about 20 conditions written as data (`jobs/doctor/cases.json`). Keep the medicine simple and friendly; this is a game, not medical advice. Add a one-line disclaimer on the title card.

### Job 3 — Pizza maker (2D), with an optional delivery run (3D)
- **Where:** an invented pizza shop, "Pizza Lalang", placed in a real shoplot on Jalan Bukit Bintang or Jalan Alor.
- **Orders:** tickets arrive with a size, a base, sauce and toppings. Local toppings are fun: satay chicken, sambal, rendang beef, pineapple, cheese.
- **Stations:**
  1. Dough: knead by swiping, stretch by dragging out to the target circle.
  2. Sauce: spiral swipe; coverage is scored.
  3. Toppings: drag and drop, with counts and even spread scored.
  4. Oven: slide it in; a timer bar with a perfect-bake window; burned pizza is penalised.
  5. Cut: drag 4 lines, scored by evenness.
  6. Box.
- Several orders run at once as the level rises.
- **Delivery (unlocks at pizza level 3):** carry the boxes on a scooter in 3D to a real address, inside the pizza's "warmth" timer. This reuses the vehicle physics with a two-wheeler tuning; an arcade lean model is fine for a scooter.

### Job 4 — Hawker at Jalan Alor (2D). My suggestion: a very KL job
- **Where:** a hawker stall on the real Jalan Alor food street.
- **Teh tarik:** a rhythm and timing game. Pour between two mugs; a higher pull gives more foam but spills if your timing slips.
- **Roti canai:** flip and stretch the dough; fold it.
- **Nasi lemak:** assemble a plate from an order ticket.
- **Customers:** they queue with patience meters. Serving the right order quickly earns tips.

### Job 5 — LRT train operator (3D). My suggestion: it uses real data already in the scene
- **Where:** Masjid Jamek LRT station (real, in OSM).
- **Driving:** the player drives a train along the real rail lines in `kl_scene_meta.json` (the `rails` polylines).
- **Controls:** a throttle/brake lever. Stop with the doors lined up at each real station platform (railway=station nodes); a stopping-distance accuracy meter scores it.
- **Timetable:** arrive on time. Passengers board and alight, and the train sways.
- **Night:** the line is lit at night.
- **Why this job:** it shows off the city from the elevated track.

## 3. Render the whole city as much as possible

Order of work: the job sites first, then their streets, then the rest of the city.

### A. Generic buildings
All the buildings that aren't landmarks get proper treatment:
- **Facades by building type**, from OSM `building=*`, height and location:
  - **Chinatown/Petaling Street shophouses:** 2–4 storeys with a five-foot way arcade at ground level, pastel colours, shutters and signboards. The signs use invented shop names, in Malay, English and Chinese characters.
  - **Office towers:** curtain wall, using the existing `landmarks/facade.js` `curtainWall`.
  - **Apartments:** balconies, AC units, laundry poles.
  - **Malls:** large blank walls with feature screens.
  - **Mosques, temples and churches:** at least domes or roofs from the OSM roof tags.
  - **Houses:** pitched roofs.
- **Roofs:** water tanks, AC condensers, lift motor rooms and rooftop pools on residential towers.
- **Ground floors:** a shopfront strip with lit windows at night, and awnings.
- **`building:part` geometry:** support it (`height`, `min_height`, `roof:shape`), because many KL towers are mapped this way. This means changing `pbf_to_scene.py` and regenerating the scene.
- **Draw calls:** must stay low on phones. Merge geometry per type, use instancing for repeated details, and add LOD by distance. Use simple boxes plus a texture beyond about 600 m, and full detail within about 250 m of the player.

### B. Job buildings
These get landmark-level 3D exteriors, like the files in `landmarks/`:
- the hospital, with an ambulance bay;
- the pizza shoplot;
- the Jalan Alor street, with stalls, plastic chairs, lanterns and steam;
- KL Sentral;
- Masjid Jamek LRT station.

### C. Streets
- traffic lights at real junctions (OSM `highway=traffic_signals` nodes), with working phases that the AI cars obey;
- zebra crossings and bus stops (OSM);
- street signs with the real street names;
- lamp posts (these exist already);
- trees along real `natural=tree_row` lines;
- drains, kerbs and sidewalk tiles.

### D. People
- Instanced pedestrians, low-poly and animated with a simple walk cycle, walking along footways.
- More people near the job sites, Bukit Bintang and Jalan Alor at night.

### E. The player avatar
- A simple rigged low-poly character, with walk and run, drawn in third-person view.
- Clothing colours come from the shop.

### F. Weather and atmosphere
- A monsoon rain toggle, with wet road reflections, rain particles and puddle normals.
- Dusk lighting.

### G. Performance budget
- 60 fps on a desktop with integrated graphics; 30 fps or better on a mid-range phone.
- First load under about 30 MB compressed.
- Measure with `renderer.info` and `getState().fps`, and add quality tiers (low/medium/high) in settings.

### H. Data scripts
- Put new OSM extraction in `tools/`. For example, `tools/make_places.py` writes `data/kl_places.json`: hospitals, shops, stalls, stations, traffic lights, crossings and bus stops, each with x, z, its tags and its building outline.
- Read the PBF once per script and run it in the background.

## 4. Shared systems

Build these before the jobs:
1. **`game/state.js`:** the profile and economy (money, XP curve, levels, daily stats), with save/load.
2. **`game/phone.js`:** the phone UI (Jobs, Map, Wallet, Profile). It must work with touch and keyboard.
3. **`game/interact.js`:** door markers and an `E` or tap prompt when near one. It also runs the fade in and out between the 3D city and a 2D job.
4. **`game/route.js`:** A* over the road graph from `kl_roads.json`, drawn as a glowing line on the road surface, plus distance and ETA.
5. **`game/hud.js`:** money, the current job and its objective, a compass, and the existing minimap with job markers.
6. **`game/audio.js`:** WebAudio for engine sound, UI clicks, city ambience and job sound effects.
   - Use procedural sounds or CC0 files committed in `assets/audio/`.
   - No copyrighted music.
7. **`game/input.js`:** one place for keyboard, gamepad and touch input. Jobs read actions such as `confirm` and `back`, not raw keys.
8. **Mode switching in `index.html`:**
   - The explorer stays as the "free roam" mode.
   - The game takes over the camera and input while a job runs. In `renderer.setAnimationLoop`, skip `move()` and the explorer camera when game mode owns them.
   - Hide the explorer UI with a body class.

## 5. Milestones

Commit after each one. Push only after the user says yes.

1. **Shared systems:** state, phone, interact, route, HUD and input. A walking player avatar can open the phone, pick a test job, follow the route line, enter a door and see a placeholder 2D screen, and come back with money.
2. **Driver job, end to end:** physics tested, trips, rating.
3. **Doctor job.**
4. **Pizza job,** then the delivery run.
5. **Hawker job.**
6. **LRT job.**
7. **City rendering:**
   - pass A (facades by type and roofs);
   - pass B (job buildings);
   - pass C (streets, traffic lights);
   - pass D (pedestrians);
   - pass E (weather);
   - performance tiers.
8. **Polish:** a tutorial on first run, achievements, settings, Malay/English text (`i18n/ms.json`, `i18n/en.json`).

## 6. How to verify each step

- **Open it in a real browser and check for console errors.**
- **Take screenshots** of the job sites by day and night, and in a phone-sized window (375×812).
- **Play every 2D job start to finish:**
  - once well (3 stars);
  - once badly (1 star, nothing crashes).
- **Driving:**
  - log speed, gear and rpm while driving by script through the vehicle input;
  - check the car stays on elevated decks and stops at walls.
- **Accuracy:** each job site must be at its real OSM location. Print the OSM ids you used.
- **Don't claim it works without a screenshot or a measured number.** Report what you could not test, such as a real phone.

## 7. Deploy

- Commit on `main`, ending each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- To deploy:
  1. Make a temporary worktree of `origin/gh-pages`.
  2. Run `git merge main`.
  3. Check that the CDN import map survived (`grep cdn.jsdelivr index.html lab.html`).
  4. Force-add any new `data/*.bin`.
  5. Push.
- Ask the user before every push.

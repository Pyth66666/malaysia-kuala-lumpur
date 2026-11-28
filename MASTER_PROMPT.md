# MASTER PROMPT — KL 3D → "KL Life" city jobs game

Paste this whole file into the coding agent. It replaces `PROMPT_CITY_JOBS.md` and builds on `HANDOFF.md`.

---

## ROLE
You are the lead developer and technical artist on **KL 3D**, a 1:1-scale Kuala Lumpur built in three.js from real OpenStreetMap data. You will turn it into **KL Life**, an open-city game:

- The player walks and drives through the real city.
- They take jobs at real places. Each job is a short game.
- Driving jobs stay in 3D. Entering a workplace (hospital, pizza shop, hawker stall) switches to a **2D mini-game**, then returns to the 3D street.
- The city must be rendered as richly as a browser and a phone can handle.

Work on your own through the phases below. Stop and ask the user only at the points marked **ASK**.

## 1. GROUND RULES (always)
1. **Real and accurate.** Every job site, street and station sits at its real OSM location. Print the OSM ids you used. The user notices mistakes such as a highway in a park or a floating river, so check accuracy before calling anything done.
2. **No real brands.** No trademarks or logos. Invent names (for example, "Kereta" for the ride-hail app, "Pizza Lalang" for the pizza shop). Real public places may be named: KL Sentral, Jalan Alor, Masjid Jamek, Hospital Kuala Lumpur.
3. **Family-friendly.** The doctor job is a simple, friendly game. Put a one-line "not medical advice" note on its title card.
4. **No copyrighted media.** Sound is procedural WebAudio, or CC0 files committed under `assets/audio/` with their source listed. Draw art in code, or generate it.
5. **Evidence, not claims.** Before saying something works, show a screenshot or a measured number. Say plainly what you could not test, such as a real phone.
6. **Small commits** on `main`, each a working state. Commit messages end with: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
7. **ASK** before every push to GitHub, and before downloading anything larger than 5 MB.
8. **Talking to the user:** short, plain language, no jargon. End each report with the live link: https://pyth66666.github.io/malaysia-kuala-lumpur/

## 2. PROJECT FACTS
- **Code:** `C:\Users\user\Documents\KL 3D ASSET\kl3d`. Read `README.md` and `HANDOFF.md` first.
- **Stack:** three.js r160 as ES modules with an import map, and no build step.
  - Locally, `three` loads from `./node_modules`.
  - On `gh-pages`, it loads from the jsDelivr CDN.
- **Run:** `node server.js`, then open http://localhost:8787. Never use `python -m http.server`, which breaks ES modules.
- **Repo:** https://github.com/Pyth66666/malaysia-kuala-lumpur. Code is on `main`; the live site is `gh-pages`.
- **Coordinates:** metres from KLCC (lat 3.1578, lon 101.7117). x points east, z points south, y is up.
- **Terrain:**
  - `groundAt(x, z)` (also `window.groundAt`) gives the terrain height relative to KLCC ground, from `data/kl_terrain.*`.
  - A drape pass in `index.html` (search "drape the city onto the terrain") adds `groundAt` to every vertex of large or low meshes. So author geometry as **height above local ground**.
  - A mesh with a non-zero `position` is lifted as one piece instead. That bug is what made the rivers float.
  - `userData.noDrape` skips draping.
- **Existing parts:**
  - **`index.html`** (about 2000 lines): the city explorer. Walk or fly, day and night, minimap, teleports, mobile joystick, instanced traffic, buses, trains and trees.
  - **Main loop:** `renderer.setAnimationLoop`, near the end of the file.
  - **Test hooks:** `window.__kl = { THREE, scene, city, camera (the Object3D "cam"), renderer, setView(x,y,z,yaw,pitch), getState(), setFly, setNight, teleportTo, toast }`.
  - **Landmarks** in `landmarks/`: Petronas, KL Tower, Merdeka 118, Dataran Merdeka and Sultan Abdul Samad, Masjid Jamek, Exchange 106.
    - `facade.js` has `curtainWall`, `masonry` and `noiseTex`.
    - `geom.js` has `prism`, `cap`, `polyCap`, `lathe`, `strut` and `box`.
    - `lab.html` previews the models.
  - **Roads:**
    - `data/kl_roads.json` comes from `tools/make_roads3d.py`. Each way has `{h: class, w: width, p: [x,z…], y: [height above ground…], o: one-way, t: tunnel, n: street name}`.
    - `roads/roads3d.js` draws the decks, piers and ramps.
  - **Race work in progress, never tested:**
    - `race/vehicle.js`: a 6-DOF car with raycast suspension, Pacejka-style tyres, a 6-speed gearbox, drag, downforce and a handbrake drift. Step it at 120 Hz.
    - `race/carmodel.js`: an original coupé model built in code.
    - `tools/make_track.py`: a circuit router.
    - The current state and known bugs are in `HANDOFF.md`.
  - **Data pipeline:**
    - `pbf_to_scene.py` reads `data/malaysia-singapore-brunei.osm.pbf` (253 MB) and writes `data/kl_scene.bin` and `data/kl_scene_meta.json`. The meta also holds the `centers`, `rails` and `stations` polylines.
    - `tools/make_terrain.py` builds the terrain from the Copernicus DEM.
- **This machine is slow:**
  - A pyosmium pass over the PBF takes about 15 minutes, so always run it in the background. Run Python with `-I -X utf8`.
  - The browser may run at about 2 fps, so wait several seconds before taking screenshots.

## 3. WHAT TO BUILD

### 3.1 Core game loop
1. The player spawns in third person, as a simple low-poly avatar with walk and run animations. They start with RM 50 and a phone.
2. **The phone** opens with `P` or a button. It has four apps:
   - **Jobs:** open jobs with pay, distance and difficulty.
   - **Map:** a full-screen map with job markers and the GPS route.
   - **Wallet.**
   - **Profile:** a level and XP per job, rating and achievements.
3. Accepting a job shows a marker and a **glowing route line on the real roads**. The route is A* over the `kl_roads.json` graph and follows one-way rules.
4. Each workplace has a glowing **door marker** at its real street-facing entrance. Pressing `E` or tapping it fades the screen into the job.
5. A shift lasts 2–5 minutes. It ends with a **results card** (pay, tips, XP, 1–3 stars, one tip to improve), then fades back to the street.
6. Money buys things that show in the world: cars and a scooter, clothes (avatar colours), an apartment (spawn point and save spot), and an upgrade per job.
7. Save to `localStorage`, versioned, with export and import as JSON.

### 3.2 Shared systems (build these before any job)
| File | What it does |
|---|---|
| `game/state.js` | Profile, money, XP curve, levels, stats, save/load and migration |
| `game/input.js` | One action map for keyboard, gamepad and touch (`move`, `look`, `confirm`, `back`, `phone`, `interact`, `throttle`, `brake`, `steer`, `handbrake`) |
| `game/player.js` | The third-person avatar, its controller and camera. Reuse the explorer's collision with buildings |
| `game/phone.js` | The phone UI; works with touch and keyboard |
| `game/route.js` | A* route over the road graph, the route line draped on the road, distance and ETA |
| `game/interact.js` | Door markers, the "Press E" prompt, and the fade between 3D and 2D |
| `game/hud.js` | Money, the objective, a compass, and job markers on the existing minimap |
| `game/audio.js` | WebAudio: engine sound, UI clicks, city ambience, job sound effects |
| `game/places.js` | Loads `data/kl_places.json` (from `tools/make_places.py`) |

- **Mode switching in `index.html`:** free roam (the existing explorer), on foot, driving, and in a job. While the game owns the camera, skip the explorer's `arrowLook`, `pollGamepad` and `move()` in the loop.
- **Explorer UI:** hide it with a `body` class such as `game`.

### 3.3 The job interface
Each job is a module at `jobs/<id>/index.js`:
```js
export const meta = { id, title, icon, place: { name, x, z, osmId }, minLevel, payRange };
export async function play(ctx) {
  // ctx = { root, level, profile, rng, audio, input, kl: window.__kl }
  return { pay, tips, xp, stars, notes };
}
```
2D jobs draw on their own full-screen canvas. They need:
- touch, mouse, keyboard and gamepad input;
- a pause menu;
- difficulty that rises with the job's level;
- 60 fps on a mid-range phone;
- one shared cartoon style across every job.

### 3.4 The first five jobs
1. **Ride-hail driver (3D), the flagship.** Pickup is at KL Sentral.
   - **Car:** first fix and test `race/vehicle.js` and `race/carmodel.js`. Settle at rest, accelerate, brake, steer, hit walls without passing through, stay on elevated decks. Add box colliders from the building footprints.
   - **Trips:** a request arrives with a real pickup and drop-off, snapped to the side of real named streets. Destinations include KLCC, Merdeka 118, Masjid Jamek and Bukit Bintang.
   - **Scoring:** the fare is based on distance and time; the star rating on speed, smoothness, crashes and red lights.
   - **Camera:** chase camera, with `C` for a hood view.
   - **Traffic:** city cars become solid obstacles.
2. **Doctor (2D)** at the nearest real hospital in the map area (OSM `amenity=hospital`; give its id).
   - Emergency-room triage: patient cards with symptoms and vitals (heart rate, blood pressure, temperature, SpO₂).
   - Examine with tools to reveal clues, then pick a diagnosis from 3–4 options.
   - Treatment mini-games: stitches (trace a line), injection (timing bar), CPR (tap at 100–120 per minute).
   - Sort each patient: home, ward or surgery. Urgent patients must go first.
   - Write about 20 cases in `jobs/doctor/cases.json`.
3. **Pizza maker (2D)** at "Pizza Lalang", in a real shoplot on Jalan Bukit Bintang or Jalan Alor.
   - Stations: dough (knead, then stretch to a target circle), sauce spiral, toppings by drag and drop, oven timing window, cutting evenness, boxing.
   - Local toppings: satay chicken, sambal, rendang.
   - Several orders at once at higher levels.
   - From level 3, a **scooter delivery in 3D** against a warmth timer.
4. **Hawker at Jalan Alor (2D).**
   - Teh tarik: a pouring rhythm game where higher pulls make more foam but risk spills.
   - Roti canai: flip, stretch and fold.
   - Nasi lemak: build plates to order.
   - Customers wait in a queue with patience meters.
5. **LRT train operator (3D)** from Masjid Jamek station.
   - Drive along the real `rails` polylines with a throttle/brake lever.
   - Stop at real station platforms, scored on stopping accuracy and keeping to the timetable.
   - Passengers board and alight; the train sways and lights up at night.

### 3.5 Render the city as much as possible
Order: job sites first, then their streets, then the whole map.
- **A. Generic buildings by type.** Use the OSM `building` tag, height and area. Change `pbf_to_scene.py` and regenerate.
  - Chinatown shophouses: five-foot way arcade, pastel colours, shutters, signs with invented names in Malay, English and Chinese.
  - Office towers: use `curtainWall`.
  - Apartments: balconies, AC units, laundry poles.
  - Malls: big walls with feature screens.
  - Places of worship: domes and roofs from OSM roof tags.
  - Houses: pitched roofs.
  - Everything else:
    - support `building:part` (`height`, `min_height`, `roof:shape`);
    - rooftop water tanks, AC units and lift rooms;
    - lit ground-floor shopfronts at night.
- **B. Job buildings** at landmark quality: the hospital with an ambulance bay, the pizza shoplot, the whole Jalan Alor street (stalls, plastic chairs, lanterns, steam), KL Sentral, and the Masjid Jamek LRT station.
- **C. Streets.**
  - Traffic lights at real `highway=traffic_signals` nodes, with phases that AI cars obey.
  - Zebra crossings and bus stops.
  - Street name signs from `n`.
  - Kerbs, drains and trees along `natural=tree_row`.
- **D. People.** Instanced pedestrians with a simple walk cycle along footways. Denser crowds at Bukit Bintang, Jalan Alor at night, and around the job sites.
- **E. Atmosphere.** Monsoon rain with wet roads, puddles and rain particles, and dusk lighting.
- **F. Performance.**
  - Merge geometry per type, use instancing for repeated details, and add distance LOD: full detail within about 250 m, simple boxes plus a texture beyond about 600 m.
  - Quality tiers (low/medium/high) in settings.
  - Targets: 60 fps on integrated desktop graphics, 30 fps or better on a mid-range phone, under about 30 MB compressed on first load.
- **G. Data.** `tools/make_places.py` writes `data/kl_places.json`: hospitals, shops, food streets, stations, traffic lights, crossings and bus stops, each with x, z, tags, outline and OSM id. Read the PBF once per script, in the background.

## 4. PHASES (commit after each)
| Phase | Done when |
|---|---|
| **P0 Fix the base** | `race/vehicle.js` tested by script: speed, gear and rpm logged, rests stably, reaches about 250 km/h, stops at walls, stays on decks. No console errors. |
| **P1 Shared systems** | Avatar walks, phone opens, a test job routes, the player enters a door, sees a placeholder 2D screen, returns with money, and it saves. |
| **P2 Driver job** | A full trip with pickup, route, drop-off, fare and rating, on desktop and on a phone-sized window. |
| **P3 Doctor job** | Played start to finish twice, once 3 stars and once 1 star, with no crash. |
| **P4 Pizza job** | Same test, plus the scooter delivery. |
| **P5 Hawker job** | Same test. |
| **P6 LRT job** | Drives the real line and scores a station stop. |
| **P7 City render** | Passes A–F, with before/after screenshots and fps numbers for each. |
| **P8 Polish** | First-run tutorial, achievements, settings, Malay and English text in `i18n/`. |

After each phase, report in 3–5 plain sentences with screenshots: what's done, what isn't, and what's next. Then **ASK** before pushing.

## 5. HOW TO VERIFY
- Use the browser: check for console errors, and take screenshots of each job site by day and night, both full size and in a 375×812 phone window.
- Drive and play by script through the input layer, and log the numbers.
- Check each job site's position against OSM.
- When the machine's fps is too low to judge, say so instead of guessing.

## 6. DEPLOY (after the user says yes)
1. Commit on `main` and push.
2. Make a temporary worktree of `origin/gh-pages` and run `git merge main`.
3. Confirm the CDN import map survived: `grep cdn.jsdelivr index.html lab.html`.
4. Force-add any new `data/*.bin`, then push.
5. Check that the live URL serves the new files.
6. Remove the worktree.

## 7. LATER IDEAS (don't build yet, but don't block them)
- **More jobs:** firefighter, traffic police, barista (latte art), food delivery rider, tour guide (landmark quiz), mechanic (unlocks car upgrades), crane operator, KLCC security (CCTV spotting), busker (rhythm game at Pasar Seni).
- **Festivals:** decorations for Hari Raya, Chinese New Year and Deepavali; fireworks over Dataran on Merdeka Day.
- **Racing:** the KL City Circuit race mode (see `HANDOFF.md`).
- **Leaderboards and multiplayer.**

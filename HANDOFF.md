# Update, 2026-12-25: Banting now reaches Jugra

- **Map:** the area is 14.7 km x 9 km. The ground stays level except Bukit Jugra (224 m), taken from the Copernicus height file by `hill` in `tools/cities.py`. The grid is 30 m there, not 20: use `TERRAIN.step`, never a fixed 20.
- **Heights:** landmark groups on the hill are not draped. Add `groundAt` yourself, as `landmarks/jugra.js` does.
- **The trail** is drawn by `trail()` in `jugra.js`; `ownWay` keeps those paths out of the paved roads.
- **Sites switch off with distance** (`site()` and `seeSites()` in `landmarks/parts.js`).
- **Estimates, not measured:** SK Sri Langat's storeys and colours (no usable photo), smaller blocks at SMK Banting, the palace behind its courtyard walls, and the exact spots of the picnic tables and the old barracks.

# Update, 2026-12-24: Banting, a second city

`?city=banting`. Read "Banting, the second city" in `README.md` first. Points that will bite if missed:
- **`CITY.flat`** marks the level small town: name boards, landmark labels, tarmac and two-storey defaults only apply there. KL's data files are unchanged.
- **Positions:** origin 2.8136, 101.5019. `lat = 2.8136 - z/110574`, `lon = 101.5019 + x/111185`.
- **A model with its own sign needs a `FACE` entry** in `tools/banting_local.py` (stand here, look there), or it gets a second board.
- **Klinik Zahara & Rosly** is not in OSM; it comes from `PLACES` in that file and is modelled in `landmarks/banting_town.js`.
- **Test:** `node tools/browser_city.mjs [banting|kl] [phone] [driver|doctor]` (about 20 s, server running).

# Update, 2026-12-24: render rebuild

The city is now drawn by the modules in `render/` (see "Rendering" in `README.md`); `game/walls.js` and the procedural textures
in `index.html` are gone. Points that will bite if missed:
- **Data tools read `data/kl.osm.pbf`**, a small cut made once by `tools/make_clip.py`. The map now reaches lon 101.732 (TRX, Ampang).
- **`groundAt()` equals the drawn ground mesh** (20 m grid). Flat shapes must go through `conform()` or they sink into slopes.
- **Merging geometry:** expand the index first (`toNonIndexed`). Skipping that is what scrambled the old building details.
- **Double-sided ground pieces must be wound upward** (`faceUp`), or they render dark.
- **`__kl.buildingInfo(x, z)`** gives base, top, height and box of the building with a corner there. `null` = replaced by a landmark.
- The hidden or background browser tab is throttled to about 1 fps. Time frames with `readPixels`, not the fps counter.
- **The page loads `data/kl_city.bin`** (in git), not `kl_scene.bin` / `kl_terrain.bin`. Run `tools/pack_city.py` after changing the map.
- On phones the arrays of drawn geometry are freed after upload (`onUpload` in `game/chunks.js`), so do not read them later.

# Handoff: KL 3D — street racing game (in progress)

Read this first, then `README.md`. Written 2026-11-28 by the previous agent (Claude).

## The project
- **KL 3D**: a 1:1 Kuala Lumpur city explorer in three.js r160 built from OpenStreetMap.
- **Project folder:** `C:\Users\user\Documents\KL 3D ASSET\kl3d`.
- **Repo:** https://github.com/Pyth66666/malaysia-kuala-lumpur
  - Branch `main` holds the code.
  - Branch `gh-pages` is the live site: https://pyth66666.github.io/malaysia-kuala-lumpur/
- **Coordinates:** metres from KLCC (lat 3.1578, lon 101.7117); x points east, z points south, y is up.
- **Ground height:** `groundAt(x, z)` in `index.html` (also `window.groundAt`) gives terrain height relative to KLCC ground, from `data/kl_terrain.*`.
- **Draping:** a pass in `index.html` (search `drape the city onto the terrain`) adds `groundAt` to every vertex of large or low meshes, so geometry is authored at "height above local ground". Meshes with a non-zero `position` are lifted as one piece instead; that's what made the rivers float. Use `userData.noDrape` to opt out.
- **Run locally:** `node server.js` from `kl3d/`, then open http://localhost:8787. Don't use `python -m http.server`, which breaks ES modules.
- **Preview config:** the browser-pane config is `..\.claude\launch.json` (name `kl3d`).
- **Test hooks:** `window.__kl` gives `scene`, `city`, `camera` (an Object3D called `cam`), `renderer`, `setView(x, y, z, yaw, pitch)`, `getState()`, `setNight`, `teleportTo`.
- **This machine is very slow.** Reading the 250 MB `.osm.pbf` with pyosmium takes about 15 minutes, so run it in the background. The browser renders at about 1.5 fps here, so wait several seconds before taking a screenshot.

## Done and pushed (main = f7dc62f, gh-pages = merge of it)
- **Detailed landmarks** in `landmarks/`, all placed from OSM: Petronas, Dataran Merdeka/Sultan Abdul Samad, KL Tower, Merdeka 118, Masjid Jamek, Exchange 106. `lab.html` previews each one.
- **3D roads:**
  - `tools/make_roads3d.py` writes `data/kl_roads.json` from bridge/layer/tunnel tags. A deck crossing a lower road or rail sits at layer × 6.5 m, and heights spread along vehicle roads at a 5.5% grade.
  - Footpaths never count as something to clear, and footbridges don't ramp. That fixed the raised paths in KLCC Park.
  - `roads/roads3d.js` draws decks, parapets, piers, and embankments with retaining walls.
  - Cars and buses drive on the decks.
- **Rivers:** water is draped per vertex with triangles split to 24 m or less, and has an embankment edge.

## Current task: car racing game (the user's request)
User's words: "i wan to have a car game in there so choose the best routing plan focus on rendering that to the fullest first it will be like racing game so need real build, gravity and logic".

So the job is:
- pick a circuit on real KL streets;
- render that circuit at full detail first;
- build a real car with real physics (gravity, suspension, tyre grip);
- add race logic: laps, checkpoints, timing, HUD, controls.

The user also has a global rule: for 3D work, remind them of the `/teardown` skill. It's installed but meant for machine simulators, so only its general advice applies.

### Uncommitted work so far (in the working tree, not committed)
1. **`tools/make_roads3d.py`:** now stores street names (`n`) on every non-footpath road, not just raised ones.
   - `data/kl_roads.json` was regenerated with names; this is an uncommitted change.
   - It must go to both branches, because the race router needs the names.
2. **`tools/make_track.py`** (new): routes the "KL City Circuit".
   - **Inputs:**
     - It snaps `WAYPOINTS` (street name plus an approximate x, z) onto named roads.
     - Each leg is joined by Dijkstra over vehicle roads, preferring big roads and ignoring one-way rules.
     - An edge already used costs 40× more.
   - **Smoothing and output:**
     - It resamples to 1 m, rounds corners with a moving average, resamples to 2 m, and writes `data/kl_track.json`:
       `{name, length, step, p:[x,z,...], h:[height above ground], w:[width 12-17 m], k:[curvature], streets, waypoints}`.
     - `--png out.png` draws a debug map. The last one is in the previous agent's scratchpad; regenerate it.
   - **Last result:** 9.88 km, which is still wrong in several places (next section).
3. **`race/vehicle.js`** (new, untested): pure physics, with three.js used only for maths.
   - `CAR` holds the parameters: 1320 kg, a real torque curve, 6-speed automatic, rear-wheel drive, aero drag and downforce.
   - The `Vehicle` class is a 6-degree-of-freedom rigid body:
     - four raycast spring-damper struts with bump stops;
     - a Pacejka-like lateral force with the friction circle;
     - a handbrake that makes the rear drift;
     - a speed-sensitive steering limit, reverse gear, and a gyroscopic term.
   - **Interface:**
     - `new Vehicle(surface)` with `surface(x, z, hint) -> {y, n: Vector3, idx}`;
     - `step(dt, walls)` with `walls(x, z, hint) -> {nx, nz, depth} | null`;
     - `place(x, y, z, heading)`, `input = {throttle, brake, steer, handbrake}`, `speed`, `rpm`, `gear`, `upright()`.
   - Local axes are +x right, +y up, +z forward, and a positive `steer` turns right. Step it at a fixed 120 Hz.
   - It has never been run, so expect bugs: check signs, rest height and stability first.
4. **`race/carmodel.js`** (new, untested): an original coupé built in code, not a copy of any real car.
   - Lofted superellipse body with wheel wells cut under arch curves, cabin glass, five-spoke rims, discs and calipers, splitter, diffuser, wing, mirrors, LED lights, clearcoat paint with stripes.
   - `buildCarModel({color, stripe}) -> {group, sync(vehicle), setLights({brake, night}), paint}`. The origin is the centre of mass, matching `vehicle.js`.

### Circuit problems still to fix (in `make_track.py`)
Last run: `python -X utf8 tools/make_track.py --png <file>`.
- **Small loop at Jalan Raja north** (around -1990, 860): the route circles a block to approach Jalan Raja from the north. Try waypoints on Jalan Raja Laut / Jalan Tun Perak that lead straight in, or start the Jalan Raja leg from Leboh Pasar Besar and drive it south to north instead.
- **Detour west** from Jalan Raja south through Jalan Sultan Hishamuddin, Kinabalu and Bulatan Sultan Muhammad, plus hooks at (-2007, 1289): the route goes around a roundabout.
- **Hook near Merdeka 118** at (-1224, 1661), on Jalan Hang Jebat / Jalan Merdeka: a dual-carriageway U-turn.
- **Hook on Jalan Sultan Ismail** at (-138, 802), where it joins Jalan Raja Chulan, then P. Ramlee.
- **The start** is on Jalan Ampang about 250 m west of KLCC. The user may want the Petronas Towers in view at the start, which they are.
- **Tightest radius is 2 m**, caused by the hooks above. Aim for 12 m or more after smoothing.
- **Possible fix:** drop waypoints, or add a "hook killer" that detects a reversal (the script already prints `hook near ...`), cuts the loop out of `full`, and rejoins.

Keep a closed loop that never overlaps itself, about 6–9 km, passing KLCC, KL Tower (Jalan Ampang), Dataran Merdeka/Sultan Abdul Samad (Jalan Raja), Petaling Street/Pasar Seni, Merdeka 118 (Jalan Hang Jebat), Jalan Hang Tuah, Bukit Bintang, and Jalan Sultan Ismail / P. Ramlee.

### Planned next steps
1. **Fix the circuit** as described above, and keep the heights so flyover sections stay elevated.
2. **`race/track.js`:** render the circuit at full detail and expose the surface and walls functions. The track's y is `groundAt(x, z) + h[i] + ~0.12`.
   - The road ribbon gets a detailed asphalt canvas texture with a normal map.
   - White edge lines.
   - Red and white kerbs where curvature `k` is high.
   - A 1 m run-off strip.
   - Concrete barriers on both sides, about 1.1 m tall, at `±(w/2 + 1)`.
   - Catch fences about 3.5 m tall with posts every 4 m (alpha-tested mesh texture).
   - A start/finish gantry with 5 start lights, a chequered line and grid boxes.
   - Brake marker boards (300/200/100) before tight corners.
   - Sector or checkpoint banners, with no real brands.
   - **Surface query:** nearest segment found by searching ±40 indices around a hint, with a coarse grid as a fallback. It returns `y`, the normal from the slope along the track, the lateral offset and the index.
   - **Walls:** if the lateral offset is greater than `w/2 + 1`, push the car back.
3. **`race/game.js`:** run the race.
   - States: menu, countdown (start lights), racing, finished; 3 laps.
   - Checkpoints are the waypoints and must be passed in order.
   - Wrong-way warning; R resets the car to the last checkpoint; flip recovery.
   - Best lap stored in `localStorage`.
   - Chase camera smoothed with `1 - exp(-dt*6)`, field of view 70–85 by speed, C toggles a hood view.
   - HUD: speed in km/h, gear, rpm bar, lap counter, lap timer and best lap, plus a track minimap.
   - Engine sound from WebAudio, a sawtooth plus a filter with pitch from rpm, plus tyre squeal from `wheels[i].skid`. Start it after a click.
   - **Inputs:**
     - Keyboard: W/S/A/D or arrows, Space handbrake.
     - Gamepad: RT/LT, left stick, A handbrake, Y reset.
     - Touch: steer buttons left, gas and brake pedals right.
4. **Hook into `index.html`.**
   - Add a "Race" button and `?race=1`.
   - In `renderer.setAnimationLoop`, around line 1865, when the race is active, call `race.update(dt)` instead of `arrowLook`, `pollGamepad` and `move(dt, g)`.
   - The race sets `cam.position` and `cam.quaternion` (`cam` is an Object3D with the camera as a child).
   - Hide the explorer UI with a `body.racing` class: `#hud`, `#mode`, `#topBtns`, `#teleport`, `#joystick`, `#jumpBtn`, `.padBtn`, `#crosshair` and the minimap.
   - Hide or clear city traffic on the circuit during the race.
5. **Test in the browser.** Drive it by script through `vehicle.input` and check that it:
   - settles at rest height;
   - accelerates through the gears to about 280 km/h;
   - brakes and turns;
   - hits walls without tunnelling through;
   - stays on the elevated decks.
6. **Commit, then push.** The user has said "yes, push it" before; confirm again for a new push.
   - Deploy to `gh-pages`: use a temporary worktree of `origin/gh-pages`, `git merge main`, and check the CDN import map survives (`grep cdn.jsdelivr index.html lab.html`; it has every time so far).
   - Any new data JSON must be committed on `main`. `data/*.bin` is gitignored on main and force-added on `gh-pages`.
   - End commit messages with: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## User preferences seen so far
- Wants things to look **real and accurate**, and will spot errors such as a highway in KLCC Park or floating rivers. Check accuracy before claiming it's done.
- Short, plain-language replies; likes a live link at the end.
- Wants the site to work on mobile too: touch controls exist in explorer mode, and race mode needs its own.

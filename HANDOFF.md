# Update, 2027-01-01: graphics overhaul, phases 1 and 2 (branch grafik-realistik, not published)

See GRAPHICS_CHANGELOG.md and PERFORMANCE_REPORT.md. Next: the HDR colour pipeline.

# Update, 2027-01-01: street life in every district (on the laptop only, not committed)

- **What stands on the streets:** `game/streetlife.js`. One `RULES` line per district (circle, street names, spacing, mix of groups); the first rule that fits a street wins, and a sparse `REST` rule fills the remaining city in 400 m tiles. Districts are built when the visitor comes near. Positions and mixes are invented, not surveyed.
- **Kampung Baru:** `render/kampung.js` chooses the plots and gives them timber houses (stilts, half timber, low).
- **Night:** stalls and every second electricity pole carry a lamp (light decals and a bulb, not real lights).
- **Shopfronts:** 16 shops are drawn in one texture and each shop-lot takes one by chance (`shopUv` in `render/buildings.js`). Shop names are invented.
- **Roads:** `paintMaterial` (worn lines) and `soilMaterial` (open ground) in `render/ground.js`; asphalt repairs are cell 14 of the atlas in `game/grime.js`.

# Update, 2026-12-31: driving, tolls, animals, dirt, Dataran Merdeka (published)
- Driving: Ride > "Drive a car from here" (`game/transit.js`, traffic side in `render/traffic.js`). At the edge of the map the car is turned back (`back()`).
- Tolls: `render/plazas.js` (where) and `game/tolls.js` (8 plazas, barriers, open MOTOSIKAL lane). Animals: `game/animals.js`. Dirty and clean streets: `game/grime.js` + `game/kerbside.js` (`dirtMap`).
- Dataran Merdeka: `landmarks/padang.js` with data from `tools/make_padang.py`: colonnade and pool, shelters, beds, flagpole plinth, 14 flags, I LOVE KL, Royal Selangor Club, City Gallery, lamps. Windows, roofs and colours of the club and gallery are drawn from looking at photographs, not measured.
- KLCC park: `landmarks/klccpark.js`, data from `tools/make_klccpark.py`. Stations: `render/station.js`.
- New test: `node tools/browser_drive.mjs [phone]`. The train part of `browser_ride.mjs` takes about 2 minutes. Run one browser test at a time.
- Next: more places one by one, better car models, Jugra with rivers, airport and airplane (file from the user needed).

# Update, 2026-12-27: light effects and things in the streets

- **`render/tone.js`**: with `HDR` (computers, not the kaiju game) everything is drawn as linear light and toned once in `render/look.js`. A ShaderMaterial that writes a screen colour must `#include <kl_out>`, have `uExpo: EXPO` among its uniforms and write `klOut(colour)`; pale see-through things use `klThin(alpha)`. Compile ahead only through `renderer.compile/compileAsync` (Look points them at the HDR target).
- **`render/look.js`** draws the frame on computers: contact shadows (AO), volumetric sunlight, bloom, then the picture. Phones do not use it (`LITE`), Quality Low switches the extra passes off, and `render/governor.js` drops them by itself (`look.rest`) on a slow computer. Glow is carried in alpha by a patch of `opaque_fragment`, so an opaque material must not write its own alpha.
- **Normal and roughness maps** now also shape pavements, grass and tarmac (`GRAIN` in `render/ground.js`). ACES and soft shadows were there before.
- **`kaiju/props.js`** puts stalls, tables, bins, bus shelters and road works round the start of the game. Each is a solid. Beyond about 16 m a plain low shape is drawn, and nothing behind the camera: without that they cost 25 ms a frame. Gegar flattens them (`stomp`) and phase two knocks some over (`mess`). The explorer never loads it.
- **Models:** `tools/bake_props.mjs` packs them into `kaiju/models/street*`. The originals are from free-assets.aigility.digital and live in `../free-assets-src`, outside the repo. The licence allows use in a game but not handing out the model files, changed or not: never commit the originals.

# Update, 2026-12-26: the kaiju game, version 2 (cat and soldier)

- **`?play=cat`** opens it (`&skip` leaves the opening out, `&role=cat` or `&role=man` picks the role); without that address nothing in `kaiju/` is loaded and the explorer is unchanged. A start screen over the running battle, an opening of about 20 s for each role, then three missions. Cat: run to a shop, bring home three kittens in the dark (night vision, V), lure Gegar under the air strikes. Soldier: bring six people to the truck, run to the jet, fight Gegar from the air (back, chest, mouth).
- `kaiju/play.js` is the shared stage `g` (Gegar's hearing and steering, health, checkpoints, falling, camera shake); `catrole.js` and `manrole.js` are the roles, each with `missions` of `{ begin, line, sub, goal, step }`. `soldier.js` model and arms, `jet.js` flight, tracers, rocks and parachute, `hud.js` everything the player reads. `prepare()` must run before `game/city.js` cuts the city into tiles.
- Explorer: people are Rocketbox avatars (`game/crowd.js`, baked by `tools/bake_people.mjs`), buses and trains can be ridden (`game/transit.js`), KLCC is in `landmarks/petronas.js` and `landmarks/klcc.js`.
- `move.js`: cat movement as pure numbers, on exact prisms plus `decks` (raised roads, piers, parapets). `town.js`: solids, opened shops, fish spots, `buildDecks()`.
- `gegar.js` the kaiju, feet stay planted; `cat.js` the cat with shell fur; `skin.js` loads their `.bin` models, sculpted by `tools/sculpt.mjs`.
- `crush.js`: buildings sink in the vertex shader from a small map texture (`stomp()`); it must `take()` tiles that arrive late. `war.js` orange sky, smoke, jets, missiles. `story.js` the opening. `sound.js` positioned sound. `vision.js` cat sight. `crowd.js` people (Microsoft Rocketbox, MIT, `tools/bake_people.mjs`).
- `kaiju/sound/*.mp3` were made with ElevenLabs; making them again costs credits.
- Hooks in the explorer: `kl.sunOff`, `kl.flow`, `kl.draw`, `kl.fear`, sky uniforms `uWar`, `uLinear`. `kl.actor` replaces the visitor's own `move()`.
- **Phase two** (`&phase=2`, or the button after Gegar falls; the start screen opens it once phase one is won): `after.js` holds the three week gap, the look of the city, the carcass and three missions per role; `horde.js` is the zombies' flow field, senses and bites, with no drawing in it. The sick look is in `game/crowd.js` (instanced attribute `ill`, zero for everyone in the explorer), the dust sky is `uSick` in `render/sky.js`. Tests: `tools/browser_zombi.mjs <gap|link|man1..3|cat1..3> [phone]`.
- `deeds.js`: fourteen achievements, each opens a weapon or a skill, and up to three stars per mission (`par` seconds in the role files); saved in localStorage `gegar.v1`. `path.js`: the cat's glowing paw prints, an A* search spread over frames (`findWay`, `prints`, `Trail`); `way()` in `catrole.js` says where they lead.
- Why it is built this way: `kaiju/DESIGN.md`. Tests: `tools/test_cat.mjs`, `tools/browser_cat.mjs`, `tools/browser_gegar.mjs <part> [phone]`, `tools/browser_ride.mjs`.
- Tests: `node tools/test_cat.mjs`, `tools/browser_cat.mjs [phone]`, `tools/browser_gegar.mjs [phone] [story]`.
- Known gaps: trees cannot be climbed; landmarks cannot be crushed, Gegar walks round them; 359 of 2405 raised ways have a step over 45 cm where roads merge; 20 to 27 fps on an Intel UHD laptop; not tried on a real phone.

# Update, 2026-12-26: the big map

- **`game/bigmap.js`** (Map button, small map, key M): a flat canvas map of the city with places by group, search, **Pin the way** and **Teleport** for any place or point. The city part is drawn once a little larger than the screen (`drawBase()`) and only moved until the hand rests. The 3D view pauses while it is open.
- `FROM` sets the zoom from which a kind of place shows, `WAY` the look of the streets, `SIGN` the symbols. `window.__map` is there for tests.
- `goTo()` / `wayTo()` in `index.html` serve both the map and the Places panel. `City.keepWay()` draws the yellow line again when you leave it by more than 70 m.
- **The small map was turned the wrong way** (south up, and it turned against you). It now has your view direction up, with the route and the pin on it.

# Update, 2026-12-26: level streets, real lanes, real rivers

- **Ground:** `tools/make_terrain.py` now grades the ground along the streets (`grade()`): the satellite heights still held roofs and trees, so streets had humps. `hills` in `tools/cities.py` lists hills it must leave alone (Bukit Nanas).
- **Ramps:** in `tools/make_roads3d.py` a lane or hotel ramp no longer lifts a much bigger street. New fields in `kl_roads.json`: `x` = stretches of a footpath that lie on a street (not drawn), `l` / `r` = sides of a raised road left open where another road joins.
- **Lane lines:** `laneMarks()` in `roads/roads3d.js`, at the real lane borders. `game/ground.js` paints edge lines only, and narrows or drops a pavement where another street is close (`room()`).
- **Rivers:** `pbf_to_scene.py` keeps the full banks. The old 128-corner limit had put 15 km of streets around Taman Seputeh under water.
- **Rebuild order for KL:** `pbf_to_scene.py`, `make_roads3d.py`, `make_terrain.py`, `pack_city.py`, `squeeze_city.py`, then put the new `.pk` size in `game/cities.js`. Banting and Penang data were not rebuilt; they still work without the new fields.

# Update, 2026-12-26: faster first load, one city in the menu

- **Banting and Penang are hidden** (`hidden: true` in `game/cities.js`). The City button disappears when only one city is offered. Their addresses (`?city=banting`, `?city=penang`) still open; delete `hidden` to offer them again.
- **The page now loads `data/<city>_city.pk`**, not the `.bin` (kept for browsers without DecompressionStream). After `tools/pack_city.py` run `python tools/squeeze_city.py`.
- **After adding or removing a module run `python tools/preload.py`**: it rewrites the list in `index.html` that fetches all modules at once.
- **The city opens before it is finished.** `openCity()` shows it with the tiles round the visitor; far tiles, trees and kerbs follow in slices (`sliced()` in `render/util.js`). Landmarks come from `landmarkQueue()`, nearest first; phones build one only when it is in reach. A new landmark goes in the `later` list in `landmarks/kl.js`, or in `BUILD` in `landmarks/famous.js` with its place and reach.
- `__kl.landmarksLeft()` counts the models not built yet.
- `Kit.add` works on the arrays directly; its stretch arguments are for boxes only.

# Update, 2026-12-25: KL Tower from the film

`landmarks/kltower.js` is now the tower from the documentary (`../menarakl-doc/film/tower.js`, a separate project: do not edit it from here). It replaces the older model; that one is in git.
- **Different from the film:** the Sky Deck at 300 m is an open terrace, because the page has a spot to stand there. The lowest drum of the crown was narrowed for it, and the dishes moved up.
- **Night:** `uNight` lights it, `uHue` slowly changes the floodlight colour. Phones get fewer triangles (`LITE`).

# Update, 2026-12-25: the Penang Bridge, a third place

`?city=penang` shows the first Penang Bridge at its real position with the shore at Gelugor and Perai. The model comes from the bridge film
(`../jpp-doc/film/bridge.js`, a separate project: do not edit it from here); `landmarks/penang.js` holds only the finished bridge.

- **One line for everything:** `bridge()` in `tools/penang_local.py` works out the deck's line from the two OSM carriageways and its heights, and puts both on it. `data/penang_roads.json` carries it as `bridge`; the model, the traffic and the walking all read that.
- **`own` ways** in the roads file are not drawn by `roads/roads3d.js`, a landmark model does that. The line stays for the traffic.
- **`deckAt(x, z)`** in a landmark file gives the page a deck to stand on, with parapets. Spots on it have `deck: true` in `game/cities.js`.
- **`CITY.water` and `CITY.shore`** set the colour of the water and of the bank.
- **Estimated:** how the deck comes down at both ends. **Missing:** the hills of Penang Island (no height file for N05 yet), the power line pylons beside the bridge, the second bridge.

# Update, 2026-12-25: the games are gone

The user asked to remove the Play button and every game (jobs, phone, avatar, money, the car racing work). `game/city.js` (`window.__life`)
now runs what belongs to the city: people, signals, shop signs, pavements, distance culling and the yellow "Show way" line. Do not bring games back
unless asked; the old code is in git before this change. `MASTER_PROMPT.md` and `PROMPT_CITY_JOBS.md` describe the removed games.
- **`CITY.fronts`** holds the hospital and taxi entrances that `game/sites.js` dresses.
- **Rain, dusk and graphics quality** were only reachable from the game's phone. They still work from code (`__life.weather.setMode`, `__life.setQuality`) but have no button.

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
- **Test:** `node tools/browser_city.mjs [banting|kl] [phone]` (about 20 s, server running).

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

# Handoff: KL 3D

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

## Publishing
**Commit, then push.** The user has said "yes, push it" before; confirm again for a new push.
   - Deploy to `gh-pages`: use a temporary worktree of `origin/gh-pages`, `git merge main`, and check the CDN import map survives (`grep cdn.jsdelivr index.html lab.html`; it has every time so far).
   - Any new data JSON must be committed on `main`. `data/*.bin` is gitignored on main and force-added on `gh-pages`.
   - End commit messages with: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## User preferences seen so far
- Wants things to look **real and accurate**, and will spot errors such as a highway in KLCC Park or floating rivers. Check accuracy before claiming it's done.
- Short, plain-language replies; likes a live link at the end.
- Wants the site to work on mobile too: touch controls exist in explorer mode.

## Famous places of Kuala Lumpur

- **Frames:** each site in `landmarks/famous_data.js` (`FRAME`) has an origin and an angle; `OUT` holds its OSM outlines in that frame. `landmarks/arch.js` has the shared walls, arches, domes and the `Site` class.
- **Known:** plans, positions and published heights. **Estimated:** storey heights, dome profiles, colours, and rear sides without a photograph.
- **Open canopies:** OSM `building=roof` is packed as roof code 12 and drawn by `render/buildings.js` as a thin roof on posts. Posts can stand in a road under an elevated station.
- **Shop rows** need at least 42 small buildings in the surrounding 270 m; elsewhere a small footprint is drawn as a house or office without a shopfront.
- **Merdeka 118 and TRX (Dec 2026):** `merdeka118.js` (every fold measured on photos; OSM's own tower outline is about 1.4 times too small), `precinct118.js` (lobby roof, 118 Mall, Stadium Merdeka, boulevard), `x106.js` (tower and diamond crown), `trx.js` (mall, roof park, Apple dome, Affin, HSBC, Prudential, TRX and Core Residences, Kimpton, TSLAW), shared parts in `modern.js`. Trees in `LANDMARKS.trees` can take a fifth value: metres above the ground (roof gardens).
- **Guessed, not measured there:** Kimpton, Core Residence tops, Menara TSLAW and the park paths; few photographs were found. The stadium pitch stands level with the high north end, so you cannot walk onto it.
- **Not modelled:** Suria KLCC, Pos Besar are still plain OSM blocks.

## Streets, stations, poles and KLCC neighbours (31 Dec 2026)

- **Streets:** `tools/smooth_roads.py` rounds the bends in `data/kl_roads.json`; `tools/make_streets.py` then writes `data/kl_streets.pk` (junction corners, pavements, planted strips, kerbs, crossings, the walking network; about 4 minutes). `render/streets.js` draws it. Without the file `game/ground.js` falls back to the old streets. Run both again after changing the roads.
- **People and cars:** walkers follow the walking network, wait at the kerb for lights or a gap, and cars stop for anyone on a crossing (`game/people.js`, `render/traffic.js`).
- **Stations:** `render/station.js` has one design per line (`STYLE`: monorail, Kelana Jaya, Ampang/Sri Petaling, MRT) and one material whose `KIND` gives concrete, panels, seamed metal, clay tiles, floor tiles, brick, louvres or mesh. Monorail track always counts as raised, because OSM leaves out its layer.
- **Poles:** `game/poles.js`, along small streets only; the areas in `CORE` have cables under the ground. Pole positions are invented, not surveyed.
- **KLCC neighbours:** `landmarks/neighbours.js`: Grand Hyatt, Permata Sapura, EQ, Menara Prestige, Avenue K, Wisma Central. A zone's `maxY` spares taller blocks inside the same outline (K Residence). Impiana KLCC and Etiqa Twins have no photograph yet and are still plain blocks.
- **Windows:** `render/buildings.js` sets the glass back behind the wall and lets the opening shade it (computers only).

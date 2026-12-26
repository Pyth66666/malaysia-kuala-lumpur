# Kuala Lumpur 3D — City Explorer

**Live demo:** https://pyth66666.github.io/malaysia-kuala-lumpur/ (works on phones too)

Three places: **Kuala Lumpur**, **Banting** (Selangor) at `?city=banting`, and the **Penang Bridge** at `?city=penang`. The menu offers Kuala Lumpur only; the other two are hidden (`hidden` in `game/cities.js`) but their addresses work.

A 1:1-scale 3D map of Kuala Lumpur city center built from OpenStreetMap data and
explorable in the browser: fly or walk the real streets, toggle day/night, teleport
to landmarks, and export the whole city to Blender.

## Quick start

```
npm install
npm start
```

Open **http://localhost:8787** in Chrome or Edge.

For phones on the same Wi-Fi: `node server.js --lan` (prints the LAN URL).
Do not use `python -m http.server` — it serves `.js` as `text/plain` and breaks ES modules.

## Controls

| Input | Action |
|-------|--------|
| Drag mouse / right stick | Look 360° |
| W A S D / left stick | Move |
| Space / C / triggers | Rise / sink (fly mode) |
| Shift / gamepad A | Sprint |
| F / gamepad X | Toggle fly / walk (eye height 1.7 m) |
| N / gamepad Y | Day / night |
| G | Export city as GLB |
| T | Find a place: search or tap a group, then go there or follow the yellow line |
| 1–0, -, = | Teleport to 12 places |
| H or ? | Show/hide the controls |
| M / Map button / click the small map | Big map: drag, zoom, search, show one kind of place; tap a place or any point, then **Pin the way** or **Teleport** |

## How it works

1. `pbf_to_scene.py` reads the Geofabrik Malaysia/Singapore/Brunei extract with
   pyosmium, clips a bbox around KLCC and converts to meters (Y-up, origin at the
   Petronas Towers). Polygons come from osmium areas, so multipolygon relations
   work. Output is a compact Float32 binary (`data/kl_scene.bin`, ~21 MB) plus
   `data/kl_scene_meta.json` (array offsets + rail/road center polylines).
2. `index.html` streams the binary with a progress bar, builds three.js meshes
   (vertex-colored buildings, textured facades, instanced cars/lamps/buses/birds),
   and runs the game loop. If the binary is missing it falls back to the legacy
   `data/kl_scene.json`.
3. `server.js` is a small static server with correct MIME types, gzip, ETag
   revalidation, range requests and path-traversal protection.

### Regenerate the scene data

Cut KL out of the country extract once (about two minutes); every other step then takes seconds.

```
pip install osmium tifffile imagecodecs
python tools/make_clip.py       # data/kl.osm.pbf  (not in git)
python pbf_to_scene.py          # data/kl_scene.bin: footprints, land, water
python tools/make_roads3d.py    # data/kl_roads.json: roads with bridge, ramp and tunnel heights
python tools/make_rails.py      # data/kl_rails.json: monorail, LRT, MRT, KTM with their level
python tools/make_buildings.py  # data/kl_buildings.json: outlines with tags
python tools/make_places.py     # data/kl_places.json: signals, crossings, stations, shops
python tools/make_woods.py      # data/kl_woods.json: forest outlines
python tools/make_terrain.py    # data/kl_terrain.*: bare ground from the Copernicus GLO-30 DEM
python tools/pack_city.py       # data/kl_city.bin: footprints, land and terrain, packed for the page
python tools/squeeze_city.py   # data/kl_city.pk: the small download the page uses (run this last)
```

### Banting, the second city

`tools/cities.py` holds the box and origin of each city; add the city name to any command above, for example
`python tools/make_places.py banting`. The page side (start point, place list, map labels, entrances) is `game/cities.js`.
OSM has few outlines in Banting, so run `python tools/make_footprints.py banting` right after `make_clip.py`: it adds
Microsoft's building footprints and cuts long slabs into shop rows.

`tools/banting_local.py` holds the corrections made by hand against satellite and street pictures: missing rows, car parks,
lawns, storeys, roof colours, and places that OSM lacks. Change it, then run `make_footprints.py`, `pbf_to_scene.py`,
`make_buildings.py`, `make_places.py` and `pack_city.py`, each with `banting`.

**Measured:** streets, outlines, and the positions of named places. **Estimated:** storey heights, the four quarters towers behind the
police station, the inside of the clinic and the lettering on shop signs. Shops without a name on the map show only a trade word.

### Rendering (`render/`)

| File | Draws |
|------|-------|
| `buildings.js` | every ordinary building: facade style, paint, fitted windows, shopfronts, tiled or flat roofs |
| `ground.js` | land, lawns, asphalt, paving, water, and the land beyond the map |
| `foliage.js` | rain trees and royal palms, with billboards in the distance |
| `rails.js` | viaducts, stations and trains |
| `names.js` | real name boards on shops and offices, and the floating landmark labels (Banting) |
| `sky.js` | sky, clouds, reflections, and the day and night light levels |
| `vehicles.js` | cars and buses |
| `governor.js` | keeps the frame rate up: lowers sharpness, then shadows, then view distance, and undoes steps that do not help |
| `util.js` | shared helpers; `conform()` cuts flat shapes along the terrain grid so they lie on it exactly |

**Phones** get a lighter version automatically (`LITE` in `util.js`): smaller textures, simpler shaders, fewer trees and cars,
and geometry freed from memory once the graphics chip has it. Add `?lite=1` or `?lite=0` to the address to force it on or off.

**What is real and what is not.** Positions, outlines, streets, rail levels, forests and every recorded height come from
OpenStreetMap. OSM has no height for about two thirds of the buildings (almost all low-rise), so those get 2 to 4 storeys.
Facade styles, paint colours, shop names, roof equipment, most single trees and the land outside the map are invented.

## Project layout

| Path | Purpose |
|------|---------|
| `index.html` | the whole viewer (three.js r160, ES modules) |
| `pbf_to_scene.py` | OSM PBF → binary scene converter |
| `osm_to_scene.py` | legacy Overpass-JSON converter (reference only) |
| `server.js` | static server (`npm start`, `--lan` for phone) |
| `landmarks/kl.js`, `landmarks/banting.js` | which landmarks a city has; `banting_town.js` has the clinic, police, hospital front, Econsave and petrol stations |
| `landmarks/jugra.js` | Istana Bandar, Masjid Diraja Sultan Alaeddin, Bukit Jugra: lighthouse, viewpoint and hiking trail |
| `landmarks/penang.js` | the Penang Bridge: towers, stay cables, deck, piers, rock islands, lamps; its line comes from `tools/penang_local.py` |
| `landmarks/banting_schools.js` | SMK Banting, SK Sri Langat, the Sidek house and badminton monument |
| `landmarks/parts.js` | roofs, balustrades, shutters, school blocks and weathered finishes shared by those two |
| `game/finder.js` | the place search |
| `game/city.js` | starts the street life (people, signals, signs, pavements, weather) and draws the yellow "Show way" line |
| `landmarks/` | detailed landmark models (Petronas, KL Tower, Merdeka 118, Stadium Merdeka and 118 Mall, Dataran Merdeka, Masjid Jamek, Exchange 106 and the TRX towers) |
| `landmarks/famous.js` | Kuala Lumpur's other famous buildings: `istac.js`, `mosques.js` (Negara, Wilayah, Islamic Arts Museum), `station.js` (Railway Station, KTM, Dayabumi), `civic.js` (Tugu, Muzium, Parliament, Istana Negara, Istana Budaya), `oldtown.js` (Central Market, Sri Mahamariamman, Thean Hou), `icons.js` (Maybank, Four Seasons, Maxis, Times Square, Planetarium, Stadium Negara) |
| `roads/roads3d.js` | elevated roads, ramps and piers from `data/kl_roads.json` |
| `tools/` | `make_roads3d.py`, `make_terrain.py` |
| `data/kl_scene.bin` | generated triangle data (~21 MB, not in git) |
| `data/kl_scene_meta.json` | generated offsets + polylines (not in git) |
| `data/kl_scene.json` | legacy scene (~66 MB, in git, fallback) |
| `data/*.osm.pbf` | raw OSM extract (253 MB, not in git) |

## Performance

~220 draw calls and ~700k triangles per frame: buildings and roads are batched
into single geometries; cars (body/glass/wheels/lights), street lamps, buses and
birds are InstancedMesh. Collision uses a 3 m rasterized building-footprint grid;
the sun shadow camera follows the player on a texel-snapped grid.

## Blender export

Press **G** → downloads `kuala_lumpur_center.glb` at real-world scale
(1 unit = 1 m). In Blender: File → Import → glTF 2.0.

## Data attribution

Map data © OpenStreetMap contributors, available under the ODbL.
Banting building outlines: also Microsoft Global ML Building Footprints (2026-02-03), ODbL.

## Credits of the kaiju game

People: Microsoft Rocketbox avatars (MIT, licence in `game/people/`). Sound, music and narration: made with ElevenLabs.

# Graphics changelog

## UTM Kuala Lumpur campus, 2027-01-02 (branch utm-kl-campus, not published)

| Feature | State |
|---|---|
| The whole campus on its real outlines, in both editions (`landmarks/utm*.js`, reference in `graphics/anime/rujukan-utm-kl.md`) | VERIFIED by pictures, day and night. Blocks marked C in the reference have guessed walls |
| Neighbours: Semarak 20, JUPEM, Dewan Perdana Felda, Anjung Felda, Menara AZRB, Wisma Pertahanan, PULAPOL wall | VERIFIED by pictures; heights are estimates |
| 91 named places with a card (what, who, history), labels in the air, directions on foot and by car from stations, gates and bus stops | VERIFIED: `tools/browser_utm.mjs`, computer and phone size |
| Film look for the anime edition: grade, colour fringe towards the corners, fine detail softened (`render/tone.js`, `render/look.js`) | VERIFIED by pictures on computers. Phones keep the earlier way of drawing; the classic edition has none of it |
| Speed, ms a frame, this branch against the published code | VERIFIED: Intel at the campus 35 to 47 against 29 to 42, at Bukit Bintang 55 against 52; RTX 3050 12 to 16; phone layout on Intel 19 to 29 against 19 to 26 |
| Memory on phones | VERIFIED: campus pictures 24 MB, after sign lettering was cut down from about 400 MB |

## HDR and colour, 2027-01-01 (branch grafik-realistik, not published)

| Feature | State |
|---|---|
| City drawn as light, 16 bits a channel; corners, wet mirrors, mist, sunlit air, beams, bloom, exposure, ACES, colour style and dither once at the end (`render/look.js`, `render/tone.js`) | VERIFIED on computers: `tools/browser_graphics.mjs panel` finds light above white and no broken points |
| Sky, haze, rain, splashes, fountains and lamp cones turned into light with the exact inverse of the tone curve | VERIFIED by pictures (`graphics/after3`) |
| Exposure that follows the brightness, between 0.82 and 1.5 times | VERIFIED; can be switched off |
| Four colour styles: Warm KL, Natural, Film, Vivid | VERIFIED, computers only |
| Lightning lights the clouds again (the line had ended up inside a comment) | PARTIALLY IMPLEMENTED: in the code, not seen in a picture |
| Loading: shaders are made once, not twice | VERIFIED: 136 programs, same load time as before |
| Speed | VERIFIED: Intel Medium about the same, Intel Low 2 to 3 ms slower a frame, RTX about 60 fps on every preset |
| Phones and the kaiju game | DEFERRED: they keep the earlier way of drawing, to stay fast and unchanged |
| Order with depth of field and better edge smoothing | DEFERRED: come with their own phases |

## Phase 2, 2027-01-01 (branch grafik-realistik, not published)

| Feature | State |
|---|---|
| Fewer draw calls, small far parts left out, simpler far people | VERIFIED, see PERFORMANCE_REPORT.md |
| Presets Low, Medium, High, Ultra and Auto (`render/settings.js`) | VERIFIED: `tools/browser_graphics.mjs speed` |
| Graphics panel: sharpness, view distance, shadows, people and trees, edges, corner shade, sunlit air, glow, wet reflections, brightness, field of view, no lightning flashes, reset, remembered in the browser | VERIFIED: `tools/browser_graphics.mjs panel`, computer and phone size |
| Frame rate readout, off until asked for | VERIFIED |
| Governor can be switched off; starts softer on weak chips | VERIFIED |
| Sharpness is not lowered while landmarks are still loading (`game/city.js`) | PARTIALLY IMPLEMENTED: full sharpness at all nine Merdeka views in one run, a short dip to .87 that recovered by itself in the next |
| Striped shopfronts and signs, visible on the RTX (`render/buildings.js`: the per-wall seed is now a flat value) | VERIFIED: Petaling Street picture before and after |
| Motorcycle check in `tools/browser_drive.mjs` watched too narrow a stretch of road | VERIFIED: 5 of 5 counted in four runs |
| Governor that scales each effect by itself | PARTIALLY IMPLEMENTED: sharpness, all light effects together, view distance |
| Panel switches for indirect light, depth of field, texture quality | DEFERRED: they come with the phases that build those effects |

## Phase 1, 2027-01-01 (branch grafik-realistik, not published)

| Feature | State |
|---|---|
| Solid walls, parapets, trees, posts, vehicles, landmark models (`game/solid.js`, `game/walk.js`) | VERIFIED: `tools/browser_walk.mjs` (400 buildings, 150 trees, 120 river spots) |
| Sunken rivers with concrete banks, railings and bridge decks (`render/river.js`), KL only | VERIFIED in pictures and by the walk test |
| Swimming and climbing out | VERIFIED |
| Teleport to open ground, facing the landmark, all named places of the three cities | VERIFIED |
| Wetness by material (`wetK` in `render/look.js`) | IMPLEMENTED for ground, roads, water, leaves, KLCC park; other models share one default value |
| Loading screen stays until pavements, people and weather are ready; no request for missing street files | VERIFIED |
| Sharpness returns on 60 Hz screens (`render/governor.js`) | VERIFIED |
| Kerbs, pavements and far tiles outside KL's street file | Banting and Penang use the simpler generated streets (no street file exists) |

Known limits: rivers stay at street level in the cat game and in the two flat cities; power lines, street stalls and landmarks far away still appear a few seconds after the city opens; on the weak built-in graphics chip the city runs at 15 to 20 fps (measured before this phase).

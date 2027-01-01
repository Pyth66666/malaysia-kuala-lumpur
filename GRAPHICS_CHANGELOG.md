# Graphics changelog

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
| Panel switches for indirect light, depth of field, texture quality, grade presets | DEFERRED: they come with the phases that build those effects |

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

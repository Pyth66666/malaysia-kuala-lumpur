# Graphics changelog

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

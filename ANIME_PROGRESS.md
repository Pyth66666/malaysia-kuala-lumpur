# Anime edition: progress

Open `http://localhost:8787/?style=anime` (computers only). The classic edition is the same address without `?style=anime`; each has a button to the other.
Branch `anime-edition`, not pushed. The full request is kept outside this public repository.

| Part | State |
|---|---|
| Separate edition on one code base, classic unchanged | VERIFIED: `tools/browser_anime.mjs`, `browser_city.mjs`, `browser_graphics.mjs panel` |
| Light in bands, blue and lavender shade, for every lit material (`render/anime.js`) | VERIFIED by pictures |
| Lines in a darker shade of the thing itself, thinner folds, fading with distance (`render/look.js`) | VERIFIED by pictures; trees and the towers still get many fine lines |
| Painted cumulus, and palettes for afternoon, sunrise, sunset, rain, wind, night | VERIFIED for afternoon, sunset, rain and night; sunrise and wind not looked at |
| Four player characters: Aiman, Nurul (tudung), Mei, Kavi (`game/animeplayer.js`) | VERIFIED: stand, walk, run, switch. Swimming and jumping poses are in the code, not looked at |
| Camera behind the player, wheel for distance, V for own eyes, keeps out of walls | VERIFIED |
| Clothes and face editor, umbrella, phone, sitting, getting in and out of cars | NOT STARTED |
| Anime people and vehicles in the street | NOT STARTED: they get the banded light and lines, but keep their realistic models |
| Glass, water, rain and leaves made for anime | NOT STARTED |
| Bukit Bintang benchmark | PARTIALLY IMPLEMENTED: the bare ground at the Changkat viewpoint and the plain glass block there still look poor |
| Map, journal, food, interiors, photo mode, music | NOT STARTED |

Cost of a frame in ms (1366 x 768; Petronas, Sultan Abdul Samad, Bukit Bintang): Intel Medium 89, 82, 75; Intel Low 43, 39, 33; RTX 3050 Ultra about 14 to 15.

Sources: `render/toon.js` and parts of `game/animeplayer.js` come from the author's own game Hollowbell. `game/people/anime_body.bin` is a Microsoft Rocketbox avatar (MIT, licence in the same folder).
Next: Bukit Bintang ground and shopfronts, then leaves and glass, then people and vehicles.

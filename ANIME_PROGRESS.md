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
| Passers-by near the player drawn as anime people (`Passers` in `game/animeplayer.js`, nine at a time; farther ones keep the realistic model) | VERIFIED by pictures and test |
| Vehicles made for anime | NOT STARTED: banded light and lines only |
| Glass towers with painted reflections (`paintedGlass` in `render/buildings.js`), leaves in four flat greens (`render/foliage.js`), shops one can look into (`warmShop`) | VERIFIED by pictures around Bukit Bintang |
| Water and rain made for anime | NOT STARTED: wet-street reflections come from the classic edition |
| Bukit Bintang (`render/bintang.js`): the spot now arrives at the crossing of Jalan Bukit Bintang and Jalan Sultan Ismail; Lot 10 and three neighbours dressed on their real footprints, six moving screens, tall shop signs, stalls, trees, lights | VERIFIED: afternoon, sunset, sunrise, night, night rain. Not looked at: wind, driving and train views |
| Map, journal, food, interiors, photo mode, music | NOT STARTED |

Cost of a frame in ms (1366 x 768; Petronas, Sultan Abdul Samad, Bukit Bintang): Intel Medium 89, 82, 75; Intel Low 43, 39, 33; RTX 3050 Ultra about 14 to 15.

Sources: `render/toon.js` and parts of `game/animeplayer.js` come from the author's own game Hollowbell. `game/people/anime_body.bin` is a Microsoft Rocketbox avatar (MIT, licence in the same folder).
At Bukit Bintang (1366 x 768, default settings): RTX 3050 about 17 ms; Intel 43 to 96 ms, much the same as the classic edition there (48 to 131 ms).

Known issues
- On the Intel chip the test page crashed once in five runs at Bukit Bintang ("Target crashed"). It did not happen again and the cause is not known. Script memory is near 1.9 GB, about 0.15 GB more than the classic edition.
- The colours and shapes of the dressed buildings are an artist's version, not copies of the real fronts. All adverts are made up.
- The empty lot and glass block behind Changkat are still plain; they are no longer where one arrives.

Next: cars, buses and the monorail in the anime style, then KLCC.

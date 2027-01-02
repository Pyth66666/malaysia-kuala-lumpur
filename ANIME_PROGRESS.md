# Anime edition: progress

Kuala Lumpur opens in this edition, on computers and phones: `http://localhost:8787/`. The classic picture is at `?style=classic`; each has a button to the other.
The full request is kept outside this public repository.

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
| Cars, taxis, vans, lorries, buses, motorcycles with riders and delivery boxes (`render/animecars.js`), indicators that blink before a turn | VERIFIED by pictures: day, sunset, night. Cars kept for driving use the same models |
| Monorail trains of four carriages and the Bukit Bintang station with its grey vault (`monorailCar`, `STYLE.bb` in `render/station.js`) | VERIFIED by pictures: day, sunset, night. Other monorail stations and the LRT and MRT trains keep the classic shapes |
| Traffic gathers round the visitor; at the two red boxes cars stop behind and motorcycles inside | VERIFIED by counting: 43 vehicles within 150 m of the crossing |
| Glass towers with painted reflections (`paintedGlass` in `render/buildings.js`), leaves in four flat greens (`render/foliage.js`), shops one can look into (`warmShop`) | VERIFIED by pictures around Bukit Bintang |
| Water and rain made for anime | NOT STARTED: wet-street reflections come from the classic edition |
| Bukit Bintang (`render/bintang.js`), the place one starts: the scramble crossing, Lot 10, the two corners with screens, Yayasan Selangor, Menara Genesis, Fahrenheit 88, Starhill, Pavilion with its fountain, built on their real outlines after photographs (`graphics/anime/rujukan-bukit-bintang.md`) | VERIFIED: afternoon, sunset, night. Not looked at: wind, driving and train views |
| UTM Kuala Lumpur (`landmarks/utm*.js`): every block, the neighbours, labels, cards and directions | VERIFIED by pictures and `tools/browser_utm.mjs`; on branch `utm-kl-campus`, not published |
| Film grade, colour fringe and soft fine detail (`render/look.js`) | VERIFIED by pictures on computers; not on phones |
| Map, journal, food, interiors, photo mode, music | NOT STARTED |

Cost of a frame in ms (1366 x 768; Petronas, Sultan Abdul Samad, Bukit Bintang): Intel Medium 89, 82, 75; Intel Low 43, 39, 33; RTX 3050 Ultra about 14 to 15.

Sources: `render/toon.js` and parts of `game/animeplayer.js` come from the author's own game Hollowbell. `game/people/anime_body.bin` is a Microsoft Rocketbox avatar (MIT, licence in the same folder).
At Bukit Bintang (1366 x 768, default settings): RTX 3050 about 17 ms; Intel 43 to 96 ms, much the same as the classic edition there (48 to 131 ms).

Known issues
- On the Intel chip the page lost its graphics twice in many runs; the cause is not known. The page now opens again by itself at the same spot, lighter (tested by forcing the loss).
- The buildings follow photographs, but proportions and colours are judged by eye. All adverts and small shop names are made up.
- The empty lot and glass block behind Changkat are still plain; they are no longer where one arrives.

Next: KLCC in the anime style.

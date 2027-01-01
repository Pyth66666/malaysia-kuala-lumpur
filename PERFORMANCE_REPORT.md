# Performance report

Measured on the laptop itself (RTX 3050 6 GB and Intel UHD Graphics), window 1366 x 768, Chrome without a visible window. Frame cost is the middle of 15 frames with the graphics card made to finish each one, every second frame with a new shadow map. Numbers move by about 5 ms from run to run.

## Phase 2, 2027-01-01

Same picture quality (the Medium preset, full sharpness), Intel UHD:

| Place | Before | After | Draw calls before | After |
|---|---|---|---|---|
| Petronas Towers | 81.5 ms | 72 to 82 ms | 1143 | 709 |
| Sultan Abdul Samad | 90.6 ms | 74.2 ms | 1155 | 672 |
| Central Market | 90.9 ms | 69.2 ms | 1307 | 766 |

What changed: small parts of landmarks are left out when they would be smaller than a dot on the screen (`render/fine.js`); thin ground and roof meshes use larger tiles; zebra crossings and traffic light poles are drawn only near the visitor; people outside the picture are not drawn and people beyond 72 m have a simpler shape; tiles that never move are not recalculated each frame.

Presets at Sultan Abdul Samad, time from frame to frame:

| Preset | RTX 3050 | Intel UHD |
|---|---|---|
| Low | 16.7 ms (60 fps) | 31 ms (32 fps) |
| Medium | 16.4 ms (60 fps) | 72 ms (14 fps) |
| High | 16.5 ms (60 fps) | 78 ms (13 fps) |
| Ultra | 16.9 ms (60 fps) | 92 ms (11 fps) |

Auto picks High on the RTX. On the Intel chip it starts at Medium and lowers itself within 15 to 25 seconds: from about 14 to 22-25 fps (four runs; one earlier run ended at 26, one at 17-24).

## Limits

The Intel chip spends about half of each frame on colouring points, spread over every material; only fewer points or simpler materials would help further. Chrome picks the Intel chip by itself on a laptop with both.

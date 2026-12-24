"""Hand corrections for Banting, made by comparing the outlines with satellite and street pictures (viewed only, nothing copied).

Metres from the origin, x east, z south. Numbers are the running number of an outline (building id minus 9,000,000,000).
ROOF codes (render/buildings.js ROOF): 1 bright red, 2 brown, 3 dark grey, 4 blue, 5 green, 6 cream, 7 pink, 8 white, 9 flat concrete, 10 orange, 11 dark red.
Storeys come from the pictures where they show; the rest are estimates.
"""
import math

def box(cx, cz, w, d, ax, az):                       # turned rectangle: w along the direction (ax, az)
    m = math.hypot(ax, az); ux, uz = ax / m, az / m
    r = [(cx + ux*a*w/2 - uz*c*d/2, cz + uz*a*w/2 + ux*c*d/2) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return r + r[:1]

# the old town and the shopping streets: every plot is tarmac or concrete up to the walls
TOWN = [(-450, 60), (-385, -25), (-260, -75), (-90, -215), (170, -215), (400, -140), (420, 55), (640, 15), (652, 262), (440, 300), (335, 425), (-125, 425), (-130, 330), (-385, 215), (-450, 125)]
TARMAC = [TOWN, [(-985, 858), (-905, 850), (-838, 880), (-826, 975), (-890, 1030), (-950, 1012), (-990, 940)],     # police headquarters
          box(-893, 1142, 116, 22, -.364, .931)]                                                                    # hospital car park
GREEN = [  # what is really grass or trees inside those areas
    [(-363, -80), (-299, -80), (-299, -68), (-318, -36), (-363, -46)], [(-26, 192), (62, 186), (78, 205), (74, 236), (20, 246), (-14, 252), (-26, 236)], [(-23, 166), (8, 164), (12, 194), (-20, 197)],
    [(71, 156), (92, 156), (96, 198), (80, 204), (71, 190)], [(-11, 280), (90, 262), (92, 272), (-9, 291)], [(49, -280), (122, -280), (122, -224), (50, -222)], [(80, -212), (124, -212), (124, -180), (82, -178)],
    [(-14, -200), (20, -222), (31, -200), (26, -186), (-16, -183)], [(-90, -100), (-68, -92), (-62, -56), (-90, -50)], [(125, -256), (155, -256), (155, -220), (128, -219)], [(577, 28), (612, 22), (619, 119), (590, 119)],
    [(425, 100), (520, 86), (524, 98), (428, 119)], [(575, 100), (606, 98), (608, 122), (578, 122)], [(607, 162), (650, 158), (650, 247), (616, 250)], [(382, 124), (418, 124), (424, 178), (384, 182)],
    [(484, 258), (606, 228), (612, 240), (488, 272)], [(322, 104), (362, 100), (364, 134), (326, 138)], [(-448, 137), (-398, 137), (-386, 215), (-420, 222)]]
BARE = [[(-14, 252), (70, 238), (92, 262), (-11, 280)], [(-335, 34), (-308, -32), (-303, -24), (-306, -8), (-275, 6), (-258, 22), (-336, 34)], [(570, 125), (606, 125), (606, 158), (576, 160)]]

# outlines to leave out: replaced by a model in landmarks/banting.js or by the pieces in ADD
DROP = {10621, 11133, 73, 1157, 8148}
SHED = {14942, 2162, 1561, 6213, 14029, 15233, 12017, 11077, 14025, 11918, 7927, 13531, 16051, 16300, 15022}      # single halls, not rows of shops
LEVELS = {15544: 2, 4797: 2, 2199: 2, 3369: 2, 3319: 2, 2337: 2, 12396: 2, 15393: 2, 9456: 2, 7877: 2, 9960: 2, 11295: 2, 14505: 2, 9999: 2,
          **{k: 1 for k in (10961, 13368, 8092, 11131, 15227, 15335, 8835, 14926, 11568, 9578, 12953, 13914, 12654, 8090, 13960, 11070, 9894, 10254)}}
ROOF = {**{k: 1 for k in (15544, 4797, 14471, 11719, 16973)}, **{k: 2 for k in (3802, 5916, 3885, 9456, 7877, 9960, 11295, 15227, 15335, 8835, 14926, 11568, 8090, 9749, 11070)},
        **{k: 3 for k in (2199, 3369, 3319, 2337, 12396, 15393, 14505, 6499, 4718, 4791, 3877, 7192, 4359, 4719, 6815, 2162, 12953)}, **{k: 4 for k in (15546, 15233, 12017, 11077, 14025, 4434, 13960)},
        **{k: 5 for k in (14942,)}, **{k: 8 for k in (11918, 7927, 14029, 1561, 16593)}, **{k: 7 for k in (10961, 13368, 11131, 13914)}, 8092: 6, 16300: 10, **{k: 11 for k in (9999, 15022, 9578, 12654, 1292)}, 2454: 11,
        # OSM buildings by their way id
        959932250: 5, 1523125609: 5, 1340405192: 6, 825638414: 9, 825638417: 9, 825638413: 9, 1340404721: 1, 1340404722: 3, 1340404723: 2}
OSM_LEVELS = {959932250: 2.2, 1340404721: 2, 1340404722: 2, 1340404723: 2, 1340405192: 2}                          # Econsave is one tall hall
S, H, C = (.97, -.193), (-.364, .931), (-.162, -.987)                                                             # directions: main street, hospital, Jalan Cempaka
def poly(*p): return list(p) + [p[0]]
ADD = [  # (type, storeys, roof, outline): buildings the footprint file misses or runs together
    ('retail', 2, 3, poly((-81.2, 16.9), (5.2, .4), (7.1, 25), (-76.8, 40.5))), ('retail', 2, 3, poly((-88, -1), (-55, -8), (-46.6, -9.2), (-5.8, -4.4), (-3, -2.5), (-52, 7.4), (-85, 14))), ('retail', 2, 3, poly((-60, -20), (-5.4, -30.5), (-1, -10), (-55, -1))),
    ('retail', 2, 1, box(-24.3, -111.5, 82, 13, .181, .983)),                                                      # long red-roofed row
    ('retail', 2, 3, poly((-61, 255.9), (-41.7, 250.6), (-34.7, 253.8), (-29.8, 284.4), (-54, 289))), ('retail', 2, 1, poly((-88, 264), (-66.4, 257.2), (-57.8, 287.6), (-82.8, 296.7))),      # the blocks around Klinik Zahara & Rosly
    ('retail', 2, 2, poly((-84.6, 299.5), (-66.4, 296.4), (-64.8, 314.9), (-75.5, 318.2), (-82.5, 314.4))),
    ('retail', 2, 3, poly((-102, 350), (-29.5, 331.5), (-25, 356), (-101, 372.5))), ('retail', 2, 2, poly((-93, 380), (-17, 362), (-14, 383), (-90, 400))), ('retail', 2, 2, poly((77, 308.7), (102.8, 302.6), (108.8, 342), (83, 346.7))),
    ('industrial', 2, 3, poly((-190, -92), (-155, -92), (-177, 3), (-219, -8.7))), ('retail', 2, 3, poly((-278.7, -73), (-258, -64.7), (-273.6, -29), (-294, -41))),
    # hospital: the street block, the two behind it, the porch of the emergency department, and the white hall at the back
    ('hospital', 2, 7, box(-937.5, 1157, 108, 12, *H)), ('hospital', 1, 6, box(-944.5, 1124, 60, 11, *H)), ('hospital', 1, 11, box(-961.5, 1128, 40, 11, *H)), ('hospital', 1, 7, poly((-911.64, 1130.37), (-900.5, 1134.69), (-896.12, 1123.52), (-907.51, 1119.11))),
    ('hospital', 2, 8, box(-1163, 1129, 58, 40, .943, .334)),
    # behind the police headquarters: its annex, a blue-roofed shed and the tall quarters
    ('hospital', 2, 3, box(-922, 994, 44, 30, .943, .334)), ('industrial', 1, 4, box(-956, 970, 28, 20, .943, .334)),
    *[('apartments', 11, 2, box(x, z, 22, 26, .943, .334)) for x, z in ((-1013, 1002), (-988, 1012), (-946, 1028), (-921, 1038))],
]
# named places OSM does not have. own: the model carries its own sign
PLACES = [dict(k='clinic', id='l1', x=-34.5, z=291.5, name='Klinik Zahara & Rosly', own=1, addr='14, Jalan Cempaka', face=[-17, 291, -30, 293])]
# places whose model carries its own sign: where to stand, and the point to look at
FACE = {'w290678153': [-826, 954, -893, 930], 'w290678736': [-866, 1140, -910, 1128], 'w959932250': [452, 241, 480, 234],
        'w646700253': [-7.8, 78.8, 18.3, 72.7], 'w825695384': [408.0, -53.0, 414.8, -24.7], 'w825695385': [382.5, -87.7, 407.9, -93.5], 'w825695387': [144.8, 10.0, 150.8, 35.5], 'w794232445': [-970.1, 1386.5, -1002.9, 1373.1], 'w497790823': [3172.4, -1552.8, 3138.9, -1567.3], 'n7428322274': [-970.1, 1386.5, -1002.9, 1373.1]}      # petrol stations, and the shop inside one
NAMES = {'w290678153': 'Balai Polis Banting (IPD Kuala Langat)', 'w959932250': 'Econsave Banting'}

def in_town(x, z):
    c = False
    for (x1, z1), (x2, z2) in zip(TOWN, TOWN[1:] + TOWN[:1]):
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1: c = not c
    return c

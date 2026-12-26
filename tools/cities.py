"""The cities the data tools can build. Pick one with the first argument (python tools/x.py banting) or CITY=banting; default kl.

clip  = box cut from the country map (south, west, north, east)
box   = box that is drawn
origin = lat, lon of the scene's 0, 0
"""
import os, sys
CITIES = {
    'kl': dict(clip=(3.1130, 101.6530, 3.1820, 101.7420), box=(3.1195, 101.6605, 3.1755, 101.7320), rails=(3.1160, 101.6570, 3.1790, 101.7380), origin=(3.1578, 101.7117),
               # pads: building platforms that are level in reality (x, z, angle, box x0 x1 z0 z1 in that frame): ISTAC, Masjid Negara, Masjid Wilayah,
               # Islamic Arts Museum, Muzium Negara, Thean Hou, Istana Negara, Parliament, Istana Budaya
               hills=[(-883, 546, 150)],      # Bukit Nanas under KL Tower: narrow and really that steep, so make_terrain.py does not grade it
              pads=[(-4166.8, -839.4, 1.1354, -132, 20, -66, 2), (-2265, 1815, .392, -60, 90, -135, 4), (-4575, -1583, .388, -58, 135, -72, 85), (-2440, 1800, .93, -52, 40, -40, 50),
                     (-2703, 2221, 0, -55, 55, -15, 30), (-2676, 3980, 0, -25, 30, -39, 40), (-5339, -407, .41, -105, 145, -150, 170), (-3600, 890, .44, -100, 40, -90, 48), (-854, -1840, 0, -80, 55, -52, 60)]),
    # flat: the town stands on a level coastal plain. crop: metres beyond the box where roads and land are cut
    # off. grid: metres between ground points. hill: a point on the one hill that keeps its real height (Bukit Jugra) and the
    # height, tree tops included, where it starts. sea: a point in the sea, which OSM only has as a coastline. decks: real flyovers on the plain, worked out as in KL. raised: bridges over the river that climb well above the banks (way id: deck height), from photos.
    'banting': dict(clip=(2.7400, 101.3700, 2.8750, 101.5650), box=(2.7900, 101.4080, 2.8660, 101.5350), origin=(2.8136, 101.5019),
                    flat=True, crop=250, grid=30.0, hill=(-8567, -3159, 14.0), sea=(-11005, 2203),
                    raised={147500866: 6.0, 147500867: 6.0}),
    # the first Penang Bridge and the shore at both ends. Origin: the middle of the main span. The wide clip is for the coastlines.
    'penang': dict(clip=(5.2700, 100.2700, 5.4400, 100.4300), box=(5.3330, 100.2960, 5.3780, 100.4010), rails=(5.3330, 100.2960, 5.3780, 100.4010), origin=(5.353898, 100.346444),
                   flat=True, crop=250, grid=30.0, sea=(0, 600), decks=True),
}
NAME = next((a for a in sys.argv[1:] if a in CITIES), os.environ.get('CITY', 'kl'))
if NAME in sys.argv: sys.argv.remove(NAME)
CITY = CITIES[NAME]
LAT0, LON0 = CITY['origin']
def data(rest):
    """path of a data file of this city: data('_roads.json') -> data/kl_roads.json"""
    return f'data/{NAME}{rest}'

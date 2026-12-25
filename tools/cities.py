"""The cities the data tools can build. Pick one with the first argument (python tools/x.py banting) or CITY=banting; default kl.

clip  = box cut from the country map (south, west, north, east)
box   = box that is drawn
origin = lat, lon of the scene's 0, 0
"""
import os, sys
CITIES = {
    'kl': dict(clip=(3.1200, 101.6650, 3.1780, 101.7420), box=(3.1280, 101.6750, 3.1700, 101.7320), rails=(3.1240, 101.6680, 3.1740, 101.7380), origin=(3.1578, 101.7117)),
    # flat: the town stands on a level coastal plain. crop: metres beyond the box where roads and land are cut
    # off. grid: metres between ground points. hill: a point on the one hill that keeps its real height (Bukit Jugra) and the
    # height, tree tops included, where it starts. sea: a point in the sea, which OSM only has as a coastline. raised: bridges over the river that climb well above the banks (way id: deck height), from photos.
    'banting': dict(clip=(2.7400, 101.3700, 2.8750, 101.5650), box=(2.7900, 101.4080, 2.8660, 101.5350), origin=(2.8136, 101.5019),
                    flat=True, crop=250, grid=30.0, hill=(-8567, -3159, 14.0), sea=(-11005, 2203),
                    raised={147500866: 6.0, 147500867: 6.0}),
}
NAME = next((a for a in sys.argv[1:] if a in CITIES), os.environ.get('CITY', 'kl'))
if NAME in sys.argv: sys.argv.remove(NAME)
CITY = CITIES[NAME]
LAT0, LON0 = CITY['origin']
def data(rest):
    """path of a data file of this city: data('_roads.json') -> data/kl_roads.json"""
    return f'data/{NAME}{rest}'

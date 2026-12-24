"""The cities the data tools can build. Pick one with the first argument (python tools/x.py banting) or CITY=banting; default kl.

clip  = box cut from the country map (south, west, north, east)
box   = box that is drawn
origin = lat, lon of the scene's 0, 0
"""
import os, sys
CITIES = {
    'kl': dict(clip=(3.1200, 101.6650, 3.1780, 101.7420), box=(3.1280, 101.6750, 3.1700, 101.7320), rails=(3.1240, 101.6680, 3.1740, 101.7380), origin=(3.1578, 101.7117)),
    # flat: no elevation file, the town stands on a level coastal plain. crop: metres beyond the box where roads and land are cut
    # off. raised: bridges over the river that climb well above the banks (way id: deck height), from photos.
    'banting': dict(clip=(2.7700, 101.4550, 2.8600, 101.5600), box=(2.7900, 101.4780, 2.8300, 101.5350), origin=(2.8136, 101.5019),
                    flat=True, crop=250, raised={147500866: 6.0, 147500867: 6.0}),
}
NAME = next((a for a in sys.argv[1:] if a in CITIES), os.environ.get('CITY', 'kl'))
if NAME in sys.argv: sys.argv.remove(NAME)
CITY = CITIES[NAME]
LAT0, LON0 = CITY['origin']
def data(rest):
    """path of a data file of this city: data('_roads.json') -> data/kl_roads.json"""
    return f'data/{NAME}{rest}'

"""Where each new room is on the station. Positions in decimetres, as in NASA's model: +X forward, +Y port, +Z up."""
from . import russian, ships
from .kit import Kit, frame, pictures

AXIS = 33.8
DOWN, UP, AFT, FORE, PORT = (0, 0, -1), (0, 0, 1), (-1, 0, 0), (1, 0, 0), (0, 1, 0)

# name: (builder, position of its door, direction it leads to, its own up, random seed, brightness of its lamps)
ROOMS = {
    'pma': (ships.pma, (-30, AXIS, 0), AFT, UP, 3, .26),
    'progress': (ships.progress, (-311, AXIS, 0), AFT, UP, 5, .4),
    'cygnus': (ships.cygnus, (0, AXIS, -20.5), DOWN, FORE, 7, .42),
    'ida': (ships.ida, (150.5, AXIS, 19.5), UP, FORE, 9, .2),
    'dragon': (ships.dragon, (150.5, AXIS, 75.5), PORT, DOWN, 11, .45),
    'soyuz': (ships.soyuz, (-182, AXIS, -170), PORT, UP, 13, .2),
    'zarya': (russian.zarya, (-57, AXIS, 0), AFT, UP, 17, .17),
    'zvezda': (russian.zvezda, (-171, AXIS, 0), AFT, UP, 19, .24),
    'rassvet': (russian.rassvet, (-67, AXIS, -13), DOWN, FORE, 23, .16),
    'poisk': (russian.poisk, (-182, AXIS, 13), UP, FORE, 29, .18),
    'nauka': (russian.nauka, (-182, AXIS, -13), DOWN, FORE, 31, .23),
    'prichal': (russian.prichal, (-182, AXIS, -139), PORT, UP, 37, .17),
}
STOPS = {
    'pma': (-41, AXIS, 0), 'progress': (-320, AXIS, 0), 'cygnus': (0, AXIS, -41), 'ida': (150.5, AXIS, 32),
    'dragon': (150.5, AXIS - 9.4, 61), 'soyuz': (-182, AXIS, -170), 'soyuz-seats': (-182, AXIS - 2.5, -192),
    'zarya-fwd': (-67, AXIS, 0), 'zarya': (-104, AXIS, 0), 'rassvet': (-67, AXIS, -36), 'zvezda-fwd': (-182, AXIS, 0), 'zvezda': (-218, AXIS, 0),
    'zvezda-aft': (-246, AXIS, 1), 'poisk': (-182, AXIS, 33), 'nauka': (-182, AXIS, -60), 'prichal': (-182, AXIS, -139),
}


def build(scene, names=None):
    """Adds the rooms to the scene and returns the plain shape of each one."""
    pictures()
    shapes = []
    for name in names or ROOMS:
        make, at, ahead, up, seed, light = ROOMS[name]
        k = Kit(name, seed, light)
        k.base = frame(at, ahead, up)
        make(k)
        k.build(scene)
        shapes.append(k.shape())
    return shapes

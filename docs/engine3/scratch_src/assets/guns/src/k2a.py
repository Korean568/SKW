# k2a.py — Daewoo K2A: K2 with a long rail handguard with side slots, low flip rear sight, M4-type collapsible stock, no optic.
# Run: PYTHONPATH=<three>/pydeps312 blender -b --python-use-system-env --python k2a.py [-- fast]
# Frame (game / bone 17): origin = right-fist centre on the pistol grip, +Z muzzle, +Y up, +X gun-left. Metres.
# Matches mod_guns.js R.k2a: bore y .075, muzzle .67, front sight tower z .48 (post y .143 = eye_front), handguard z .155-.36,
# top rail z -.035..+.155 (y .11-.122), low rear sight z 0-.025 (aperture y .143 = eye_rear), stock to z -.318. Bbox .058 x .253 x .988.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_gun import *
from lib_k2 import *


def build(g):
    L = g.lod
    g.anchor('mz', (0, BY, .67)); g.anchor('h2', (0, -.005, .3)); g.anchor('eye_rear', (0, .143, 0)); g.anchor('eye_front', (0, .143, .48))
    g.anchor('mount', (0, .175, .07)); g.anchor('gl', (0, .12, .06)); g.anchor('butt', (0, 0, -.31))
    g.part('mag', (0, .035, .105)); g.part('trigger', (0, .03, .024)); g.part('selector', (.0225, .058, .008))
    g.part('charging_handle', (-.03, .1, .11)); g.part('stock', (-.026, .085, -.053))

    k2front(g, .2, .48, .67, .36)
    quad(g, .155, .36, s=.0275, slots=True, covers=True)
    receiver(g, -.04, .155)
    picatinny(g, 'top_rail', -.035, .155, .110 - .0005)
    if not L:
        g.box('ch_slot', (-.0252, .1, .1), (.0012, .006, .07), 'pblack', bevel=0.)
    g.cyl('charging_handle', (-.026, .1, .11), (-.043, .1, .114), .0055, 'park', seg=12, part='charging_handle')
    g.lathe('ch_knob', [(0, .0068), (.006, .0068), (.007, 0)], 'park', axis=((-.042, .1, .114), (-.049, .1, .115)), seg=14, part='charging_handle')
    # low flip-up rear sight on the rail: base clamp + aperture leaf with a 2 mm hole at y .143
    g.prism('rs_base', fillet([(-.004, .1215), (.028, .1215), (.026, .131), (-.002, .131)], .0015, 2), -.0105, .0105, 'park', plane='zy', bevel=.0005)
    ap = g.prism('rs_leaf', fillet([(.004, .13), (.011, .13), (.011, .149), (.004, .149)], .0015, 2), -.0065, .0065, 'park', plane='zy', bevel=.0003)
    for s in (1, -1):
        g.prism('rs_ear%d' % s, fillet([(.0, .13), (.016, .13), (.015, .149), (.001, .149)], .0015, 2), s * .0068, s * .0098, 'park', plane='zy', bevel=.0003)
    if not L:
        g.cut(ap, g.cyl('rs_hole', (0, .143, .0), (0, .143, .015), .0011, None, seg=10, part='__cut__'))
        g.lathe('rs_knob', [(0, .0055), (.005, .0055), (.006, 0)], 'park', axis=((-.0105, .126, .012), (-.0165, .126, .012)), seg=14, rfn=lambda t, z, r: r * (1 - .08 * abs(math.sin(8 * t))))
    selector_trigger(g)
    pgrip(g)
    stanag(g, .105)
    m4stock(g, -.055, -.31, -.053)


notes = ('K2A: low flip rear sight with a real 2.2 mm aperture at eye_rear (0,.143,0), front post tip at eye_front. '
         'part_stock pivot (-.026,.085,-.053) folds right about +Y; part_charging_handle slides -Z; part_mag/-Y; part_trigger/part_selector rotate about X.')

if __name__ == '__main__':
    run('k2a', build, notes=notes)

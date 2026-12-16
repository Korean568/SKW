# k2c.py — Daewoo K2C carbine: short barrel with large flash hider, quad rail + vertical foregrip, top rail with riser and
# red-dot tube sight (part_dot, hidden when the T-scope is mounted), folding M4-type collapsible stock.
# Run: PYTHONPATH=<three>/pydeps312 blender -b --python-use-system-env --python k2c.py [-- fast]
# Frame (game / bone 17): origin = right-fist centre on the pistol grip, +Z muzzle, +Y up, +X gun-left. Metres.
# Matches mod_guns.js R.k2c: bore y .075, muzzle .505 + flash hider to .54, front sight z .4, quad rail z .17-.36, foregrip z .29,
# top rail y .11-.122, riser z .02-.08, dot tube r .0225 at y .155 z 0-.1 (eye), stock to z -.298. Bbox .058 x .289 x .838.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_gun import *
from lib_k2 import *


def build(g):
    L = g.lod
    g.anchor('mz', (0, BY, .54)); g.anchor('h2', (0, -.005, .29)); g.anchor('eye_rear', (0, .155, 0)); g.anchor('eye_front', (0, .155, .1))
    g.anchor('mount', (0, .175, .07)); g.anchor('gl', (0, .12, .06)); g.anchor('butt', (0, 0, -.29))
    g.part('mag', (0, .035, .105)); g.part('trigger', (0, .03, .024)); g.part('selector', (.0225, .058, .008)); g.part('dot', (0, .116, .05))
    g.part('charging_handle', (-.03, .1, .11)); g.part('stock', (-.026, .085, -.048))

    k2front(g, .2, .4, .505, .36, hider_z=.54, hider_r=.0135)
    quad(g, .17, .36, slots=True)
    vgrip(g, .29, y0=BY - .03, y1=-.05)
    receiver(g, -.035, .17)
    picatinny(g, 'top_rail', -.03, .17, .110 - .0005)
    # charging handle on the right side (K2 style: reciprocating handle in a slot)
    if not L:
        g.box('ch_slot', (-.0252, .1, .1), (.0012, .006, .07), 'pblack', bevel=0.)
    g.cyl('charging_handle', (-.026, .1, .11), (-.043, .1, .114), .0055, 'park', seg=12, part='charging_handle')
    g.lathe('ch_knob', [(0, .0068), (.006, .0068), (.007, 0)], 'park', axis=((-.042, .1, .114), (-.049, .1, .115)), seg=14, part='charging_handle')
    selector_trigger(g)
    pgrip(g)
    stanag(g, .105)
    # ── red-dot sight (part_dot): riser on the rail, tube with front/rear lenses, rubber eye cap, windage/elevation knobs
    g.prism('riser', fillet([(.018, .1215), (.082, .1215), (.08, .139), (.02, .139)], .002, 2), -.012, .012, 'anod', plane='zy', part='dot', bevel=.0006)
    if not L:
        for z in (.03, .07):
            g.lathe('riser_knob%d' % int(z * 1000), [(0, .0055), (.005, .0055), (.006, 0)], 'anod', axis=((.012, .127, z), (.018, .127, z)), seg=14, part='dot')
    g.lathe('dot_tube', [(-.0015, .0195), (.0, .0225), (.098, .0225), (.1, .0195), (.1, .0185), (.002, .0185)], 'pblack', c=(0, .155), seg=36, loop=True, part='dot', bevel=.0004)
    g.lathe('dot_lens_f', [(.096, 0), (.096, .0186)], 'lens', c=(0, .155), seg=32, part='dot', bevel=0.)
    g.lathe('dot_lens_r', [(.004, .0186), (.004, 0)], 'lens', c=(0, .155), seg=32, part='dot', bevel=0.)
    g.lathe('dot_cap', [(-.012, .0205), (-.003, .0205), (-.003, .0188), (-.012, .0188)], 'rubber', c=(0, .155), seg=32, loop=True, part='dot', bevel=0.)
    g.lathe('dot_ekn', [(0, .0062), (.012, .0062), (.013, .0055), (.013, 0)], 'pblack', axis=((0, .175, .05), (0, .183, .05)), seg=18, part='dot',
            rfn=(lambda t, z, r: r * (1 - .08 * abs(math.sin(9 * t)))) if not L else None)
    g.lathe('dot_wkn', [(0, .006), (.006, .006), (.007, 0)], 'pblack', axis=((-.02, .155, .05), (-.028, .155, .05)), seg=16, part='dot')
    m4stock(g, -.05, -.29, -.048)


notes = ('K2C: part_dot (riser + red-dot tube + lenses) — hide when the T-scope is mounted (old part bit 64); dot lens material "lens" (add the emissive reticle in-engine). '
         'part_stock pivot (-.026,.085,-.048) folds to the right about +Y; part_charging_handle (right side) slides -Z; part_mag/-Y; part_trigger/part_selector rotate about X.')

if __name__ == '__main__':
    run('k2c', build, notes=notes)

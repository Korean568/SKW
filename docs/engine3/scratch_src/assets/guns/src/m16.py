# m16.py — M16A2 assault rifle (20" barrel, A2 birdcage, triangular front sight, carry handle with A2 rear sight, A2 fixed stock).
# Run: PYTHONPATH=<three>/pydeps312 blender -b --python-use-system-env --python m16.py [-- fast]
# Frame (game / bone 17): origin = right-fist centre on the pistol grip, +Z muzzle, +Y up, +X gun-left. Metres.
# Matches mod_guns.js R.m16: bore y .075, muzzle .71, front sight tower z .555 (post tip y .157), ribbed handguard z .2-.525,
# carry handle top y .142-.149, rear aperture y .157 z -.02..-.005, STANAG to y -.105, A2 stock to z -.297. Bbox .072 x .277 x 1.007.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_gun import *

BY = .075


def build(g):
    L = g.lod
    g.anchor('mz', (0, BY, .71)); g.anchor('h2', (0, -.012, .33)); g.anchor('eye_rear', (0, .157, 0)); g.anchor('eye_front', (0, .157, .55))
    g.anchor('mount', (0, .21, .07)); g.anchor('gl', (0, .17, .05)); g.anchor('butt', (0, 0, -.295))
    g.part('charging_handle', (0, .1, -.03)); g.part('mag', (0, .035, .1)); g.part('trigger', (0, .03, .022)); g.part('selector', (.0215, .06, .006))
    g.part('dust_cover', (-.0215, .062, .095))

    # ════════════ barrel, A2 birdcage, front sight tower, bayonet lug ════════════
    g.lathe('barrel', [(.195, .0095), (.53, .0095), (.535, .0098), (.66, .0098), (.662, .0085)], 'park', c=(0, BY), seg=24, bevel=0.)
    bc = g.lathe('birdcage', [(.66, .0075), (.664, .0105), (.666, .011), (.706, .011), (.71, .0098), (.71, .0055), (.705, .0047), (.66, .0047)], 'park', c=(0, BY), seg=28, loop=True, bevel=.0004)
    if not L:
        for k in range(5):        # A2 slots (top and sides only — closed bottom)
            a = PI / 2 + (k - 2) * PI / 5
            ca, sa = math.cos(a), math.sin(a); tx, ty = -sa, ca
            secs = [[(rr * ca + w * tx, BY + rr * sa + w * ty, z) for (w, z) in ((-.0028, .674), (.0028, .674), (.0028, .700), (-.0028, .700))] for rr in (.006, .016)]
            g.cut(bc, g.loft('bslot%d' % k, secs, None, part='__cut__'))
    tower = fillet([(.537, BY - .02), (.573, BY - .02), (.573, BY + .012), (.564, BY + .07), (.552, BY + .07), (.537, BY + .012)], [.003, .003, .004, .002, .002, .004], 3)
    tw = g.prism('fsb', tower, -.0105, .0105, 'park', plane='zy', bevel=.0008, taper=None)
    if not L:
        ct = g.prism('fsb_hole', fillet([(.548, BY + .02), (.562, BY + .02), (.558, BY + .048), (.552, BY + .048)], .003, 2), -.02, .02, None, plane='zy', part='__cut__'); g.cut(tw, ct)
    g.lathe('fsb_ring', [(.537, .0125), (.573, .0125)], 'park', c=(0, BY), seg=20, bevel=.0005)
    for s in (1, -1):        # protective wings + post
        g.prism('fwing%d' % s, fillet([(.551, BY + .066), (.563, BY + .066), (.562, .16), (.552, .16)], .0015, 2), s * .0048, s * .0078, 'park', plane='zy', bevel=.0003)
    g.prism('fpost', [(.5555, BY + .066), (.5585, BY + .066), (.558, .157), (.556, .157)], -.0016, .0016, 'park', plane='zy', bevel=.0002)
    g.box('bayo_lug', (0, BY - .027, .566), (.006, .012, .012), 'park', r=.0015)
    if not L:
        g.torus('fswivel', (0, BY - .034, .55), .008, .0016, 'steel', axis='x', seg=14, rseg=6)
        g.cyl('gas_pin', (-.0108, BY + .004, .545), (.0108, BY + .004, .545), .0018, 'steel', seg=8)

    # ════════════ ribbed A2 handguard, delta ring, cap ════════════
    rib = (lambda t, z, r: r * (1 + .06 * (.5 + .5 * math.tanh(4 * math.cos(14 * t))) - .03) if r > .032 else r) if not L else None
    g.lathe('handguard', [(.222, .0315), (.226, .0328), (.505, .0328), (.509, .0315)], 'polyblk', c=(0, BY), seg=112 if not L else 12, rfn=rib, bevel=0., phase=0.)
    g.lathe('delta', [(.198, .0225), (.2, .033), (.205, .036), (.214, .036), (.222, .031), (.222, .022)], 'park', c=(0, BY), seg=36, bevel=.0005)
    g.lathe('hg_cap', [(.507, .0315), (.51, .03), (.524, .029), (.525, .0125), (.522, .010)], 'park', c=(0, BY), seg=32, bevel=.0004)
    if not L:
        for k in range(6):   # heat vents along the top of the handguard
            for s in (1, -1):
                a = PI / 2 + s * .5
                g.box('vent%d%d' % (k, s), (.033 * math.cos(a), BY + .033 * math.sin(a), .29 + k * .036), (.004, .004, .012), 'pblack', r=.0018, bevel=0.)

    # ════════════ upper receiver + carry handle with A2 rear sight ════════════
    g.zloft('upper', [(-.026, .019, .027, BY + .001, 0, .3), (-.022, .0215, .0298, BY + .001, 0, .25), (.195, .0215, .0298, BY + .001, 0, .25), (.2, .019, .026, BY + .001, 0, .3)], 'anod', n=24, bevel=.0006)
    ch = fillet([(-.03, .100), (.152, .100), (.148, .1495), (-.012, .1495), (-.03, .145)], [.002, .002, .003, .004, .004], 3)
    chh = g.prism('carry', ch, -.0092, .0092, 'anod', plane='zy', bevel=.0007)
    g.cut(chh, g.prism('carry_hole', fillet([(.024, .094), (.118, .094), (.118, .134), (.03, .134)], .007, 3), -.02, .02, None, plane='zy', part='__cut__'))
    if not L:
        g.cut(chh, g.box('carry_slot', (0, .149, .07), (.006, .004, .14), None, part='__cut__'))
        g.lathe('ch_screw', [(0, .006), (.004, .006), (.006, .005)], 'steel', axis=((-.0092, .118, .125), (-.0152, .118, .125)), seg=14, rfn=lambda t, z, r: r * (1 - .1 * abs(math.sin(7 * t))))
    # A2 rear sight: dual flip aperture between ears, windage knob (right), elevation drum
    for s in (1, -1):
        g.prism('rear_ear%d' % s, fillet([(-.022, .1495), (-.004, .1495), (-.005, .163), (-.021, .163)], .002, 2), s * .0058, s * .0092, 'anod', plane='zy', bevel=.0003)
    ap = g.prism('aperture', fillet([(-.016, .1495), (-.009, .1495), (-.009, .1625), (-.016, .1625)], .001, 2), -.0055, .0055, 'park', plane='zy', bevel=.0002)
    if not L:
        g.cut(ap, g.cyl('ap_hole', (0, .157, -.02), (0, .157, -.005), .0022, None, seg=12, part='__cut__'))
        g.lathe('windage', [(0, 0), (0, .0068), (.006, .0068), (.007, 0)], 'anod', axis=((-.0092, .143, -.006), (-.016, .143, -.006)), seg=18, rfn=lambda t, z, r: r * (1 - .09 * abs(math.sin(8 * t))))
    # ejection port + dust cover (part), brass deflector, forward assist (right side)
    g.prism('dust_cover', fillet([(.07, .052), (.122, .052), (.122, .072), (.07, .072)], .002, 2), -.0215, -.023, 'anod', plane='zy', part='dust_cover', bevel=.0003)
    if not L:
        g.zloft('deflector', [(.04, .003, .006, .088, -.022), (.048, .007, .008, .088, -.024), (.062, .006, .007, .086, -.024), (.066, .003, .004, .086, -.022)], 'anod', n=12)
        g.cyl('fwd_assist', (-.019, .086, -.012), (-.029, .082, .03), .0068, 'anod', seg=16)
        g.lathe('fa_button', [(0, .0062), (.006, .0062), (.007, .005), (.007, 0)], 'park', axis=((-.031, .0815, .028), (-.0325, .081, .036)), seg=14, rfn=lambda t, z, r: r * (1 - .1 * abs(math.sin(8 * t))))
    # charging handle (rear, under the carry handle)
    g.prism('charging_handle', fillet([(-.034, .094), (-.026, .094), (-.026, .106), (-.034, .106)], .0015, 2), -.0135, .0135, 'anod', plane='zy', part='charging_handle', bevel=.0004)
    g.prism('ch_latch', fillet([(-.036, .095), (-.03, .095), (-.03, .104), (-.036, .104)], .001, 2), .0135, .0175, 'anod', plane='zy', part='charging_handle', bevel=.0003)

    # ════════════ lower receiver: magwell, grip, A2 guard, selector, buttons ════════════
    low = fillet([(-.03, .045), (.152, .045), (.152, .032), (.145, -.003), (.065, -.003), (.06, .018), (.035, .02), (.0, .02), (-.012, .03), (-.03, .03)],
                 [.002, .002, .004, .004, .004, .004, .003, .003, .004, .003], 3)
    lo = g.prism('lower', low, -.0205, .0205, 'anod', plane='zy', bevel=.0006)
    g.cut(lo, g.box('magwell_hole', (0, .01, .104), (.026, .03, .072), None, part='__cut__'))
    if not L:
        for z, y in ((-.02, .038), (.135, .038)):
            g.lathe('pin%d' % int(z * 1000 + 100), [(0, .0028), (.0405, .0028)], 'steel', axis=((-.0205 - .0002, y, z), (.0205 + .0002, y, z)), seg=10, bevel=0.)
        g.lathe('mag_rel', [(0, .0048), (.003, .0048), (.0035, 0)], 'steel', axis=((-.0205, .028, .066), (-.024, .028, .066)), seg=14,
                rfn=lambda t, z, r: r * (1 - .06 * abs(math.sin(8 * t))))
        g.prism('bolt_catch', fillet([(.03, .04), (.048, .036), (.05, .052), (.034, .056)], .002, 2), .0205, .0235, 'anod', plane='zy', bevel=.0002)
        g.screw('pg_screw', (0, -.077, -.025), (0, -1, 0), .003, 'steel')
    # selector (left) with markings
    g.lathe('selector', [(0, .0055), (.002, .0055), (.0025, 0)], 'park', axis=((.0205, .06, .006), (.023, .06, .006)), seg=14, part='selector')
    g.box('sel_lever', (.0238, .06, .0), (.0016, .0045, .014), 'park', part='selector', r=.0015, bevel=0.)
    if not L:
        for k, (dy, dz) in enumerate(((.008, -.008), (.011, .002), (.006, .011))):
            g.box('selmk%d' % k, (.0207, .06 + dy, .006 + dz), (.0006, .0012, .0035), 'white', bevel=0.)
    g.vloft('grip', [(.032, .0115, .02, 0, .007), (.0, .0135, .025, 0, -.005), (-.022, .0142, .0262, 0, -.012), (-.035, .0138, .025, 0, -.016), (-.048, .0142, .026, 0, -.019),
                     (-.07, .0138, .0255, 0, -.026), (-.077, .0118, .021, 0, -.028)], 'gripblk', n=20, ex=.5, bevel=0.)
    g.sweep('guard', [(.002, .022, .07), (0, .0, .072), (0, -.006, .06), (0, -.007, .0), (0, .0, -.012)], .0028, 'anod', seg=8, ext=.0065, res=6)
    g.sweep('trigger', [(0, .028, .025), (0, .012, .027), (0, .002, .022), (0, -.003, .014)], .0026, 'steel', seg=8, res=5, ext=.0016, part='trigger')
    # 30-round aluminium STANAG
    R = []
    for i in range(11):
        q = i / 10; y = .035 + q * (-.1 - .035)
        R.append((y, .0123, .032, 0, .1 + .03 * q + .012 * q * q))
    R.append((-.105, .0133, .0345, 0, .145))
    g.vloft('mag', R, 'anod', n=20, ex=.22, part='mag', bevel=.0005)
    if not L:
        for s in (1, -1):
            for k in range(3):
                ys = .02 - k * .045
                q = (.035 - ys) / .135
                g.box('mrib%d%d' % (s, k), (s * .0124, ys, .1 + .03 * q + .012 * q * q + .0), (.0012, .03, .004), 'anod', part='mag', r=.0006, bevel=0.)

    # ════════════ A2 fixed stock + trapdoor buttplate + rear swivel ════════════
    rows = []
    for k in range(9):        # A2 stock: rounded section, narrow at the buffer, widening to the butt; straight comb, sloped toe line
        q = k / 8; z = -.022 + q * (-.264)
        top = .089 - .013 * q; bot = .023 - .112 * q - .012 * math.sin(PI * q)
        rows.append((z, .0165 + .005 * q ** .7, (top - bot) / 2, (top + bot) / 2, 0, .42 - .14 * q))
    rows.append((-.289, .0205, (.075 + .088) / 2, (.075 - .088) / 2, 0, .26))
    g.zloft('stock', rows, 'polyblk', n=28 if not L else 10, bevel=.0012)
    g.prism('buttplate', fillet([(-.288, .078), (-.297, .077), (-.297, -.088), (-.288, -.091)], .004, 3), -.022, .022, 'rubchk', plane='zy', bevel=.002, bseg=2)
    if not L:
        g.prism('trapdoor', fillet([(-.2965, .055), (-.2995, .055), (-.2995, -.03), (-.2965, -.03)], .0015, 2), -.012, .012, 'polyblk', plane='zy', bevel=.0004)
        g.screw('bp_scr', (0, .065, -.297), (0, 0, -1), .0025, 'steel'); g.screw('bp_scr2', (0, -.075, -.297), (0, 0, -1), .0025, 'steel')
        g.torus('rswivel', (0, -.075, -.26), .008, .0016, 'steel', axis='x', seg=14, rseg=6)
        g.box('rsw_base', (0, -.067, -.26), (.008, .006, .012), 'steel', r=.002)


notes = ('M16A2: rear aperture is real geometry with a 4.4 mm hole at y .157 (eye_rear), front post tip y .157 (eye_front z .55). '
         'part_charging_handle slides -Z; part_mag drops -Y; part_trigger/part_selector rotate about X; part_dust_cover hinges about Z (right side). '
         'anchor_mount = carry-handle T-scope point (0,.21,.07).')

if __name__ == '__main__':
    run('m16', build, notes=notes)

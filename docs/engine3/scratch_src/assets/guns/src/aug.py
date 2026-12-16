# aug.py — Steyr AUG A1 bullpup: olive polymer stock, big trigger-guard loop, folding foregrip, translucent magazine
# (real transmission material + brass rounds inside), 1.5x integral scope handle.
# Run: PYTHONPATH=<three>/pydeps312 blender -b --python-use-system-env --python aug.py [-- fast]
# Frame (game / bone 17): origin = right-fist centre on the pistol grip, +Z muzzle, +Y up, +X gun-left. Metres.
# Matches mod_guns.js R.aug: bore y .08, muzzle .43, stock z .105..-.365 (top y .10, butt hook y -.057), foregrip z .16 (h2),
# magazine z -.16..-.14 to y -.095, scope tube y .145 z -.1..+.1 (eye), legs to the receiver. Bbox .064 x .259 x .795.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_gun import *

BY = .08


def build(g):
    L = g.lod
    g.anchor('mz', (0, BY, .43)); g.anchor('h2', (0, -.015, .16)); g.anchor('eye_rear', (0, .145, -.1)); g.anchor('eye_front', (0, .145, .1))
    g.anchor('gl', (0, .165, .03)); g.anchor('butt', (0, 0, -.365))
    g.part('mag', (0, .01, -.158)); g.part('mag_rounds', (0, .01, -.158), parent='mag'); g.part('trigger', (0, .03, .055))
    g.part('foregrip', (0, .052, .165)); g.part('charging_handle', (.024, .096, .06))
    g.keep_material('mag', 'aug_mag_translucent', (.30, .17, .05), rough=.22, transmission=.65)

    # ════════════ barrel group ════════════
    fh = g.lathe('flash_hider', [(.38, .0085), (.385, .012), (.428, .012), (.43, .0105), (.43, .0058), (.425, .0052), (.38, .0052)], 'park', c=(0, BY), seg=24, loop=True, bevel=.0004)
    if not L:
        for k in range(6):
            a = 2 * PI * k / 6 + PI / 6; ca, sa = math.cos(a), math.sin(a); tx, ty = -sa, ca
            secs = [[(rr * ca + w * tx, BY + rr * sa + w * ty, z) for (w, z) in ((-.0022, .398), (.0022, .398), (.0022, .424), (-.0022, .424))] for rr in (.006, .016)]
            g.cut(fh, g.loft('fhs%d' % k, secs, None, part='__cut__'))
    g.lathe('barrel', [(.05, .0105), (.38, .0098)], 'park', c=(0, BY), seg=20, bevel=0.)
    g.lathe('gas_cyl', [(.14, .0), (.14, .0072), (.262, .0072), (.265, .006), (.265, 0)], 'park', c=(0, BY - .02), seg=16)
    g.lathe('gas_block', [(.25, .0115), (.272, .0115)], 'park', c=(0, BY - .008), seg=16, bevel=.0005)
    if not L:
        g.lathe('gas_reg', [(0, .0055), (.007, .0055), (.008, 0)], 'steel', axis=((-.011, BY - .012, .262), (-.019, BY - .012, .262)), seg=12, rfn=lambda t, z, r: r * (1 - .1 * abs(math.sin(5 * t))))
    g.lathe('barrel_ext', [(-.04, .0175), (-.035, .019), (.205, .019), (.212, .0172), (.22, .016)], 'anod', c=(0, BY + .002), seg=28, bevel=.0005)
    if not L:
        for z in (.12, .18):
            g.lathe('bx_ring%d' % int(z * 1000), [(z, .0195), (z + .006, .0195)], 'anod', c=(0, BY + .002), seg=28, bevel=0.)
    # folding vertical foregrip (part_foregrip, hinge at its top)
    g.box('fg_hinge', (0, .057, .165), (.016, .012, .03), 'polyod', r=.004)
    fgr = [(.053, .0125, .0145, 0, .165), (.03, .0128, .016, 0, .164), (-.01, .0134, .0165, 0, .162), (-.035, .0136, .0165, 0, .161), (-.048, .0128, .0155, 0, .160), (-.054, .011, .013, 0, .159)]
    g.vloft('foregrip', fgr, 'polyod', n=20, ex=.7, part='foregrip', bevel=0.)
    if not L:
        g.cyl('fg_pin', (-.0095, .057, .165), (.0095, .057, .165), .0028, 'steel', seg=10)

    # ════════════ olive stock body (one-piece polymer, bullpup) ════════════
    rows = [(.108, .012, .008, .076), (.104, .02, .016, .075), (.095, .027, .025, .072), (.07, .03, .029, .071), (.0, .031, .03, .07), (-.06, .032, .040, .060),
            (-.09, .0325, .045, .055), (-.2, .0325, .05, .05), (-.25, .0325, .05, .05), (-.262, .0325, .06, .04), (-.275, .0325, .078, .022),
            (-.35, .0325, .08, .02), (-.358, .031, .078, .02), (-.365, .028, .072, .021)]
    g.zloft('stock', [(z, hw, hh, yc, 0, .32) for (z, hw, hh, yc) in rows], 'polyod', n=36, bevel=0.)
    # butt plate (rubber) + sling slot
    g.zloft('buttcap', [(-.364, .028, .072, .021, 0, .32), (-.369, .027, .07, .021, 0, .32), (-.371, .024, .065, .021, 0, .32)], 'rubber', n=36, bevel=0.)
    if not L:
        # ejection port covers (both sides) + case deflector hump on the right
        for s in (1, -1):
            g.prism('port_cover%d' % s, fillet([(-.205, .06), (-.13, .06), (-.13, .085), (-.205, .085)], .004, 2), s * .0322, s * .0338, 'polyod', plane='zy', bevel=.0004)
        g.box('mag_rel', (0, -.0, -.185), (.016, .008, .012), 'polymer', r=.003)
        g.lathe('safety_xb', [(-.019, .0042), (.019, .0042)], 'polymer', axis=((-.019, .056, .022), (.019, .056, .022)), seg=12, bevel=0.)
        g.screw('bpscr', (.0325, -.02, -.33), (1, 0, 0), .003, 'steel'); g.screw('bpscr2', (-.0325, -.02, -.33), (-1, 0, 0), .003, 'steel')
    # grip (integral) + big trigger-guard loop
    g.vloft('grip', [(.05, .0125, .02, 0, .006), (.02, .0138, .023, 0, .0), (.0, .0145, .024, 0, -.002), (-.03, .0145, .0235, 0, -.007), (-.055, .014, .023, 0, -.011),
                     (-.063, .0118, .019, 0, -.013)], 'polyod', n=20, ex=.55, bevel=0.)
    g.band('guard', [(0, .052, .104), (0, .028, .092), (0, .0, .074), (0, -.035, .046), (0, -.058, .018), (0, -.066, -.004), (0, -.064, -.014)], .0085, .0055, 'polyod', n=40, sec=14, ex=.5, up=(1, 0, 0), bevel=0.)
    g.sweep('trigger', [(0, .045, .058), (0, .03, .06), (0, .02, .056), (0, .014, .048)], .003, 'polymer', seg=8, res=5, ext=.003, part='trigger')

    # ════════════ receiver top + scope handle (1.5x) ════════════
    g.zloft('receiver', [(-.125, .017, .006, .101, 0, .3), (-.12, .021, .009, .102, 0, .3), (.1, .021, .009, .102, 0, .3), (.108, .017, .006, .1, 0, .3)], 'anod', n=20, bevel=.0005)
    for a, b in (((0, .104, .098), (0, .132, .074)), ((0, .104, -.012), (0, .132, -.05))):
        g.band('leg%d' % int(a[2] * 1000), [a, b], .0062, .0175, 'anod', n=2, sec=14, ex=.4, up=(1, 0, 0))
    g.lathe('scope', [(-.1, .0155), (-.097, .0178), (-.09, .019), (.09, .019), (.096, .0178), (.1, .0162), (.1, .0)], 'anod', c=(0, .145), seg=36, bevel=.0005)
    g.lathe('scope_lf', [(.0998, 0), (.0998, .0155)], 'lens', c=(0, .145), seg=32, bevel=0.)
    g.lathe('eyepiece', [(-.118, .0), (-.118, .0135), (-.116, .0165), (-.104, .0172), (-.098, .0168), (-.098, 0)], 'rubber', c=(0, .145), seg=32, bevel=0.)
    g.lathe('scope_lr', [(-.1182, 0), (-.1182, .0118)], 'lens', c=(0, .145), seg=24, bevel=0.)
    # emergency iron sight notch on top of the scope housing
    g.prism('ridge', fillet([(-.07, .158), (.07, .158), (.06, .1655), (-.06, .1655)], .002, 2), -.0045, .0045, 'anod', plane='zy', bevel=.0003)
    # charging handle (left side) in its slot
    if not L:
        g.box('ch_slot', (.0215, .096, .02), (.0016, .006, .1), 'pblack', bevel=0.)
    g.prism('charging_handle', fillet([(.052, .09), (.068, .09), (.066, .103), (.054, .103)], .002, 2), .021, .032, 'polymer', plane='zy', part='charging_handle', bevel=.0005)

    # ════════════ translucent 30-round magazine (kept glTF transmission material) + brass rounds inside ════════════
    M = []
    for i in range(9):
        q = i / 8; M.append((.012 - q * .105, .0125, .033, 0, -.158 + .022 * q * q))
    M.append((-.097, .0132, .0345, 0, -.136))
    g.vloft('mag', M, None, n=20, ex=.3, part='mag', bevel=.0004)
    if not L:
        for k in range(7):        # staggered cartridges visible through the shell
            y = .004 - k * .0125; q = (.012 - y) / .105; zc = -.158 + .022 * q * q
            xo = .004 if k % 2 else -.004
            g.cyl('rnd%d' % k, (xo, y, zc - .026), (xo, y, zc + .018), .0047, 'brass', seg=10, part='mag_rounds', r1=.0044)
            g.lathe('bul%d' % k, [(0, .0029), (.008, .0018), (.012, 0)], 'copper', axis=((xo, y, zc + .018), (xo, y, zc + .03)), seg=10, part='mag_rounds', bevel=0.)


notes = ('AUG A1: part_mag uses its own glTF material with KHR_materials_transmission (amber translucent polymer); its child part_mag_rounds (brass) shares the atlas. '
         'part_foregrip hinge (0,.052,.165) folds about X; part_charging_handle slides -Z; part_trigger rotates about X. Scope eye line y .145.')

if __name__ == '__main__':
    run('aug', build, notes=notes)

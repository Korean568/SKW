# k14.py — K14 bolt-action sniper rifle (7.62x51) with suppressor, integral long-range scope and folding bipod.
# Run: PYTHONPATH=<three>/pydeps312 blender -b --python-use-system-env --python k14.py [-- fast]
# Frame (game / bone 17): origin = right-fist centre on the pistol grip, +Z muzzle, +Y up, +X gun-left. Metres.
# Matches mod_guns.js R.k14: bore y .07, suppressor z .74-.95 r .0225, fluted barrel z .2-.74, octagonal forend z .205-.435,
# top rail z -.03..+.43 (top y .109), scope axis y .137 z -.106..+.272, bolt handle on the right at z .03,
# bipod hinge (0,.035,.38) legs folded under the forend to z .585, thumbhole stock to z -.396. Bbox .092 x .282 x 1.346.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_gun import *

BY = .07      # bore axis
SY = .137     # scope axis


def build(g):
    L = g.lod
    g.anchor('mz', (0, BY, .95)); g.anchor('h2', (0, -.01, .3)); g.anchor('eye_rear', (0, SY, -.1)); g.anchor('eye_front', (0, SY, .27))
    g.anchor('gl', (0, .17, .05)); g.anchor('bip', (0, .035, .38)); g.anchor('butt', (0, 0, -.38))
    g.part('bolt', (0, BY, .03)); g.part('bipod', (0, .035, .38))
    g.part('bipod_l', (.013, .035, .38), parent='bipod'); g.part('bipod_r', (-.013, .035, .38), parent='bipod')
    g.part('mag', (0, .045, .065)); g.part('trigger', (0, .022, .018))

    # ════════════ barrel group ════════════
    # suppressor: mount collar, ribbed body, front cap with bore
    sp = [(.732, .0125), (.736, .0175), (.745, .0175), (.748, .021), (.752, .0225)]
    if not L:
        z = .77
        while z < .925:
            sp += [(z, .0225), (z + .002, .0213), (z + .005, .0213), (z + .007, .0225)]; z += .022
    sp += [(.944, .0225), (.95, .019), (.95, .0055), (.94, .0042), (.90, .0042)]
    g.lathe('suppressor', sp + [(.90, .0)], 'pblack', c=(0, BY), seg=28, bevel=.0005)
    if not L:
        g.lathe('supp_wrench', [(.752, .0232), (.762, .0232)], 'park', c=(0, BY), seg=8, phase=0., bevel=.0004)   # hex wrench flats
    # fluted heavy barrel (6 flutes)
    fl = (lambda t, z, r: r * (1 - .13 * max(0., math.cos(6 * t)) ** 8) if .2545 < z < .6955 else r) if not L else None
    g.lathe('barrel', [(.198, .0125), (.21, .012), (.25, .01205), (.255, .01205), (.695, .01085), (.70, .0108), (.734, .0105)], 'blued', c=(0, BY),
            seg=48 if not L else 10, rfn=fl, bevel=0.)
    # octagonal free-float forend with M-LOK slots and front sling cup
    oct_r = .0275 / math.cos(PI / 8)
    fe = g.lathe('forend', [(.203, .021), (.207, oct_r * .93), (.21, oct_r), (.43, oct_r), (.433, oct_r * .93), (.437, .02), (.437, .0132), (.203, .0132)],
                 'anod', c=(0, BY), seg=8, phase=PI / 8, loop=True, bevel=.0009, bseg=1)
    if not L:
        for s in (1, -1):
            for k in range(4):
                ct = g.box('mlok%d%d' % (s, k), (s * .0275, BY, .235 + k * .05), (.008, .007, .032), None, r=.0034, part='__cut__'); g.cut(fe, ct)
        for k in range(3):
            ct = g.box('mlokb%d' % k, (0, BY - .0275, .245 + k * .06), (.007, .008, .032), None, r=.0034, part='__cut__'); g.cut(fe, ct)
        g.lathe('qd_cup', [(0, 0), (0, .0062), (.006, .0062), (.006, 0)], 'park', axis=((.026, BY - .008, .41), (.032, BY - .008, .41)), seg=16)
    # barrel nut / receiver ring
    g.lathe('nut', [(.188, .0185), (.205, .0185)], 'park', c=(0, BY), seg=12, phase=0., bevel=.0005)

    # ════════════ receiver (round action) with ejection port, bolt visible inside ════════════
    rc = g.lathe('receiver', [(-.026, .0185), (-.022, .0225), (.19, .0225), (.192, .02), (.192, .0), (-.026, 0)], 'blued', c=(0, BY), seg=32, bevel=.0005)
    if not L:
        port = g.box('port', (-.018, BY + .006, .068), (.016, .02, .06), None, r=.004, part='__cut__'); g.cut(rc, port)
        # recoil lug / bottom metal under the receiver
        g.box('lug', (0, BY - .021, .18), (.03, .008, .012), 'park', r=.002)
    picatinny(g, 'rail', -.03, .43, .097)
    # ════════════ bolt (part_bolt): body visible through the port + handle + oversize knob + shroud ════════════
    g.lathe('bolt_body', [(-.03, .0095), (.12, .0095), (.122, .008)], 'steel', c=(0, BY), seg=20, part='bolt', bevel=0.)
    g.lathe('bolt_shroud', [(-.05, 0), (-.05, .012), (-.046, .0155), (-.03, .0155), (-.026, .014), (-.026, 0)], 'blued', c=(0, BY), seg=24, part='bolt')
    if not L:
        g.lathe('cock_ind', [(0, .0032), (.006, .0032), (.007, .0025), (.007, 0)], 'red', axis=((0, BY, -.05), (0, BY, -.057)), seg=10, part='bolt', bevel=0.)
    g.cyl('bolt_handle', (-.006, BY + .002, .03), (-.05, .057, .03), .0045, 'blued', seg=12, r1=.0038, part='bolt')
    knob = [(0, .004), (.002, .0075), (.006, .0095), (.016, .0095), (.02, .0075), (.022, 0)]
    g.lathe('bolt_knob', knob, 'park', axis=((-.048, .058, .03), (-.068, .047, .03)), seg=20, part='bolt',
            rfn=(lambda t, z, r: r * (1 - .06 * (abs(math.sin(8 * t)) ** 2))) if not L else None, bevel=0.)

    # ════════════ 5-round box magazine (part_mag) + trigger (part_trigger) + guard ════════════
    g.vloft('mag', [(.046, .0125, .0235, 0, .066), (-.055, .0125, .0235, 0, .068), (-.058, .0135, .025, 0, .068), (-.064, .0115, .022, 0, .068)], 'anod', n=16, ex=.25, part='mag', bevel=.0006)
    if not L:
        g.box('mag_rib', (.0128, -.005, .068), (.0012, .08, .006), 'anod', part='mag', r=.0005, bevel=0.)
        g.box('mag_rib2', (-.0128, -.005, .068), (.0012, .08, .006), 'anod', part='mag', r=.0005, bevel=0.)
        g.screw('mag_base', (0, -.064, .068), (0, -1, 0), .0035, 'steel', part='mag')
    g.sweep('trigger', [(0, .03, .022), (0, .012, .022), (0, -.002, .017), (0, -.008, .009)], .0028, 'steel', seg=8, res=5, ext=.0015, part='trigger')
    g.sweep('guard', [(0, .032, .05), (0, .004, .052), (0, -.009, .04), (0, -.011, .0), (0, -.006, -.012), (0, .02, -.018)], .0035, 'anod', seg=10, ext=.004, res=6)
    g.prism('chassis', fillet([(.205, .041), (.205, .060), (-.024, .060), (-.024, .03), (-.005, .028), (.042, .028), (.042, .035), (.094, .035), (.12, .04)],
                               [.002, .003, .004, .006, .006, .002, .002, .003, .003], 3), -.0205, .0205, 'polymer', plane='zy', bevel=.002, bseg=2)

    # ════════════ thumbhole stock (polymer) + grip + cheek riser + butt pad + monopod ════════════
    # "C"-shaped thumbhole stock: comb, butt and lower bar in one silhouette; the stippled grip closes the C at the front
    C = [(-.012, .061), (-.036, .089), (-.30, .092), (-.372, .095), (-.374, -.097), (-.34, -.103), (-.11, -.104), (-.05, -.113), (-.04, -.094),
         (-.08, -.077), (-.27, -.071), (-.302, -.048), (-.298, .022), (-.268, .047), (-.075, .046), (-.042, .036), (-.03, .045)]
    rad = [.004, .025, .03, .008, .004, .008, .03, .01, .008, .02, .025, .02, .02, .025, .02, .006, .004]
    st = g.prism('stock', fillet(C, rad, 4), -.0205, .0205, 'polymer', plane='zy', bevel=.0035, bseg=3, angle=40)
    if not L:
        # lightening recesses on the butt sides
        for s in (1, -1):
            rc2 = g.prism('butt_rec%d' % s, fillet([(-.318, -.068), (-.358, -.074), (-.358, .072), (-.318, .066)], .008, 3), s * .0185, s * .026, None, plane='zy', part='__cut__'); g.cut(st, rc2)
    g.vloft('grip', [(.045, .0135, .021, 0, -.004), (.02, .0145, .024, 0, -.011), (-.01, .0155, .026, 0, -.018), (-.04, .016, .027, 0, -.024), (-.07, .0158, .026, 0, -.030),
                     (-.095, .0148, .024, 0, -.034), (-.106, .0132, .022, 0, -.036), (-.110, .012, .019, 0, -.036)], 'stipple', n=20, ex=.45, bevel=0.)
    # adjustable cheek riser on two posts
    g.prism('cheek', fillet([(-.125, .096), (-.262, .096), (-.262, .108), (-.25, .113), (-.135, .113), (-.125, .107)], .004, 3), -.016, .016, 'polymer', plane='zy', bevel=.0025, bseg=2)
    for z in (-.15, -.235):
        g.cyl('cpost%d' % int(-z * 1000), (0, .088, z), (0, .097, z), .0042, 'steel', seg=12)
    if not L:
        g.lathe('cknob', [(0, 0), (0, .0065), (.008, .0065), (.009, 0)], 'park', axis=((-.021, .085, -.19), (-.031, .085, -.19)), seg=16,
                rfn=lambda t, z, r: r * (1 - .1 * abs(math.sin(6 * t))))
    # rubber butt pad on a spacer
    g.prism('spacer', fillet([(-.372, .094), (-.38, .094), (-.38, -.097), (-.372, -.097)], .003, 2), -.0215, .0215, 'anod', plane='zy', bevel=.0008)
    g.prism('buttpad', fillet([(-.38, .094), (-.392, .093), (-.396, .07), (-.396, -.075), (-.392, -.098), (-.38, -.099)], .006, 3), -.023, .023, 'rubber', plane='zy', bevel=.003, bseg=2)
    # rear monopod nub
    g.lathe('monopod', [(0, .008), (.022, .008), (.024, .0065), (.026, 0)], 'park', axis=((0, -.094, -.30), (0, -.12, -.30)), seg=16)
    if not L:
        g.lathe('mono_ring', [(0, .0105), (.007, .0105)], 'rubber', axis=((0, -.098, -.30), (0, -.105, -.30)), seg=16, rfn=lambda t, z, r: r * (1 - .08 * abs(math.sin(9 * t))), bevel=0.)
        # sling QD sockets
        g.lathe('qd_rear', [(0, 0), (0, .0062), (.005, .0062), (.005, 0)], 'park', axis=((.0205, -.08, -.33), (.0255, -.08, -.33)), seg=16)

    # ════════════ scope (integral: rings, tube, turrets, bells, lenses) ════════════
    sc = [(-.106, .0175), (-.104, .0205), (-.098, .0225), (-.072, .0225), (-.07, .0215), (-.06, .0215), (-.058, .0225), (-.042, .0225), (-.035, .0175), (-.03, .015),
          (.152, .015), (.17, .0235), (.18, .0265), (.262, .0275), (.27, .028), (.272, .0255), (.272, .023), (.266, .0225)]
    g.lathe('scope', sc + [(.266, .0)], 'anod', c=(0, SY), seg=40, bevel=.0005)
    g.lathe('lens_f', [(.2655, .0), (.2655, .0226)], 'lens', c=(0, SY), seg=40, bevel=0.)
    g.lathe('eyepiece', [(-.106, .0), (-.106, .0176), (-.102, .0182), (-.102, .0)], 'lens', c=(0, SY), seg=32, bevel=0.)
    if not L:
        g.lathe('mag_ring', [(-.068, .0225), (-.066, .0236), (-.050, .0236), (-.048, .0225)], 'rubber', c=(0, SY), seg=40,
                rfn=lambda t, z, r: r * (1 - .025 * abs(math.sin(14 * t))), bevel=0.)
        g.lathe('eyecup', [(-.098, .0226), (-.096, .0234), (-.082, .0234), (-.08, .0226)], 'rubber', c=(0, SY), seg=40, bevel=0.)
    # turret saddle + elevation (top), windage (right, -X), parallax (left, +X)
    g.zloft('saddle', [(.04, .012, .012, SY, 0, .3), (.046, .0185, .0185, SY, 0, .3), (.094, .0185, .0185, SY, 0, .3), (.1, .012, .012, SY, 0, .3)], 'anod', n=24, bevel=.0006)
    knurl = (lambda t, z, r: r * (1 - .045 * abs(math.sin(16 * t)))) if not L else None
    g.lathe('t_elev_base', [(0, .0095), (.004, .0095)], 'anod', axis=((0, SY + .017, .07), (0, SY + .021, .07)), seg=24)
    g.lathe('t_elev', [(0, .011), (.009, .011), (.0095, .0105), (.0095, 0)], 'anod', axis=((0, SY + .021, .07), (0, SY + .0305, .07)), seg=32, rfn=knurl)
    g.lathe('t_wind_base', [(0, .0095), (.004, .0095)], 'anod', axis=((-.017, SY, .07), (-.021, SY, .07)), seg=24)
    g.lathe('t_wind', [(0, .0105), (.008, .0105), (.009, .0095), (.009, 0)], 'anod', axis=((-.021, SY, .07), (-.03, SY, .07)), seg=32, rfn=knurl)
    g.lathe('t_par', [(0, .0085), (.009, .0085), (.0095, .0075), (.0095, 0)], 'anod', axis=((.017, SY, .07), (.0265, SY, .07)), seg=24, rfn=knurl)
    if not L:
        for k in range(12):      # elevation index marks (white)
            a = 2 * PI * k / 12
            g.box('emk%d' % k, (.0108 * math.sin(a), SY + .028, .07 + .0108 * math.cos(a)), (.0008, .0025, .0008), 'white', bevel=0.)
        g.box('wmk', (-.026, SY + .0105, .07), (.006, .0006, .0008), 'white', bevel=0.)
    # rings + bases clamped to the rail
    for z in (.02, .12):
        g.lathe('ring%d' % int(z * 1000), [(z - .008, .0152), (z - .008, .0172), (z - .006, .0186), (z + .006, .0186), (z + .008, .0172), (z + .008, .0152)],
                'anod', c=(0, SY), seg=32, loop=True, bevel=.0004)
        g.prism('rbase%d' % int(z * 1000), fillet([(-.012, .109), (.012, .109), (.0095, .128), (-.0095, .128)], .002, 2), z - .008, z + .008, 'anod', plane='xy', bevel=.0006)
        g.box('rclamp%d' % int(z * 1000), (.0135, .106, z), (.006, .012, .014), 'anod', r=.002)
        if not L:
            g.screw('rcs%d' % int(z * 1000), (.0165, .106, z), (1, 0, 0), .0032, 'steel', h=.0016)
            for s in (1, -1):
                g.screw('rtop%d%d' % (int(z * 1000), s), (s * .012, SY + .0168, z), (s * .55, 1, 0), .0022, 'steel')

    # ════════════ bipod (folded under the forend; part_bipod swings about X through bip, legs splay) ════════════
    g.box('bip_mount', (0, .036, .38), (.026, .016, .022), 'park', r=.003)
    g.box('bip_yoke', (0, .033, .38), (.036, .01, .016), 'park', r=.003, part='bipod')
    if not L:
        g.cyl('bip_pin', (-.02, .033, .38), (.02, .033, .38), .0035, 'steel', seg=12, part='bipod')
        g.lathe('bip_knob', [(0, 0), (0, .006), (.007, .006), (.008, 0)], 'park', axis=((0, .028, .385), (0, .018, .385)), seg=14, part='bipod', rfn=lambda t, z, r: r * (1 - .1 * abs(math.sin(5 * t))))
    for s, pn in ((1, 'bipod_l'), (-1, 'bipod_r')):
        x = s * .013
        g.cyl('leg_up%d' % s, (x, .033, .388), (x, .031, .505), .0062, 'park', seg=14, part=pn)
        g.cyl('leg_lo%d' % s, (x, .031, .49), (x, .030, .578), .0046, 'steel', seg=12, part=pn)
        g.lathe('foot%d' % s, [(0, 0), (0, .0062), (.006, .0065), (.009, .004), (.009, 0)], 'rubber', axis=((x, .030, .576), (x, .030, .585)), seg=14, part=pn)
        if not L:
            g.lathe('leg_col%d' % s, [(0, .0072), (.008, .0072)], 'park', axis=((x, .031, .49), (x, .031, .498)), seg=14, part=pn)


notes = ('K14 bolt-action sniper: fluted barrel + suppressor, octagonal M-LOK forend, integral scope (eye_rear/eye_front on the scope axis y .137). '
         'part_bolt origin on the bore (0,.07,.03): lift = rotate about local +Z (−1.05 rad), cycle = translate −Z .08. '
         'part_bipod origin = hinge (0,.035,.38): unfold = rotate about local X; children part_bipod_l/_r (pivots x ±.013) splay about local Z. '
         'part_mag (0,.045,.065) drops along −Y; part_trigger (0,.022,.018) rotates about X. anchor_butt = (0,0,butt z).')

if __name__ == '__main__':
    run('k14', build, notes=notes)

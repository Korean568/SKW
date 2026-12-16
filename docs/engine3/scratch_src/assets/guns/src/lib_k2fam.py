# lib_k2fam.py — shared Daewoo K2-family parts (K2C1 and later K2 variants): barrel/front sight/gas, upper receiver,
# lower receiver + controls, A2-style grip, STANAG magazine, charging handle, Picatinny rails.
# Same code as k2.py (which stays standalone), parametrised by muzzle z, gas-tube start, sight heights and receiver top.
import math
from lib_hs import fillet, rrect, PI


def front(g, Y=.075, mz=.66, g0=.37, post_top=.143):
    """barrel, K2 compensator, front-sight tower (post tip on the sight line), gas cylinder + regulator"""
    d = mz - .66
    g.lathe('barrel', [(.17, .0118), (.386, .0118), (.388, .0104), (.47, .0101), (.53, .0097), (.6 + d, .0090), (.607 + d, .0084), (.616 + d, .0084), (.616 + d, 0)],
            'parker', segs=24, c=(0, Y))
    fh = g.lathe('flash_hider', [(z + d, r) for z, r in [(.607, .0096), (.6085, .0115), (.6575, .0115), (.66, .0104), (.66, .0056), (.6585, .0050), (.622, .0050), (.622, 0)]],
                 'parker', segs=24, c=(0, Y), bevel=0)
    g.cut_many(fh, [g.box('cut', (math.cos(math.radians(th)) * .0112, Y + math.sin(math.radians(th)) * .0112, .6355 + d), (.0013, .004, .0145), 'parker', rz=th - 90)
                    for th in (90, 45, 135, 8, 172)])
    e = post_top - .143
    g.lathe('fs_collar', [(.474, .0128), (.4745, .0138), (.5255, .0138), (.526, .0128)], 'parker', segs=28, c=(0, Y), cap=True)
    g.prism('fs_tower', fillet([(.476, .074), (.524, .074), (.524, .1), (.517, .1105), (.483, .1105), (.476, .1)], [0, 0, .003, .002, .002, .003]),
            .0122, 'parker', bevel=.0007)
    g.lathe('gas_housing', [(.468, .0072), (.47, .0086), (.53, .0086), (.532, .0072)], 'parker', segs=24, c=(0, .103))
    for s in (1, -1):
        ear = fillet([(.486, .104), (.514, .104), (.5115, .1465 + e), (.506, .1475 + e), (.494, .1475 + e), (.4885, .1465 + e)], [0, 0, .0015, .001, .001, .0015])
        g.prism('fs_ear', ear, .0013, 'parker', x=s * .0108, bevel=.0004)
    g.box('fs_post', (0, (.1046 + post_top) / 2, .5), (.00105, (post_top - .1046) / 2, .00105), 'parker', bevel=.0002)
    g.cyl('fs_post_base', (0, .108, .5), (0, .113, .5), .0028, 'parker', segs=12)
    g.box('bayonet_lug', (0, .0575, .507), (.0045, .0055, .0175), 'parker', bevel=.0005)
    g.ring('swivel_f', (0, .047, .489), 'x', .0075, .0012, 'parker')
    g.cyl('swivel_f_pin', (-.005, .0545, .489), (.005, .0545, .489), .0018, 'parker', segs=10)
    g.lathe('gas_cyl', [(g0, .0058), (g0 + .002, .0064), (.47, .0064), (.472, .006)], 'parker', segs=20, c=(0, .103))
    g.lathe('gas_reg', [(.531, .0058), (.533, .006), (.541, .006), (.543, .0045), (.543, 0)], 'parker', segs=20, c=(0, .103))
    g.box('gas_reg_lever', (.0, .108, .538), (.0012, .0045, .0025), 'parker', bevel=.0002)
    g.cyl('fs_crosspin', (-.0125, .088, .51), (.0125, .088, .51), .0016, 'steel', segs=10)
    g.cyl('fs_crosspin2', (-.0125, .088, .49), (.0125, .088, .49), .0016, 'steel', segs=10)


def upper(g, top=.1157, z1=.176):
    """upper receiver (side profile x rounded section), ejection port, charging-handle slot"""
    side = fillet([(-.046, .074), (z1, .074), (z1, top - .0042), (z1 - .007, top), (-.031, top), (-.046, top - .0082)], [0, 0, .003, .004, .006, .002])
    up = g.prism('upper', side, .03, 'anodized', bevel=.0008)
    sect = rrect(.0215, .068, .12, rt=.0095, rb=.0006, n=5)
    g.intersect(up, g.loft('upper_x', [(-.06, sect), (.21, sect)], 'anodized'))
    g.cut(up, g.box('cut', (-.0225, .0935, .053), (.0042, .0082, .0235), 'anodized'))      # ejection port (right)
    g.cut(up, g.box('cut', (-.0225, .1003, .131), (.0032, .0026, .041), 'anodized'))       # charging-handle slot (right)
    g.cyl('port_hinge', (-.0213, .0838, .026), (-.0213, .0838, .081), .0011, 'steel', segs=8)
    return up


def pic_rail(g, z0, z1, r, ang=0.0, Y=.075, cx=0.0, slots=True, node='body', mat='anodized', bevel=0.0):
    """MIL-STD-1913 rail along Z: base at distance r from (cx, Y), facing direction ang (deg: 0 up, 90 right(-X), -90 left, 180 down)."""
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    loc = [(-.008, 0), (.008, 0), (.008, .0012), (.0106, .0026), (.0106, .0036), (.0094, .0048), (-.0094, .0048), (-.0106, .0036), (-.0106, .0026), (-.008, .0012)]
    def T(px, py): return (cx + px * ca - (py + r) * sa, Y + px * sa + (py + r) * ca)
    sec = [T(px, py) for px, py in loc]
    rl = g.loft('pic_rail', [(z0, sec), (z1, sec)], mat, node=node, bevel=bevel, segs=1)   # edges come from the baked bevel mask
    if slots:
        cuts = []
        z = z0 + .006
        while z < z1 - .004:
            px, py = T(0, .0048)
            cuts.append(g.box('cut', (px, py, z), (.012, .0022, .00265), mat, rz=ang))
            z += .01
        g.cut_many(rl, cuts)
    return rl


def lower(g):
    low = fillet([(-.046, .0748), (.176, .0748), (.176, .059), (.165, .051), (.157, .036), (.06, .036), (.03, .0345), (-.022, .0345), (-.037, .045), (-.046, .059)],
                 [0, 0, .003, .004, .003, .002, .002, .006, .004, .003])
    g.prism('lower', low, .0235, 'anodized', bevel=.0008)
    mw = fillet([(.057, .037), (.161, .037), (.161, .007), (.1655, .0005), (.1655, -.0045), (.0545, -.0045), (.0545, .0005), (.059, .007)],
                [0, 0, .002, .002, .0015, .0015, .002, .002])
    mwo = g.prism('magwell', mw, .0168, 'anodized', bevel=.0007, taper=lambda z, y: 1.07 if y < .004 else 1.0)
    g.cut(mwo, g.box('cut', (0, -.004, .11), (.0128, .012, .036), 'anodized'))   # mouth of the well (mag sits inside)
    outer = [(.0665, .036), (.0675, .0), (.0635, -.0092), (.0555, -.0118), (.0265, -.0118), (.0175, -.0082)]
    inner = [(.0225, -.0042), (.0285, -.0074), (.0535, -.0074), (.0592, -.0048), (.0628, .0005), (.0618, .036)]
    g.prism('trigger_guard', fillet(outer + inner, [.002, .003, .004, .003, .004, .002, .002, .003, .002, .003, .003, .001]), .0058, 'anodized', bevel=.0007)
    for z in (-.034, .168):
        for s in (1, -1):
            g.screw('pin', (s * .0235, .062, z), (s, 0, 0), .0033, 'parker', slot=False, h=.0009)
    g.cyl('mag_release', (-.0232, .0505, .0675), (-.0268, .0505, .0675), .0045, 'parker', segs=18)
    g.ring('mag_release_fence', (-.0237, .0505, .0675), 'x', .0063, .0011, 'anodized')
    g.prism('bolt_catch', fillet([(.128, .057), (.15, .057), (.153, .066), (.13, .0705)], .0015), 0, 'parker', xs=(.0232, .0262), bevel=.0004)
    g.screw('lower_screw', (.0235, .046, .145), (1, 0, 0), .0022, 'steel')
    g.screw('lower_screw2', (-.0235, .046, .145), (-1, 0, 0), .0022, 'steel')

    # selector lever (left) — rotates about +X through its axle
    g.pivot('part_selector', (.0235, .061, .008))
    g.cyl('sel_axle', (.0225, .061, .008), (.0262, .061, .008), .0042, 'parker', segs=16, node='part_selector')
    g.prism('sel_lever', fillet([(.004, .0645), (.012, .0646), (.031, .0688), (.0325, .0645), (.012, .0574), (.004, .0575)], [.002, 0, .002, .002, 0, .002]),
            0, 'parker', xs=(.0255, .0282), node='part_selector', bevel=.0004)
    # trigger — rotates about +X through its pin
    g.pivot('part_trigger', (0, .04, .036))
    g.prism('trigger', fillet([(.0322, .037), (.0405, .037), (.0412, .026), (.0392, .0145), (.0355, .0065), (.0312, .0028), (.0292, .0048), (.0328, .0128),
                               (.0348, .0222), (.0342, .031)], [0, 0, .002, .004, .003, .0012, .0012, .003, .004, .002]), .0027, 'steel', node='part_trigger', bevel=.0004)
    g.cyl('trigger_pin', (-.0236, .04, .036), (.0236, .04, .036), .0018, 'steel', segs=10)


def grip(g):
    def grip_sec(y):
        zc = -.005 + .32 * y
        hw = .0142 - .0018 * max(0, (y - .015) / .02) - .0022 * max(0, (-.06 - y) / .02)
        df = .0238 + .0036 * math.exp(-((y + .03) / .009) ** 2) - .0014 * math.exp(-((y + .012) / .006) ** 2)
        db = .0232 - .004 * max(0, (y - .012) / .022) + .0012 * math.exp(-((y + .055) / .012) ** 2)
        pts = []
        for k in range(24):
            a = 2 * PI * k / 24
            c, s = math.cos(a), math.sin(a)
            p = .62
            x = hw * math.copysign(abs(c) ** p, c)
            z = zc + (df if s > 0 else db) * math.copysign(abs(s) ** p, s)
            pts.append((x, z))
        return pts
    ys = [.036, .028, .018, .008, -.002, -.012, -.022, -.032, -.042, -.052, -.062, -.07, -.0755, -.0785]
    rows = []
    for y in ys:
        sec = grip_sec(y)
        if y < -.074:   # rounded bottom: shrink the last sections
            k = .82 if y > -.077 else .55
            zc = -.005 + .32 * y
            sec = [(x * k, zc + (z - zc) * (k + .12)) for x, z in sec]
        rows.append((y, sec))
    g.vloft('grip', rows, 'grip', bevel=0)


def mag(g):
    g.pivot('part_mag', (0, .035, .105))
    def mz(q): return .105 + .03 * q + .012 * q * q
    def my(q): return .035 - .135 * q
    F = [(mz(i / 12) + .033, my(i / 12)) for i in range(13)]
    B = [(mz(i / 12) - .033, my(i / 12)) for i in range(13)]
    g.prism('mag', fillet(F + list(reversed(B)), .0015, 2), .0114, 'mag', node='part_mag', bevel=.0006)
    for (o0, o1) in ((-.024, -.014), (.004, .016)):      # pressed stiffening ribs on both sides
        P0 = [(mz(i / 10) + o0, my(i / 10)) for i in range(1, 10)]
        P1 = [(mz(i / 10) + o1, my(i / 10)) for i in range(1, 10)]
        rib = fillet(P0 + list(reversed(P1)), .002, 1)
        g.prism('mag_rib', rib, 0, 'mag', xs=(.0108, .0122), node='part_mag', bevel=.0004, segs=1)
        g.prism('mag_rib', rib, 0, 'mag', xs=(-.0122, -.0108), node='part_mag', bevel=.0004, segs=1)
    zb = mz(1.0)
    fp = fillet([(zb - .0365, -.0985), (zb + .0385, -.0985), (zb + .0385, -.1062), (zb - .0365, -.1062)], [.001, .002, .002, .001])
    g.prism('mag_floor', fp, .0134, 'mag', node='part_mag', bevel=.0006)


def charging(g, x1=-.0447):
    """charging handle + bolt face; x1 = outer end of the knob (K2C1 uses a short knob to stay inside its .066 width)"""
    g.pivot('part_charging_handle', (-.0215, .1003, .12))
    g.box('ch_stem', (-.0262, .1003, .12), (.0058, .0022, .0036), 'steel', node='part_charging_handle', bevel=.0004)
    g.cyl('ch_knob', (-.0305, .1003, .12), (x1, .1003, .12), .0054, 'grip', segs=20, node='part_charging_handle', bevel=.0008, bsegs=3)
    g.box('bolt_face', (-.0182, .0935, .053), (.0012, .0074, .022), 'steel', node='part_charging_handle', bevel=.0003)
    g.cyl('bolt_lug', (-.0195, .0935, .045), (-.0195, .0935, .062), .0022, 'steel', segs=10, node='part_charging_handle')

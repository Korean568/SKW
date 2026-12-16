# lib_k2.py — shared K2-family parts (K2C, K2A) in the game frame, built with lib_gun primitives.
# Mirrors the mod_guns.js helpers k2front / k2rx / pgrip / guard / stanag / m4stock / hinge / rail / quad with real-gun detail.
import math
from lib_gun import *

BY = .075


def k2front(g, b0, fs, mz, g0, hider_z=None, hider_r=.0115):
    """barrel, A2-style birdcage, gas block + front-sight tower with ears and post, twin gas tubes"""
    L = g.lod
    hz = mz if hider_z is None else hider_z
    g.lathe('barrel', [(b0, .011), (fs, .0105), (fs + .03, .0092), (hz - .045, .0085)], 'park', c=(0, BY), seg=24, bevel=0.)
    fh = g.lathe('hider', [(hz - .05, .0072), (hz - .05, .0088), (hz - .046, hider_r), (hz - .003, hider_r), (hz, hider_r * .82), (hz, .0055), (hz - .006, .0047), (hz - .05, .0047)],
                 'park', c=(0, BY), seg=28, loop=True, bevel=.0004)
    if not L:
        for k in range(5):
            a = PI / 2 + (k - 2) * PI / 5; ca, sa = math.cos(a), math.sin(a); tx, ty = -sa, ca
            secs = [[(rr * ca + w * tx, BY + rr * sa + w * ty, z) for (w, z) in ((-.0025, hz - .034), (.0025, hz - .034), (.0025, hz - .008), (-.0025, hz - .008))] for rr in (.006, .02)]
            g.cut(fh, g.loft('hslot%d' % k, secs, None, part='__cut__'))
    # gas block + sight tower
    tw = fillet([(fs - .022, BY - .02), (fs + .022, BY - .02), (fs + .022, BY + .014), (fs + .012, BY + .032), (fs - .012, BY + .032), (fs - .022, BY + .014)], [.003, .003, .004, .003, .003, .004], 3)
    g.prism('fsb', tw, -.012, .012, 'park', plane='zy', bevel=.0008)
    for s in (1, -1):
        g.prism('ear%d' % s, fillet([(fs - .01, BY + .03), (fs + .006, BY + .03), (fs + .004, BY + .072), (fs - .008, BY + .072)], .002, 2), s * .0088, s * .0122, 'park', plane='zy', bevel=.0003)
    g.prism('fpost', [(fs - .004, BY + .03), (fs, BY + .03), (fs - .0006, BY + .064), (fs - .0032, BY + .064)], -.0018, .0018, 'park', plane='zy', bevel=.0002)
    g.lathe('gas_tube', [(g0, .006), (fs - .02, .006)], 'park', c=(0, BY + .028), seg=14, bevel=0.)
    if not L:
        g.lathe('gas_tube2', [(g0 + .01, .0045), (fs - .02, .0045)], 'park', c=(.012, BY + .014), seg=12, bevel=0.)
        g.box('bayo_lug', (0, BY - .025, fs + .008), (.006, .012, .014), 'park', r=.0015)
        g.cyl('fsb_pin', (-.0122, BY + .005, fs - .012), (.0122, BY + .005, fs - .012), .0016, 'steel', seg=8)


def receiver(g, z0, z1, top=.11, rail_z=None, rail_y=.11):
    """upper + lower receiver (aluminium), mag well, ejection port, forward assist, bolt catch, mag release, pins"""
    L = g.lod
    g.zloft('upper', [(z0 - .004, .021, .021, (top + .066) / 2, 0, .3), (z0, .025, (top - .066) / 2, (top + .066) / 2, 0, .22), (z1, .025, (top - .066) / 2, (top + .066) / 2, 0, .22),
                      (z1 + .008, .022, (top - .07) / 2, (top + .066) / 2, 0, .3)], 'anod', n=24, bevel=.0006)
    low = fillet([(z0, .066), (z1 - .015, .066), (z1 - .015, .045), (.158, .045), (.152, .002), (.06, .002), (.055, .02), (.035, .024), (.0, .024), (-.012, .03), (z0, .034)],
                 [.002, .002, .002, .004, .004, .004, .004, .003, .003, .004, .003], 3)
    lo = g.prism('lower', low, -.0225, .0225, 'anod', plane='zy', bevel=.0006)
    g.cut(lo, g.box('magwell_hole', (0, .0, .105), (.027, .03, .072), None, part='__cut__'))
    if not L:
        for z, y in ((z0 + .012, .05), (z1 - .03, .052)):
            g.lathe('pin%d' % int(z * 1000 + 100), [(0, .0028), (.0455, .0028)], 'steel', axis=((-.0228, y, z), (.0228, y, z)), seg=10, bevel=0.)
        g.lathe('mag_rel', [(0, .005), (.003, .005), (.0035, 0)], 'steel', axis=((-.0225, .03, .07), (-.026, .03, .07)), seg=14)
        g.prism('bolt_catch', fillet([(.03, .042), (.048, .038), (.05, .056), (.034, .06)], .002, 2), .0225, .0255, 'anod', plane='zy', bevel=.0002)
        # ejection port + brass deflector + forward assist on the right
        g.box('port', (-.0252, .088, .1), (.001, .018, .055), 'pblack', r=.002, bevel=0.)
        g.zloft('deflector', [(.045, .003, .006, .1, -.024), (.052, .007, .008, .1, -.026), (.066, .006, .007, .099, -.026), (.07, .003, .004, .099, -.024)], 'anod', n=12)
        g.cyl('fwd_assist', (-.021, .097, z0 + .02), (-.031, .093, z0 + .055), .0068, 'anod', seg=16)
        g.lathe('fa_button', [(0, .0062), (.006, .0062), (.007, .005), (.007, 0)], 'park', axis=((-.032, .0925, z0 + .053), (-.034, .092, z0 + .06)), seg=14)


def selector_trigger(g):
    g.lathe('selector', [(0, .0055), (.002, .0055), (.0025, 0)], 'park', axis=((.0225, .058, .008), (.025, .058, .008)), seg=14, part='selector')
    g.box('sel_lever', (.0258, .058, .002), (.0016, .0045, .014), 'park', part='selector', r=.0015, bevel=0.)
    if not g.lod:
        for k, (dy, dz) in enumerate(((.008, -.008), (.011, .002), (.006, .011))):
            g.box('selmk%d' % k, (.0228, .058 + dy, .008 + dz), (.0006, .0012, .0035), 'white', bevel=0.)
    g.sweep('trigger', [(0, .03, .027), (0, .014, .029), (0, .004, .024), (0, -.001, .016)], .0026, 'steel', seg=8, res=5, ext=.0016, part='trigger')
    g.sweep('guard', [(.0, .024, .072), (0, .0, .074), (0, -.006, .062), (0, -.006, .0), (0, .0, -.012)], .0028, 'anod', seg=8, ext=.0065, res=6)


def pgrip(g, z=-.005, rk=.3):
    g.vloft('grip', [(.032, .0125, .02, 0, z + .012), (.0, .0142, .025, 0, z), (-.02, .0148, .0262, 0, z - .006), (-.04, .015, .027, 0, z - .04 * rk), (-.055, .0148, .0265, 0, z - .055 * rk),
                     (-.07, .0145, .026, 0, z - .07 * rk), (-.077, .011, .02, 0, z - .075 * rk)], 'gripblk', n=20, ex=.5, bevel=0.)
    if not g.lod:
        g.screw('pg_screw', (0, -.077, z - .075 * rk), (0, -1, 0), .003, 'steel')


def stanag(g, z=.105, mat='anod'):
    R = []
    for i in range(11):
        q = i / 10; y = .035 + q * (-.1 - .035)
        R.append((y, .0123, .032, 0, z + .03 * q + .012 * q * q))
    R.append((-.106, .0133, .0345, 0, z + .043))
    g.vloft('mag', R, mat, n=20, ex=.22, part='mag', bevel=.0005)
    if not g.lod:
        for s in (1, -1):
            for k in range(3):
                ys = .02 - k * .045; q = (.035 - ys) / .135
                g.box('mrib%d%d' % (s, k), (s * .0124, ys, z + .03 * q + .012 * q * q), (.0012, .03, .004), mat, part='mag', r=.0006, bevel=0.)


def rail(g, name, z0, z1, y0):
    picatinny(g, name, z0, z1, y0)


def quad(g, z0, z1, s=.029, slots=True, covers=False):
    """quad-rail handguard (square tube with 4 rails); slots = side lightening slots"""
    L = g.lod
    q = g.zloft('quad', [(z0 - .006, s - .004, s - .004, BY, 0, .12), (z0, s - .001, s - .001, BY, 0, .12), (z1, s - .001, s - .001, BY, 0, .12), (z1 + .006, s - .004, s - .004, BY, 0, .12)],
                'anod', n=24, bevel=.0007)
    if not L and slots:
        k = 0; z = z0 + .02
        while z < z1 - .02:
            for sx in (1, -1):
                g.cut(q, g.box('qs%d%d' % (k, sx), (sx * s, BY, z), (.012, .009, .022), None, r=.0035, part='__cut__'))
            z += .04; k += 1
    for nm, (x, y, ang) in {'top': (0, BY + s - .001, 0)}.items():
        picatinny(g, 'qrail_' + nm, z0, z1, y - .0005)
    if not L:
        # bottom + side rails (thin rail strips with teeth suggested by boxes)
        for sx in (1, -1):
            g.box('qside%d' % sx, (sx * (s + .002), BY, (z0 + z1) / 2), (.004, .015, z1 - z0), 'anod', r=.001, bevel=.0003)
            z = z0 + .005
            while z < z1 - .005:
                g.box('qst%d_%d' % (sx, int(z * 1000)), (sx * (s + .0048), BY, z + .0024), (.0016, .0146, .0048), 'anod', bevel=0.); z += .01
        g.box('qbot', (0, BY - s - .002, (z0 + z1) / 2), (.015, .004, z1 - z0), 'anod', r=.001, bevel=.0003)
    if covers:
        for sx in (1, -1):
            g.prism('cover%d' % sx, fillet([(z0 + .03, BY - .018), (z1 - .03, BY - .018), (z1 - .03, BY + .018), (z0 + .03, BY + .018)], .004, 2), sx * (s + .002), sx * (s + .007), 'polyblk', plane='zy', bevel=.001)


def vgrip(g, z, y0=BY - .028, y1=-.05):
    rows = [(y0, .016, .016, 0, z), (y0 - .006, .0145, .0145, 0, z)]
    k = 0; y = y0 - .012
    while y > y1 + .012:
        rows.append((y, .0148 if k % 2 else .0142, .0148 if k % 2 else .0142, 0, z)); y -= .01; k += 1
    rows += [(y1 + .004, .0155, .0155, 0, z), (y1, .012, .012, 0, z)]
    g.vloft('vgrip', rows, 'polyblk', n=20, ex=.9, bevel=0.)
    g.box('vg_clamp', (0, y0 + .002, z), (.026, .01, .036), 'anod', r=.003)


def m4stock(g, z0, zb, hinge_z):
    """folding hinge + buffer tube + 6-position collapsible stock with rubber pad (part_stock folds to the right)"""
    L = g.lod; yb = .085
    g.box('hinge', (-.002, yb - .004, hinge_z), (.05, .056, .018), 'anod', r=.006, part='stock')
    if not L:
        g.cyl('hinge_pin', (-.026, yb - .004, hinge_z - .006), (-.026, yb + .026, hinge_z - .006), .0045, 'steel', seg=12, part='stock')
        g.lathe('hinge_btn', [(0, .006), (.004, .006), (.005, 0)], 'steel', axis=((.0232, yb, hinge_z), (.028, yb, hinge_z)), seg=14, part='stock')
    g.lathe('buffer', [(z0, .0165), (z0 - .004, .0175), (z0 - .012, .0175), (z0 - .014, .015), (zb + .03, .015), (zb + .026, .0135)], 'anod', c=(0, yb - .005), seg=24, part='stock')
    if not L:
        g.lathe('castle_nut', [(z0 - .015, .0185), (z0 - .023, .0185)], 'park', c=(0, yb - .005), seg=8, phase=0., part='stock',
                rfn=lambda t, z, r: r * (1 - .1 * (abs(math.sin(4 * t)) > .9)))
    sp = [(zb + .17, yb + .012), (zb + .02, yb + .016), (zb + .004, yb + .02), (zb + .004, yb - .118), (zb + .02, yb - .116), (zb + .1, yb - .062),
          (zb + .16, yb - .036), (zb + .17, yb - .02)]
    st = g.prism('stock', fillet(sp, [.008, .008, .004, .004, .012, .03, .012, .008], 3), -.021, .021, 'polyblk', plane='zy', bevel=.003, bseg=2, part='stock')
    if not L:
        g.cut(st, g.prism('stock_win', fillet([(zb + .03, yb - .03), (zb + .09, yb - .052), (zb + .03, yb - .1)], .006, 3), -.03, .03, None, plane='zy', part='__cut__'))
        g.box('lock_lever', (0, yb - .03, zb + .14), (.008, .012, .05), 'polyblk', r=.003, part='stock')
    g.prism('pad', fillet([(zb + .004, yb + .02), (zb - .008, yb + .02), (zb - .008, yb - .118), (zb + .004, yb - .118)], .004, 2), -.022, .022, 'rubber', plane='zy', bevel=.002, part='stock')

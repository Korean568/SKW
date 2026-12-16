# rpg7.py — RPG-7V launcher with PGO-7 optic and a loaded PG-7V rocket (part_rocket), for Second/Third Korean Wars.
# Also builds the flying rocket prop rpg7r (origin at the rocket base, +Z nose) when run with "-- rocket".
# Run: PYTHONPATH=<three>/pydeps312 blender -b --python-use-system-env --python rpg7.py [-- fast] [-- rocket]
# Frame (game / bone 17): origin = right-fist centre on the trigger grip, +Z muzzle, +Y up, +X gun-left. Metres.
# Matches mod_guns.js R.rpg7: tube axis y .085, z -.74 (venturi) .. +.21 (muzzle); wooden heat shield z -.569..-.226 r .0385;
# rear grip at z -.15 (h2); PGO-7 on the LEFT (x .06, axis y .165, eyecup to z -.205); rocket z .21..0.60. Bbox .132 x .31 x 1.34.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_gun import *

TY = .085     # tube axis


def rocket(g, z0, y, part, flying=False):
    """PG-7V: sustainer neck with nozzle ring, olive warhead (ogive + cone), piezo nose probe. Base at z0 on axis y."""
    L = g.lod
    g.lathe('rk_neck', [(z0, .0185), (z0 + .004, .0195), (z0 + .085, .0198), (z0 + .09, .0205), (z0 + .1, .0205)], 'park', c=(0, y), seg=28, part=part, bevel=.0004)
    if not L:
        for k in range(6):       # sustainer nozzles around the neck
            a = 2 * PI * k / 6 + PI / 6
            g.lathe('rk_noz%d' % k, [(0, .0032), (.003, .0032), (.003, .0018), (.0005, .0018), (.0005, 0)], 'steel',
                    axis=((.0205 * math.sin(a) * .98, y + .0205 * math.cos(a) * .98, z0 + .06), (.0205 * math.sin(a) * .98 + .003 * math.sin(a), y + .0205 * math.cos(a) * .98 + .003 * math.cos(a), z0 + .06 - .002)),
                    seg=10, part=part, bevel=0.)
        g.lathe('rk_band', [(z0 + .02, .0201), (z0 + .03, .0201)], 'steel', c=(0, y), seg=28, part=part, bevel=0.)
    wh = [(z0 + .095, .0205), (z0 + .1, .022), (z0 + .12, .03), (z0 + .14, .0365), (z0 + .16, .0405), (z0 + .185, .0425), (z0 + .205, .0425),
          (z0 + .215, .0418), (z0 + .225, .041), (z0 + .29, .0300), (z0 + .35, .0145), (z0 + .362, .0105), (z0 + .368, .009)]
    g.lathe('rk_warhead', wh, 'khaki', c=(0, y), seg=40, part=part, bevel=.0004)
    if not L:
        g.lathe('rk_ring', [(z0 + .2045, .0428), (z0 + .2155, .0428)], 'pblack', c=(0, y), seg=40, part=part, bevel=0.)   # black body band
        g.lathe('rk_yband', [(z0 + .232, .0396), (z0 + .24, .0384)], 'yellow', c=(0, y), seg=40, part=part, bevel=0.)
    g.lathe('rk_tip', [(z0 + .366, .0092), (z0 + .37, .0085), (z0 + .375, .0072), (z0 + .378, .0072), (z0 + .382, .0058), (z0 + .388, .0045),
                       (z0 + .392, .0028), (z0 + .393, 0)], 'steel', c=(0, y), seg=20, part=part, bevel=0.)
    if flying:
        # sustainer tail + deployed stabiliser fins (only the flying prop)
        g.lathe('rk_tail', [(z0 - .16, 0), (z0 - .16, .012), (z0 - .155, .0165), (z0, .0185)], 'park', c=(0, y), seg=24, part=part)
        for k in range(4 if L else 6):
            a = 2 * PI * k / (4 if L else 6)
            ca, sa = math.cos(a), math.sin(a)
            pts = [(.0, -.15), (.055, -.13), (.058, -.105), (.0, -.10)]
            # fin as a thin rotated plate
            q = [(.012 * sa + r * sa, y + .012 * ca + r * ca, z0 + z) for (r, z) in pts]
            n = (ca, -sa, 0)
            g.loft('fin%d' % k, [[(p[0] + n[0] * -.0008, p[1] + n[1] * -.0008, p[2]) for p in q], [(p[0] + n[0] * .0008, p[1] + n[1] * .0008, p[2]) for p in q]],
                   'park', part=part, bevel=0.)


def build(g):
    L = g.lod
    g.anchor('mz', (0, TY, .21)); g.anchor('h2', (0, -.045, -.152)); g.anchor('eye_rear', (0, .165, -.2)); g.anchor('eye_front', (0, .165, -.045))
    g.anchor('opt', (.06, .165, -.205)); g.anchor('rkt', (0, TY, .21)); g.anchor('gl', (0, .12, -.3)); g.anchor('butt', (0, 0, -.74))
    g.part('rocket', (0, TY, .21)); g.part('trigger', (0, .022, .03))

    # ════════════ launch tube with rear venturi bell and muzzle ring ════════════
    tp = [(-.74, .0395), (-.74, .045), (-.737, .047), (-.728, .0465), (-.72, .042), (-.69, .035), (-.66, .031), (-.62, .0285), (-.6, .028), (-.585, .028),
          (-.58, .027), (.198, .026), (.2, .028), (.21, .028), (.21, .0215), (.17, .0205), (-.70, .0205), (-.735, .0375)]
    g.lathe('tube', tp, 'park', c=(0, TY), seg=40, loop=True, bevel=.0005)
    if not L:
        g.lathe('venturi_rim', [(-.74, .0472), (-.733, .0475)], 'steel', c=(0, TY), seg=40, bevel=.0003)
        for z in (-.598, -.205):
            g.lathe('band%d' % int(-z * 1000), [(z, .028), (z, .0292), (z + .009, .0292), (z + .009, .028)], 'park', c=(0, TY), seg=40, loop=True, bevel=.0003)
    # ════════════ wooden heat shield (two halves) with steel clamp bands ════════════
    hs = [(-.569, .029), (-.566, .036), (-.546, .0385), (-.456, .0375), (-.437, .0372), (-.437, .0355), (-.423, .0355), (-.423, .0372), (-.336, .0368),
          (-.246, .0375), (-.231, .036), (-.226, .029)]
    sh = g.lathe('heatshield', hs, 'wood', c=(0, TY), seg=40, bevel=.0008)
    if not L:
        for s in (1, -1):        # seam between the two wooden halves
            ct = g.box('hs_seam%d' % s, (s * .039, TY, -.4), (.006, .0016, .36), None, part='__cut__'); g.cut(sh, ct)
    for z0, z1 in ((-.574, -.562), (-.437, -.423), (-.232, -.22)):
        g.lathe('hsband%d' % int(-z0 * 1000), [(z0, .0362), (z0 + .001, .0395), (z1 - .001, .0395), (z1, .0362)], 'park', c=(0, TY), seg=40, bevel=.0003)
        if not L:
            g.box('hsclamp%d' % int(-z0 * 1000), (-.036, TY - .022, (z0 + z1) / 2), (.008, .012, z1 - z0 + .004), 'park', r=.002)
            g.screw('hscs%d' % int(-z0 * 1000), (-.040, TY - .022, (z0 + z1) / 2), (-1, 0, 0), .0022, 'steel')

    # ════════════ fire-control group: trigger grip (right fist at origin), trigger, hammer housing, rear grip (h2) ════════════
    g.prism('fcg', fillet([(-.045, .029), (.05, .029), (.058, .045), (.05, .064), (-.04, .064), (-.05, .05)], .004, 3), -.0125, .0125, 'park', plane='zy', bevel=.0008)
    if not L:
        for z in (-.03, .035):
            g.screw('fcs%d' % int(z * 1000 + 100), (-.0125, .055, z), (-1, 0, 0), .0022, 'steel')
        g.lathe('safety', [(0, .004), (.004, .004), (.005, 0)], 'steel', axis=((-.0125, .045, -.012), (-.018, .045, -.012)), seg=12, bevel=0.)
        g.lathe('safety_l', [(0, .004), (.004, .004), (.005, 0)], 'steel', axis=((.0125, .045, -.012), (.018, .045, -.012)), seg=12, bevel=0.)
        g.box('hammer', (0, .068, -.035), (.012, .01, .03), 'park', r=.003)
    # tube clamps holding the fire-control group
    for z in (-.04, .045):
        g.lathe('tclamp%d' % int(z * 1000 + 100), [(z - .006, .0262), (z - .006, .0285), (z + .006, .0285), (z + .006, .0262)], 'park', c=(0, TY), seg=40, loop=True, bevel=.0003)
    fg = [(.045, .016, .021, 0, .004), (.03, .0155, .022, 0, .002), (.0, .016, .022, 0, -.002), (-.03, .0162, .0225, 0, -.004), (-.06, .016, .022, 0, -.004),
          (-.09, .0155, .0215, 0, -.005), (-.108, .0148, .021, 0, -.006), (-.116, .0125, .0175, 0, -.006)]
    g.vloft('grip_front', fg, 'wood', n=20, ex=.6, bevel=0.)
    g.vloft('grip_rear', [(r[0] + .01, r[1], r[2], 0, r[4] - .15) for r in fg[1:]], 'wood', n=20, ex=.6, bevel=0.)
    g.prism('rear_block', fillet([(-.175, .052), (-.125, .052), (-.125, .064), (-.175, .064)], .003, 2), -.012, .012, 'park', plane='zy', bevel=.0006)
    for z, yb in ((.0, -.116), (-.15, -.106)):
        g.lathe('gcap%d' % int(-z * 1000), [(0, .0), (0, .012), (.004, .0135), (.006, .012), (.006, 0)], 'park', axis=((0, yb + .004, z - .006), (0, yb - .002, z - .006)), seg=16)
    g.sweep('trigger', [(0, .028, .022), (0, .012, .026), (0, .0, .022), (0, -.006, .014)], .0028, 'steel', seg=8, res=5, ext=.0016, part='trigger')
    g.sweep('guard', [(0, .03, .062), (0, .006, .064), (0, -.006, .05), (0, -.008, .02), (0, .005, .008)], .0032, 'park', seg=10, ext=.004, res=6)

    # ════════════ iron sights: folding front post (z .18) + rear leaf (z .02) ════════════
    g.prism('fsight_base', fillet([(.165, .112), (.195, .112), (.192, .121), (.168, .121)], .002, 2), -.009, .009, 'park', plane='zy', bevel=.0005)
    g.prism('fsight', fillet([(.176, .118), (.186, .118), (.184, .15), (.178, .15)], .0012, 2), -.0028, .0028, 'park', plane='zy', bevel=.0004)
    if not L:
        g.cyl('fs_pin', (-.01, .116, .18), (.01, .116, .18), .0028, 'steel', seg=10)
    g.prism('rsight', fillet([(.008, .11), (.038, .11), (.036, .124), (.012, .135), (.008, .132)], .002, 2), -.008, .008, 'park', plane='zy', bevel=.0005)
    if not L:
        g.box('rnotch', (0, .133, .012), (.008, .004, .003), 'park', r=.001)

    # ════════════ PGO-7 optic on the LEFT (+X) + side mount ════════════
    ox, oy = .06, .165
    g.box('mount_rail', (.031, .094, -.12), (.012, .016, .08), 'park', r=.003)
    g.prism('bracket', fillet([(-.15, .086), (-.09, .086), (-.09, .154), (-.15, .154)], .004, 2), ox - .029, ox - .015, 'park', plane='zy', bevel=.0007)
    g.lathe('pgo_body', [(-.172, .0145), (-.17, .0165), (-.166, .0195), (-.078, .0195), (-.075, .0205), (-.07, .0225), (-.046, .0225), (-.043, .019), (-.043, .0)],
            'pblack', c=(ox, oy), seg=36, bevel=.0005)
    g.lathe('pgo_lens', [(-.0425, 0), (-.0425, .0162)], 'lens', c=(ox, oy), seg=32, bevel=0.)
    g.lathe('eyecup', [(-.205, .0), (-.205, .0155), (-.204, .0205), (-.2, .0215), (-.19, .019), (-.178, .016), (-.17, .015), (-.17, 0)], 'rubber', c=(ox, oy), seg=32, bevel=0.)
    g.lathe('elev_knob', [(0, 0), (0, .0078), (.012, .0078), (.014, .0068), (.014, 0)], 'pblack', axis=((ox, oy + .016, -.12), (ox, oy + .03, -.12)), seg=20,
            rfn=(lambda t, z, r: r * (1 - .07 * abs(math.sin(10 * t)))) if not L else None)
    g.lathe('side_knob', [(0, 0), (0, .007), (.009, .007), (.01, 0)], 'pblack', axis=((ox + .018, oy, -.105), (ox + .028, oy, -.105)), seg=18,
            rfn=(lambda t, z, r: r * (1 - .07 * abs(math.sin(9 * t)))) if not L else None)
    if not L:
        g.lathe('lamp_cap', [(0, 0), (0, .0055), (.009, .0055), (.01, 0)], 'pblack', axis=((ox, oy - .018, -.13), (ox, oy - .028, -.13)), seg=16)
        for z in (-.14, -.1):
            g.screw('brs%d' % int(-z * 1000), (ox - .0145, .11, z), (1, 0, 0), .0025, 'steel')
        g.lathe('clamp_lever', [(0, .0045), (.03, .0035), (.032, 0)], 'park', axis=((.037, .094, -.1), (.055, .07, -.1)), seg=10)

    # ════════════ sling (left side) with swivels ════════════
    if not L:
        g.band('sling', [(.033, .07, -.42), (.042, -.02, -.36), (.044, -.075, -.22), (.042, -.07, -.05), (.04, -.02, .1), (.034, .07, .16)], .015, .0018, 'webbing', n=60, sec=8, ex=.25, up=(0, 0, 1), bevel=0.)
        for z, yv in ((-.42, .07), (.16, .07)):
            g.torus('swivel%d' % int(-z * 1000), (.031, yv, z), .007, .0018, 'steel', axis='x', seg=14, rseg=6)

    # ════════════ loaded PG-7V rocket ════════════
    rocket(g, .21, TY, 'rocket')


notes = ('RPG-7V with PGO-7 (left), wooden heat shield, two wooden grips (trigger grip at the right-fist origin, rear grip = h2). '
         'part_rocket origin = rkt (0,.085,.21): hide when unloaded; part_trigger (0,.022,.03) rotates about X. anchor_opt = PGO-7 eyepiece; anchor_butt = (0,0,-.74).')

if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if 'rocket' in argv:
        def build_r(g):
            g.anchor('mz', (0, 0, .39)); g.part('rocket', (0, 0, 0))
            rocket(g, 0., 0., None, flying=True)
        run('rpg7r', build_r, res=512, res1=256, notes='PG-7V flying rocket prop (rpg7r): origin at the rocket base, +Z nose, deployed fins behind the base.')
    else:
        run('rpg7', build, notes=notes)

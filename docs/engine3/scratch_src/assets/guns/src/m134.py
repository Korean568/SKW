# m134.py — M134 minigun (hand-held "hip" configuration) for Second/Third Korean Wars.
# Run: PYTHONPATH=<three>/pydeps312 blender -b --python-use-system-env --python m134.py [-- fast]
# Frame (game / bone 17): origin = right-fist centre (rear firing grip), +Z muzzle, +Y up, +X gun-left. Metres.
# Matches mod_guns.js R.m134: barrels z .38-.86 on r .032 around (0,.02); drum z .27-.39 r .075; body z .04-.29;
# spade grips x ±.07; carry handle = h2/grip2 [0,.1,.26]; chute down to y -.27. Bbox target .177 x .432 x .899.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_gun import *

BY = .02          # spin axis height
SR = .032         # barrel circle radius


def build(g):
    L = g.lod
    # ── anchors (identical to mod_guns pt) ──
    g.anchor('mz', (0, BY, .86)); g.anchor('h2', (0, .1, .26)); g.anchor('grip2', (0, .1, .26))
    g.anchor('eye_rear', (0, .2, 0)); g.anchor('eye_front', (0, .2, .5)); g.anchor('spin', (0, BY, .6))
    g.anchor('gl', (0, .15, .2)); g.anchor('butt', (0, 0, -.03))
    g.part('spin', (0, BY, .6)); g.part('trigger', (0, .012, .022))

    # ════════════ rotating barrel cluster (part_spin) ════════════
    for i in range(6):
        a = i * PI / 3 + PI / 6; c = (SR * math.sin(a), BY + SR * math.cos(a))
        # stepped barrel with a hollow bore + crowned muzzle
        if L:
            g.lathe('barrel%d' % i, [(.372, .0106), (.86, .0094), (.86, .0045), (.85, 0)], 'gunmetal', c=c, seg=6, part='spin'); continue
        g.lathe('barrel%d' % i, [(.372, .0036), (.372, .0106), (.43, .0106), (.437, .0097), (.70, .0095), (.705, .0099), (.715, .0099), (.72, .0094),
                                 (.857, .0093), (.861, .0084), (.861, .0046), (.852, .0036)], 'gunmetal', c=c, seg=14, loop=True, part='spin', bevel=.0004)
    # rear barrel clamp (rotor face) / mid clamp / muzzle clamp: lobed plates hugging the six barrels
    def lobed(r0, amp, n=72):
        return [((r0 + amp * math.cos(6 * (t - PI / 6))) * math.sin(t), BY + (r0 + amp * math.cos(6 * (t - PI / 6))) * math.cos(t))
                for t in [2 * PI * k / n for k in range(n)]]
    g.prism('clamp_rear', lobed(.040, .0055, 24 if L else 64), .382, .404, 'park', plane='xy', part='spin', bevel=.0008)
    g.prism('clamp_mid', lobed(.039, .0055, 24 if L else 64), .594, .612, 'park', plane='xy', part='spin', bevel=.0008)
    mc = g.prism('clamp_muzzle', lobed(.041, .0062, 24 if L else 64), .792, .858, 'park', plane='xy', part='spin', bevel=.0009)
    if not L:
        # muzzle clamp: lightening flutes between barrels + clamp bolts
        for i in range(6):
            a = i * PI / 3
            cx, cy = .049 * math.sin(a), BY + .049 * math.cos(a)
            ct = g.cyl('mcut%d' % i, (cx, cy, .80), (cx, cy, .852), .0085, None, seg=12, part='__cut__'); g.cut(mc, ct)
        for i in range(6):
            a = i * PI / 3 + PI / 6
            g.screw('mcs%d' % i, (.043 * math.sin(a + PI / 6), BY + .043 * math.cos(a + PI / 6), .858), (0, 0, 1), .0028, 'steel', part='spin')
        # mid clamp screws on the front face
        for i in range(6):
            a = i * PI / 3
            g.screw('mds%d' % i, (.03 * math.sin(a), BY + .03 * math.cos(a), .612), (0, 0, 1), .0022, 'steel', part='spin')
    # central rotor hub + shaft
    if L: g.lathe('hub', [(.30, 0), (.30, .051), (.40, .03), (.40, .0145), (.858, .0125), (.86, 0)], 'park', c=(0, BY), seg=32, part='spin')
    else: g.lathe('hub', [(.30, 0), (.30, .051), (.372, .051), (.376, .047), (.40, .03), (.40, .0145), (.79, .0125), (.80, .016), (.858, .016), (.86, .012), (.86, 0)],
            'park', c=(0, BY), seg=32, part='spin')
    if not L:
        for i in range(6):     # barrel bushings on the rotor face
            a = i * PI / 3 + PI / 6
            g.lathe('bush%d' % i, [(.372, .0128), (.386, .0128), (.39, .0112)], 'steel', c=(SR * math.sin(a), BY + SR * math.cos(a)), seg=16, part='spin', bevel=.0003)

    # ════════════ gun housing (front drum) ════════════
    if L: g.lathe('drum', [(.262, .062), (.274, .075), (.383, .075), (.392, .062), (.392, 0)], 'pblack', c=(0, BY), seg=36)
    else: g.lathe('drum', [(.262, .054), (.262, .062), (.268, .07), (.274, .075), (.296, .075), (.299, .0772), (.309, .0772), (.312, .075), (.346, .075),
                     (.349, .0772), (.359, .0772), (.362, .075), (.383, .075), (.39, .068), (.392, .060), (.392, .056), (.385, .0535), (.30, .0535)],
            'pblack', c=(0, BY), seg=30, loop=True, bevel=.0007)
    if not L:
        for i in range(10):     # face bolts
            a = 2 * PI * i / 10 + .2
            g.screw('dbolt%d' % i, (.0645 * math.sin(a), BY + .0645 * math.cos(a), .391), (0, 0, 1), .0026, 'steel')
        # clutch / safing lever on the left (+X) of the housing
        g.box('clutch_base', (.074, .035, .30), (.012, .026, .03), 'park', r=.004)
        g.cyl('clutch_pin', (.08, .035, .30), (.086, .035, .30), .006, 'steel', seg=16)
        g.sweep('clutch_lever', [(.086, .035, .30), (.088, .055, .315), (.087, .075, .322)], .0035, 'park', seg=8)
        g.lathe('clutch_knob', [(0, 0), (0, .006), (.012, .006), (.014, 0)], 'red', axis=((.087, .074, .322), (.087, .09, .326)), seg=14)

    # ════════════ receiver housing: machined cylinder with rings, flats and a bolted rear cover ════════════
    hp = [(.02, 0), (.02, .056), (.024, .062), (.03, .0655), (.05, .0655), (.052, .068), (.06, .068), (.062, .0655), (.115, .0655), (.117, .068),
          (.125, .068), (.127, .0655), (.20, .0655), (.202, .068), (.21, .068), (.212, .0655), (.262, .0655), (.268, .06), (.268, 0)]
    if L: hp = [(.02, 0), (.02, .056), (.03, .0655), (.262, .0655), (.268, 0)]
    g.lathe('housing', hp, 'pblack', c=(0, BY), seg=32, bevel=.0005)
    # longitudinal side rails / flats (left feeder side + right motor side)
    for s_ in (1, -1):
        g.box('rail%d' % s_, (s_ * .064, BY + .004, .155), (.012, .03, .2), 'anod', r=.004, bevel=.0006)
        if not L:
            for z in (.075, .155, .235):
                g.screw('rls%d%d' % (s_, int(z * 1000)), (s_ * .070, BY + .004, z), (s_, 0, 0), .0026, 'steel')
    # safing-sector block on the top left + data plate
    g.prism('safing', fillet([(.07, .075), (.19, .075), (.19, .098), (.175, .108), (.085, .108), (.07, .098)], .004, 2), .008, .05, 'anod', plane='zy', bevel=.0006)
    if not L:
        g.box('plate', (.0505, .092, .13), (.0015, .014, .05), 'steel', r=.002, bevel=.0003)
        for z in (.11, .15):
            g.screw('pls%d' % int(z * 1000), (.051, .092, z), (1, 0, 0), .0014, 'steel')
        for z in (.08, .18):
            g.screw('sfs%d' % int(z * 1000), (.03, .108, z), (0, 1, 0), .0022, 'steel')
    # rear cover (recoil adapter) with bolts
    g.zloft('rear_cover', [(.012, .056, .060, .025, 0, .22), (.022, .062, .066, .025, 0, .22), (.032, .062, .066, .025, 0, .22)], 'park', n=36, bevel=.0008)
    if not L:
        for x in (-.045, .045):
            for y in (-.025, .075):
                g.screw('rcs%d%d' % (int(x * 1000), int(y * 1000)), (x, y, .012), (0, 0, -1), .0035, 'steel', h=.0025)
        g.lathe('rc_boss', [(0, 0), (0, .018), (.004, .018), (.006, .014), (.006, 0)], 'anod', axis=((0, BY, .013), (0, BY, .006)), seg=24)

    # ════════════ drive motor (top right) + gear housing ════════════
    MX, MY = -.044, .124
    mot = [(.05, 0), (.05, .02), (.054, .027), (.06, .029), (.06, .031)]
    if not L:
        z = .066
        while z < .19:          # cooling fins
            mot += [(z, .031), (z + .0015, .0338), (z + .0055, .0338), (z + .007, .031)]; z += .0125
    mot += [(.20, .031), (.205, .029), (.205, .0255), (.212, .0255), (.212, 0)]
    g.lathe('motor', mot, 'pblack', c=(MX, MY), seg=16, bevel=0.)
    g.prism('gearbox', fillet([(.198, .09), (.28, .09), (.28, .118), (.262, .152), (.198, .152)], [.004, .004, .01, .008, .006], 3), MX - .026, MX + .026, 'pblack', plane='zy', bevel=.0008)
    if not L:
        for y in (.1, .142):
            g.screw('gbs%d' % int(y * 1000), (MX - .026, y, .24), (-1, 0, 0), .0025, 'steel')
        # electrical connector on top of the motor + cable to the switch box
        g.lathe('conn', [(0, 0), (0, .0075), (.004, .0075), (.0045, .0085), (.011, .0085), (.0115, .0068), (.016, .0068), (.016, 0)], 'park',
                axis=((MX, .150, .08), (MX, .163, .08)), seg=20, bevel=0.)
        g.sweep('cable', [(MX, .160, .08), (MX + .006, .161, .055), (-.03, .16, .02), (-.012, .118, .0), (-.004, .08, .005)], .0042, 'rubber', seg=10, res=10)
        # motor mounting straps
        for z in (.09, .175):
            g.lathe('strap%d' % int(z * 1000), [(z - .004, .0338), (z + .004, .0338)], 'park', c=(MX, MY), seg=32, bevel=.0003)
        # nameplate on the motor
        g.box('motor_tag', (MX - .03, MY - .006, .135), (.002, .014, .03), 'steel', r=.002, bevel=.0002)

    # ════════════ feeder / delinker (below) ════════════
    fpts = fillet([(.07, -.115), (.085, -.127), (.25, -.127), (.25, -.05), (.235, -.040), (.07, -.040)], [.008, .004, .006, .006, .004, .01], 3)
    g.prism('feeder', fpts, -.028, .068, 'pblack', plane='zy', bevel=.0008)
    g.box('feeder_mount', (.02, -.04, .16), (.07, .02, .16), 'pblack', r=.004)
    if not L:
        for z in (.115, .205):     # sprocket covers (left side)
            g.lathe('spk%d' % int(z * 1000), [(0, 0), (0, .022), (.003, .022), (.005, .019), (.007, .012), (.007, 0)], 'anod', axis=((.068, -.085, z), (.076, -.085, z)), seg=32, bevel=.0003)
            g.screw('spks%d' % int(z * 1000), (.075, -.085, z), (1, 0, 0), .004, 'steel', h=.0016)
            for k in range(4):
                a = k * PI / 2 + PI / 4
                g.screw('spkr%d%d' % (int(z * 1000), k), (.0705, -.085 + .017 * math.cos(a), z + .017 * math.sin(a)), (1, 0, 0), .0017, 'steel')
        # latch lever on the right side of the feeder
        g.box('latch', (-.031, -.075, .16), (.006, .012, .07), 'steel', r=.004)
        g.cyl('latch_pin', (-.034, -.075, .13), (-.028, -.075, .13), .0045, 'park', seg=14)
        # chute adapter flange under the feeder
        g.box('adapter', (.03, -.132, .14), (.064, .012, .05), 'park', r=.004)

    # ════════════ flexible feed chute ════════════
    ch = [(.03, -.135, .14), (.04, -.175, .11), (.054, -.215, .06), (.064, -.245, .0), (.067, -.255, -.023)]
    g.band('chute', ch, .024, .0105, 'park', n=56, sec=12, ex=.22, bevel=0., rib=(lambda s: 1. + .085 * (.5 + .5 * math.cos(s * 2 * PI * 14)) ** 8) if not L else None, up=(1, 0, 0))
    g.band('chute_end', [(.067, -.252, -.016), (.067, -.258, -.03)], .025, .012, 'park', n=2, sec=20, ex=.25, up=(1, 0, 0))

    # ════════════ rear spade grips, frame and firing grip ════════════
    for s in (1, -1):
        x = s * .07
        g.vloft('spade%d' % s, [(-.07, .0125, .0125, x), (-.06, .0148, .0148, x), (0., .0152, .0152, x), (.06, .0148, .0148, x), (.07, .0125, .0125, x)], 'rubchk', n=20, ex=.9, bevel=0.)
        for y0, y1 in ((.07, .088), (-.07, -.088)):
            g.lathe('spcap%d%d' % (s, int(y0 * 100)), [(0, 0), (0, .0135), (abs(y1 - y0), .0135), (abs(y1 - y0), 0)], 'park', axis=((x, y0, 0), (x, y1, 0)), seg=24)
        # arms from the grip frame to the receiver
        g.sweep('armT%d' % s, [(x, .08, .0), (s * .066, .078, .018), (s * .058, .07, .04)], .0065, 'park', seg=12)
        g.sweep('armB%d' % s, [(x, -.08, .0), (s * .066, -.076, .018), (s * .056, -.05, .04)], .0065, 'park', seg=12)
    for y in (.08, -.08):
        g.box('bar%d' % int(y * 100), (0, y, 0), (.142, .016, .022), 'park', r=.006, bevel=.0008)
    # central firing grip (right fist) with finger grooves
    g.vloft('fgrip', [(-.072, .012, .017, 0, -.004), (-.06, .0135, .019, 0, -.003), (-.04, .0138, .0195, 0, -.002), (-.03, .0132, .018, 0, -.001), (-.018, .0138, .0195, 0, 0),
                      (-.006, .0132, .018, 0, 0), (.006, .0138, .0195, 0, 0), (.03, .0136, .019, 0, 0), (.05, .0125, .017, 0, 0), (.072, .012, .016, 0, 0)], 'rubchk', n=20, ex=.7, bevel=0.)
    # switch box with the red firing button (+ safety)
    g.box('switch', (0, .062, .006), (.032, .02, .034), 'pblack', r=.005)
    g.lathe('button', [(0, .0092), (.004, .0092), (.0055, .008), (.0058, 0)], 'red', axis=((0, .072, .008), (0, .0782, .008)), seg=20, bevel=0.)
    if not L:
        g.lathe('safety', [(0, .005), (.004, .005), (.005, 0)], 'steel', axis=((-.016, .062, .006), (-.021, .062, .006)), seg=12, bevel=0.)
        g.screw('sws1', (.016, .062, .0), (1, 0, 0), .0018, 'steel'); g.screw('sws2', (.016, .062, .014), (1, 0, 0), .0018, 'steel')
    # trigger lever (part_trigger) in front of the firing grip
    g.sweep('trigger', [(0, .03, .018), (0, .015, .028), (0, -.005, .028), (0, -.018, .022)], .0045, 'park', seg=8, res=4, part='trigger')

    # ════════════ carry handle (support hand = h2) ════════════
    hp = [(0, .104, .158), (0, .126, .172), (0, .139, .196), (0, .139, .292), (0, .126, .312), (0, .097, .322)]
    g.sweep('handle', hp, .0105, 'park', seg=14, res=10)
    if not L:
        hs = [(0, .139, .2 + k * .0045) for k in range(21)]
        g.lathe('sleeve', [(.200, .0118), (.203, .0132)] + sum([[(.205 + k * .006, .0132), (.2075 + k * .006, .0142)] for k in range(13)], []) + [(.286, .0132), (.288, .0118)],
                'rubber', c=(0, .139), seg=12, bevel=0.)
        for z in (.158, .322):
            g.box('hfoot%d' % int(z * 1000), (0, .104 if z < .2 else .094, z), (.03, .012, .03), 'park', r=.005)


notes = ('Hand-held M134 (spade grips + central firing grip at the right-fist origin, red button, carry handle = h2/grip2). '
         'part_spin = barrels + clamps + rotor hub, origin on the spin axis (0,.02,.6): rotate about local +Z. part_trigger pivot (0,.012,.022), rotate about local X. '
         'Motor moved to the top-right (x -.044) so the carry handle no longer passes through it (old loft overlapped). spin radius r=.032.')

if __name__ == '__main__':
    run('m134', build, notes=notes, extra={'spin_r': .032})

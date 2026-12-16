# bds.py — "Baekdusan" pistol (North Korean CZ-75 pattern), Story 3: slide riding inside the frame rails, full dust cover,
# big round trigger guard, ring hammer, raised beavertail, rubber grip panels with steel medallions.
# Run: PYTHONPATH=<three>/pydeps312 blender -b --python-use-system-env --python bds.py [-- fast]
# Frame (game / bone 17): origin = right-fist centre on the grip, +Z muzzle, +Y up, +X gun-left. Metres.
# Matches mod_guns.js R.bds: slide z -.046..+.166 (axis y .047, half-width .0105), muzzle (0,.046,.168), dust cover to z .159,
# grip down to y -.086, beavertail to z -.072, sights at z -.04 / .155. Bbox .031 x .151 x .239.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib_gun import *

SY = .047


def build(g):
    L = g.lod
    g.anchor('mz', (0, .046, .168)); g.anchor('h2', (.03, -.025, .02)); g.anchor('eye_rear', (0, .07, -.04)); g.anchor('eye_front', (0, .07, .14))
    g.anchor('gl', (0, .06, .05)); g.anchor('butt', (0, 0, -.07))
    g.part('slide', (0, SY, .06)); g.part('hammer', (0, .036, -.054)); g.part('trigger', (0, .016, .045)); g.part('mag', (0, -.083, -.033))
    g.part('slide_stop', (.0122, .0295, .026))

    # ════════════ slide (part_slide) ════════════
    sl = g.zloft('slide', [(-.046, .0098, .0104, SY, 0, .22), (-.044, .0105, .0112, SY, 0, .22), (.150, .0105, .0112, SY, 0, .22), (.161, .0099, .0105, .0466, 0, .25),
                           (.166, .0088, .009, .0462, 0, .3)], 'blued', n=28, part='slide', bevel=.0005)
    if not L:
        for i in range(8):        # rear cocking serrations (both sides)
            for s in (1, -1):
                g.cut(sl, g.box('ser%d%d' % (i, s), (s * .0105, SY + .001, -.041 + i * .0042), (.0016, .018, .0016), None, part='__cut__'))
        g.cut(sl, g.box('port', (-.006, .0565, .078), (.012, .008, .03), None, r=.002, part='__cut__'))        # ejection port (right)
        g.box('hood', (0, .0545, .078), (.0104, .003, .028), 'steel', part='slide', bevel=.0002)               # barrel hood in the port
        g.cut(sl, g.cyl('bore_cut', (0, .046, .16), (0, .046, .17), .0055, None, seg=16, part='__cut__'))
    g.lathe('crown', [(.150, .0052), (.1655, .0052), (.1665, .0045), (.1665, .0038), (.16, .0036)], 'steel', c=(0, .046), seg=20, loop=False, part='slide', bevel=0.)
    # sights (front blade with white dot, rear notch with two dots)
    g.prism('fsight', fillet([(.151, .058), (.161, .058), (.159, .0648), (.153, .0648)], .0008, 2), -.0013, .0013, 'blued', plane='zy', part='slide', bevel=.0002)
    rs = g.prism('rsight', fillet([(-.043, .057), (-.034, .057), (-.035, .065), (-.042, .065)], .0008, 2), -.0085, .0085, 'blued', plane='zy', part='slide', bevel=.0003)
    if not L:
        g.cut(rs, g.box('notch', (0, .064, -.0385), (.0028, .005, .012), None, part='__cut__'))
        g.box('fdot', (0, .0625, .1505), (.0016, .0016, .0008), 'white', part='slide', bevel=0.)
        for s in (1, -1):
            g.box('rdot%d' % s, (s * .0035, .0625, -.0436), (.0016, .0016, .0008), 'white', part='slide', bevel=0.)
        g.screw('firing_pin', (0, .047, -.046), (0, 0, -1), .0028, 'steel', part='slide', h=.0006)

    # ════════════ frame: one side silhouette (rails, dust cover, round guard, grip, beavertail) ════════════
    F = [(.159, .0358), (.159, .0195), (.08, .0185), (.0785, .006), (.0745, -.0065), (.066, -.0128), (.054, -.0162), (.04, -.0168), (.028, -.0148), (.019, -.009),
         (.014, -.012), (.005, -.05), (-.002, -.075), (-.006, -.0835), (-.06, -.0835), (-.0625, -.075), (-.057, -.05), (-.048, -.01), (-.042, .018), (-.05, .0245),
         (-.066, .027), (-.0745, .0295), (-.0725, .0345), (-.056, .0358)]
    rad = [.001, .002, .003, .006, .006, .006, .006, .006, .005, .003, .004, .01, .008, .003, .003, .008, .01, .008, .006, .006, .006, .004, .003, .002]
    fr = g.prism('frame', fillet(F, rad, 3), -.0112, .0112, 'blued', plane='zy', bevel=.0008, bseg=2)
    tg = [(.0705, .0125), (.0695, .0), (.0625, -.0085), (.052, -.0112), (.04, -.0118), (.029, -.0095), (.022, -.004), (.018, .004), (.019, .0125)]
    g.cut(fr, g.prism('tg_hole', fillet(tg, [.002, .006, .006, .006, .006, .005, .004, .003, .002], 3), -.02, .02, None, plane='zy', part='__cut__'))
    if not L:
        # front-strap / back-strap checkering bands (thin raised checkered strips)
        g.prism('fstrap', fillet([(.0118, -.02), (.0062, -.045), (.0005, -.07), (-.003, -.07), (.0032, -.045), (.009, -.02)], .001, 1), -.0085, .0085, 'rubchk', plane='zy', bevel=0.)
        # frame rail lines + takedown pin / slide-stop pin heads
        g.screw('pin_tk', (-.0112, .0295, .026), (-1, 0, 0), .0032, 'steel', h=.0008)
        g.screw('pin_ham', (.0112, .033, -.054), (1, 0, 0), .0026, 'steel', h=.0006); g.screw('pin_ham2', (-.0112, .033, -.054), (-1, 0, 0), .0026, 'steel', h=.0006)
        g.screw('pin_trg', (.0112, .012, .045), (1, 0, 0), .002, 'steel', h=.0005)
    # rubber grip panels with steel medallions
    gp = fillet([(.011, .0145), (.002, -.035), (-.008, -.071), (-.054, -.071), (-.046, -.035), (-.036, .0145)], [.004, .006, .005, .005, .006, .004], 3)
    for s in (1, -1):
        g.prism('panel%d' % s, gp, s * .0108, s * .0142, 'rubchk', plane='zy', bevel=.0012, bseg=2)
        g.lathe('medal%d' % s, [(0, .0058), (.001, .0058), (.0014, .0048), (.0016, 0)], 'steel', axis=((s * .0141, -.01, -.016), (s * .0157, -.01, -.016)), seg=20, bevel=0.)
        if not L:
            for y, z in ((.006, -.01), (-.062, -.03)):
                g.screw('pscr%d%d' % (s, int(y * 1000)), (s * .0142, y, z), (s, 0, 0), .0022, 'steel', h=.0006)
    # magazine base plate (part_mag)
    g.prism('mag_base', fillet([(-.062, -.0835), (-.004, -.0835), (-.0035, -.0875), (-.062, -.0875)], .0012, 2), -.0118, .0118, 'pblack', plane='zy', part='mag', bevel=.0004)

    # ════════════ controls ════════════
    g.prism('trigger', fillet([(.0475, .016), (.051, .016), (.0505, .004), (.047, -.006), (.043, -.0085), (.0445, -.003), (.0465, .006)], [.001, .001, .002, .002, .001, .002, .002], 2),
            -.0024, .0024, 'steel', plane='zy', part='trigger', bevel=.0003)
    # ring hammer (part_hammer)
    g.prism('hammer', fillet([(-.050, .031), (-.056, .031), (-.066, .056), (-.064, .062), (-.058, .060), (-.052, .045)], .0015, 2), -.0032, .0032, 'blued', plane='zy', part='hammer', bevel=.0003)
    g.torus('hring', (0, .0585, -.0655), .0042, .0013, 'blued', axis='x', seg=16, rseg=6, part='hammer')
    # slide stop (left, long plate) + safety lever (left)
    g.prism('slide_stop', fillet([(-.004, .027), (.054, .0255), (.054, .0305), (.046, .033), (-.004, .033)], .0012, 2), .0112, .0128, 'blued', plane='zy', part='slide_stop', bevel=.0002)
    g.lathe('stop_axis', [(0, .0036), (.0028, .0036), (.0034, 0)], 'blued', axis=((.0118, .0295, .026), (.0146, .0295, .026)), seg=12, part='slide_stop', bevel=0.)
    g.prism('safety', fillet([(-.04, .0235), (-.022, .0225), (-.02, .0275), (-.038, .0305)], .0012, 2), .0112, .0132, 'blued', plane='zy', bevel=.0002)
    if not L:
        g.box('red_dot', (.0128, .0255, -.03), (.0006, .0026, .0026), 'red', bevel=0.)
        g.torus('lanyard', (0, -.088, -.056), .0035, .001, 'steel', axis='x', seg=12, rseg=5)


notes = ('Baekdusan (CZ-75 pattern): part_slide origin (0,.047,.06) translates -Z ~.03 for recoil/lock-back; part_hammer (0,.036,-.054) and '
         'part_trigger (0,.016,.045) rotate about X; part_mag (base plate) drops -Y; part_slide_stop (left) rotates about X. Same reference points as K5.')

if __name__ == '__main__':
    run('bds', build, res=1024, notes=notes)

# base_barracks.py — TKW night-base barracks (mod_tkwmap.js build(): bld(-50,18,-22,27,3.5,{hollow}) = barracks 1, bld(-50,-10,-22,-1,3.5) =
# barracks 2): 1k maps.
# games: tkw
# budget: 30000 0.7
# maps: 1k
# Local frame: origin = footprint centre on the ground, long axis X (28 m: x +-14), depth Z (9 m: z +-4.5), +Z = north, door on the
# south (-Z) wall at x 0.  Place barracks 1 at (-36, 0, 22.5) and barracks 2 at (-36, 0, -5.5), no rotation.  Code sizes kept: walls
# .25 m centred on the footprint lines, h 3.5, roof slab x/z +.35 overhang, 3.5..3.72; door 1.5 x 2.25 (barracks 1), windows 1.3 x 1.0
# at sill 1.05, centres x = -11.5 + 3.5 k (k 0..7) on both long walls (south k = 3 sits on the door: omitted on both buildings).
# Nodes (EMPTY at the origin + '<node>_mesh'):
#   shell      walls with the openings, roof slab + roofing, plinth, sills, frames, canopy, downpipes, floor, ceiling (shared by both buildings)
#   interior   barracks 1 furniture: 10 two-tier bunks (code x -11.5/-7.3/-3.1/5.3/9.5, rows z -3.5..-1.5 and 2.3..4.3), table 2.8 x 1.8 x .78,
#              lockers, stove, open door leaf, 2 ceiling lamp boxes (emissive 'lamp_tube')
#   door2      barracks 2 closed door leaf in the doorway (code dummy door panel x +-.7, 2.2 m)
#   glass1     barracks 1 window panes: lit south k 0,2,5,6 · north 0,2,4,6 ('win_lit'), others 'win_dark'
#   glass2     barracks 2 panes + curtains: lit north 0,1,3,4,6,7 · south 1,5,7 (k 3 omitted)
# Empties: pt_lamp1 [-7, 3.23, 0] · pt_lamp2 [7, 3.23, 0] (interior lights, code inLamp(-43/-29, 3.48, 22.5) -> p y - .25) · pt_door [0, 0, -4.5].
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base_props as A
from base_props import K, bpy, Vector, PI, bx

TH = .25


def wall_run(g, node, axis, c0, a, b, h, opens, mat_out, mat_in, inner_sign, th=TH, lin=.02):
    """one straight wall centred on the line (axis 'x': runs along x at z = c0; 'z': along z at x = c0) from a to b, height h.
    opens = [(u0, u1, y0, y1)] openings.  Core in mat_out; a 2 cm interior lining (mat_in) on the inner_sign side."""
    cuts = sorted(set([a, b] + [o[0] for o in opens] + [o[1] for o in opens]))
    for u0, u1 in zip(cuts[:-1], cuts[1:]):
        if u1 - u0 < 1e-4: continue
        um = (u0 + u1) / 2
        holes = [o for o in opens if o[0] <= um <= o[1]]
        spans = [(0.0, h)]
        for (_, _, y0, y1) in holes:
            nsp = []
            for (s0, s1) in spans:
                if y0 > s0: nsp.append((s0, min(y0, s1)))
                if y1 < s1: nsp.append((max(y1, s0), s1))
            spans = nsp
        for (y0, y1) in spans:
            if y1 - y0 < 1e-4: continue
            if axis == 'x':
                bx(g, 'w', u0, y0, c0 - th / 2, u1, y1, c0 + th / 2, mat_out, node=node, bevel=.006)
                zi = c0 + inner_sign * (th / 2 + lin / 2)
                bx(g, 'wl', u0, max(y0, .03), zi - lin / 2, u1, min(y1, h - .02), zi + lin / 2, mat_in, node=node, bevel=0)
            else:
                bx(g, 'w', c0 - th / 2, y0, u0, c0 + th / 2, y1, u1, mat_out, node=node, bevel=.006)
                xi = c0 + inner_sign * (th / 2 + lin / 2)
                bx(g, 'wl', xi - lin / 2, max(y0, .03), u0, xi + lin / 2, min(y1, h - .02), u1, mat_in, node=node, bevel=0)


def window_frame(g, node, axis, c0, u, w, y0, y1, out_sign, frame='frame', sill='sill', th=TH, mull=True):
    """wooden casement frame in an opening (centre u, width w, y0..y1), outer sill + lintel; out_sign = +-1 outward"""
    f = .06
    def B(u0, u1, ya, yb, d0, d1, m, bev=.004):
        if axis == 'x': bx(g, 'f', u0, ya, c0 + d0, u1, yb, c0 + d1, m, node=node, bevel=bev)
        else: bx(g, 'f', c0 + d0, ya, u0, c0 + d1, yb, u1, m, node=node, bevel=bev)
    d0, d1 = sorted((out_sign * .02, out_sign * -.05))
    u0, u1 = u - w / 2, u + w / 2
    B(u0, u0 + f, y0, y1, d0, d1, frame); B(u1 - f, u1, y0, y1, d0, d1, frame)
    B(u0, u1, y0, y0 + f, d0, d1, frame); B(u0, u1, y1 - f, y1, d0, d1, frame)
    if mull:
        B(u - .025, u + .025, y0, y1, d0 + .005, d1 - .005, frame)
        B(u0, u1, y1 - .3, y1 - .26, d0 + .005, d1 - .005, frame)
    s0, s1 = sorted((out_sign * (th / 2 - .02), out_sign * (th / 2 + .07)))
    B(u0 - .06, u1 + .06, y0 - .06, y0, s0, s1, sill, .01)                        # projecting concrete sill (drip)
    l0, l1 = sorted((out_sign * (th / 2 - .01), out_sign * (th / 2 + .012)))
    B(u0 - .08, u1 + .08, y1, y1 + .14, l0, l1, sill, .008)                        # lintel band


def pane(g, node, axis, c0, u, w, y0, y1, mat, curtain=None, out_sign=1):
    """glass pane (thin box) in the frame plane (+ optional curtain just inside)"""
    d = -out_sign * .015
    if axis == 'x': bx(g, 'gl', u - w / 2 + .05, y0 + .05, c0 + d - .004, u + w / 2 - .05, y1 - .05, c0 + d + .004, mat, node=node, bevel=0)
    else: bx(g, 'gl', c0 + d - .004, y0 + .05, u - w / 2 + .05, c0 + d + .004, y1 - .05, u + w / 2 - .05, mat, node=node, bevel=0)
    if curtain:
        k = -out_sign * .12
        for (ua, ub) in ((u - w / 2 + .02, u - w * .08), (u + w * .12, u + w / 2 - .02)):
            if axis == 'x': bx(g, 'cur', ua, y0 + .02, c0 + k - .01, ub, y1 - .02, c0 + k + .01, curtain, node=node, bevel=.004)
            else: bx(g, 'cur', c0 + k - .01, y0 + .02, ua, c0 + k + .01, y1 - .02, ub, curtain, node=node, bevel=.004)


XW = [-11.5 + 3.5 * k for k in range(8)]
HX, HZ, HH = 14.0, 4.5, 3.5


def shell(g, node='shell'):
    W0, W1 = 1.05, 2.05
    opS = [(x - .65, x + .65, W0, W1) for k, x in enumerate(XW) if k != 3] + [(-.75, .75, 0.0, 2.25)]
    opN = [(x - .65, x + .65, W0, W1) for x in XW]
    wall_run(g, node, 'x', -HZ, -HX - TH / 2, HX + TH / 2, HH, opS, 'plaster', 'inwall', +1)
    wall_run(g, node, 'x', HZ, -HX - TH / 2, HX + TH / 2, HH, opN, 'plaster', 'inwall', -1)
    wall_run(g, node, 'z', -HX, -HZ + TH / 2, HZ - TH / 2, HH, [], 'plaster', 'inwall', +1)
    wall_run(g, node, 'z', HX, -HZ + TH / 2, HZ - TH / 2, HH, [], 'plaster', 'inwall', -1)
    for k, x in enumerate(XW):
        if k != 3: window_frame(g, node, 'x', -HZ, x, 1.3, W0, W1, -1)
        window_frame(g, node, 'x', HZ, x, 1.3, W0, W1, +1)
    bx(g, 'roof', -HX - .35, HH, -HZ - .35, HX + .35, HH + .22, HZ + .35, 'concrete', node=node, bevel=.02, segs=2)
    bx(g, 'felt', -HX - .3, HH + .22, -HZ - .3, HX + .3, HH + .245, HZ + .3, 'roof_felt', node=node, bevel=.01)
    for z in [-HZ + .9 * i for i in range(1, 11)]:                    # roofing felt laps (strips across the roof)
        bx(g, 'lap', -HX - .3, HH + .245, z - .02, HX + .3, HH + .255, z + .02, 'roof_felt', node=node, bevel=.004)
    for sx in (-1, 1):                                                 # galvanised drip edge
        bx(g, 'drip', sx * (HX + .35) - .015, HH + .16, -HZ - .37, sx * (HX + .35) + .015, HH + .27, HZ + .37, 'galv', node=node, bevel=.004)
    for sz in (-1, 1):
        bx(g, 'drip', -HX - .37, HH + .16, sz * (HZ + .35) - .015, HX + .37, HH + .27, sz * (HZ + .35) + .015, 'galv', node=node, bevel=.004)
    for (x, z) in ((-6, 1.2), (6, -1.4)):                              # roof vents + stove chimney
        bx(g, 'vent', x - .25, HH + .25, z - .25, x + .25, HH + .7, z + .25, 'concrete', node=node, bevel=.02, segs=2)
        bx(g, 'ventc', x - .32, HH + .7, z - .32, x + .32, HH + .76, z + .32, 'concrete', node=node, bevel=.015)
    g.cyl('flue', (9.5, HH + .25, 3.6), (9.5, HH + 1.3, 3.6), .1, 'flue', segs=12, node=node, bevel=.006)
    g.cyl('fluec', (9.5, HH + 1.3, 3.6), (9.5, HH + 1.36, 3.6), .16, 'flue', segs=12, node=node, bevel=.006, r1=.05)
    for (x, z, sz) in ((-HX - .05, -HZ - .05, -1), (HX + .05, HZ + .05, 1)):  # downpipes with brackets + splash blocks
        g.cyl('dp', (x, .15, z), (x, HH + .2, z), .05, 'galv', segs=10, node=node, bevel=0)
        g.cyl('dpb', (x, .15, z), (x + .0, .05, z + sz * .25), .05, 'galv', segs=10, node=node, bevel=0)
        for y in (.8, 1.9, 3.0):
            g.ring('br', (x, y, z), 'y', .055, .008, 'galv', node=node, segs=10, rsegs=4)
        bx(g, 'splash', x - .2, 0, z + sz * .15, x + .2, .05, z + sz * .6, 'concrete', node=node, bevel=.01)
    bx(g, 'plinth', -HX - .19, 0, -HZ - .19, HX + .19, .45, -HZ - .12, 'plinth', node=node, bevel=.01)   # rendered plinth band
    bx(g, 'plinth', -HX - .19, 0, HZ + .12, HX + .19, .45, HZ + .19, 'plinth', node=node, bevel=.01)
    bx(g, 'plinth', -HX - .19, 0, -HZ - .12, -HX - .12, .45, HZ + .12, 'plinth', node=node, bevel=.01)
    bx(g, 'plinth', HX + .12, 0, -HZ - .12, HX + .19, .45, HZ + .12, 'plinth', node=node, bevel=.01)
    bx(g, 'step', -1.1, 0, -HZ - .9, 1.1, .15, -HZ - .12, 'concrete', node=node, bevel=.015, segs=2)        # entrance step + canopy
    bx(g, 'canopy', -1.3, 2.62, -HZ - .9, 1.3, 2.74, -HZ - .12, 'concrete', node=node, bevel=.015, segs=2)
    for sx in (-1, 1):
        bx(g, 'dframe', sx * .75 - (.0 if sx > 0 else .07), 0, -HZ - .14, sx * .75 + (.07 if sx > 0 else 0), 2.32, -HZ + .14, 'frame', node=node, bevel=.006)
    bx(g, 'dframe', -.82, 2.25, -HZ - .14, .82, 2.32, -HZ + .14, 'frame', node=node, bevel=.006)
    g.box('blk', (0, 2.5, -HZ - .2), (.11, .07, .06), 'galv', node=node, bevel=.015, segs=2)               # bulkhead lamp over the door
    g.cyl('blkg', (0, 2.5, -HZ - .26), (0, 2.5, -HZ - .28), .055, 'lamp_tube', segs=12, node=node, bevel=0)
    bx(g, 'sign', -1.0, 2.82, -HZ - .2, 1.0, 3.22, -HZ - .14, 'sign_red', node=node, bevel=.008)          # slogan board
    g.tube('wire', [(-HX - .2, 3.3, -HZ - .14), (-8, 3.32, -HZ - .14), (-1.1, 3.3, -HZ - .14), (-.15, 2.6, -HZ - .2)], .01, 'cable', node=node, res=4)
    g.box('jb', (-HX + .3, 2.9, -HZ - .17), (.12, .15, .05), 'galv', node=node, bevel=.01)
    bx(g, 'floor', -HX + .145, 0, -HZ + .145, HX - .145, .03, HZ - .145, 'lino', node=node, bevel=0)
    bx(g, 'ceil', -HX + .145, HH - .04, -HZ + .145, HX - .145, HH - .02, HZ - .145, 'ceiling', node=node, bevel=0)


def bunk(g, node, x, z0):
    """two-tier steel bunk 1 x 2 m (code: beds at .35-.55 and 1.5-1.7, corner posts to 1.75), mattress, folded blanket, pillow"""
    for a in (-1, 1):
        for b in (0, 2):
            g.cyl('post', (x + a * .48, 0, z0 + b + (.03 if b == 0 else -.03)), (x + a * .48, 1.75, z0 + b + (.03 if b == 0 else -.03)), .02, 'bed_steel', segs=8, node=node, bevel=0)
    for y in (.4, 1.55):
        for a in (-1, 1):
            g.cyl('rail', (x + a * .48, y, z0 + .03), (x + a * .48, y, z0 + 1.97), .016, 'bed_steel', segs=6, node=node, bevel=0)
        for b in (.03, 1.97):
            g.cyl('rail', (x - .48, y, z0 + b), (x + .48, y, z0 + b), .016, 'bed_steel', segs=6, node=node, bevel=0)
        bx(g, 'matt', x - .45, y + .01, z0 + .05, x + .45, y + .14, z0 + 1.95, 'mattress', node=node, bevel=.03, segs=2)
        bx(g, 'blanket', x - .44, y + .14, z0 + 1.3, x + .44, y + .2, z0 + 1.75, 'blanket', node=node, bevel=.02, segs=2)
        bx(g, 'pillow', x - .3, y + .14, z0 + .12, x + .3, y + .24, z0 + .45, 'pillow', node=node, bevel=.04, segs=2)
    for b in (.03, 1.97):
        g.cyl('end', (x - .48, 1.0, z0 + b), (x + .48, 1.0, z0 + b), .012, 'bed_steel', segs=6, node=node, bevel=0)


def interior(g, node='interior'):
    for x in (-11.5, -7.3, -3.1, 5.3, 9.5):
        bunk(g, node, x, -3.5); bunk(g, node, x, 2.3)
    bx(g, 'table', -1.4, .74, -.9, 1.4, .78, .9, 'table_wood', node=node, bevel=.008)
    for sx in (-1, 1):
        for sz in (-1, 1):
            bx(g, 'tleg', sx * 1.3 - .03, 0, sz * .8 - .03, sx * 1.3 + .03, .74, sz * .8 + .03, 'table_wood', node=node, bevel=.004)
        bx(g, 'bench', -1.3, .42, sx * 1.25 - .14, 1.3, .46, sx * 1.25 + .14, 'table_wood', node=node, bevel=.006)
        for xx in (-1.15, 1.15):
            bx(g, 'bleg', xx - .025, 0, sx * 1.25 - .1, xx + .025, .42, sx * 1.25 + .1, 'table_wood', node=node, bevel=.004)
    for k in range(6):                                                 # steel lockers along the west wall
        z = -2.6 + k * .6
        bx(g, 'locker', -HX + .16, 0, z, -HX + .66, 1.85, z + .58, 'locker', node=node, bevel=.008)
        g.box('lh', (-HX + .67, 1.1, z + .45), (.01, .05, .012), 'bed_steel', node=node, bevel=.003)
        for y in (1.65, 1.72):
            bx(g, 'lv', -HX + .66, y, z + .1, -HX + .667, y + .02, z + .48, 'bed_steel', node=node, bevel=0)
    g.ylathe('stove', [(0, .0), (0, .28), (.05, .3), (.95, .3), (1.0, .26), (1.05, .0)], 'stove', segs=16, c=(9.5, 3.6), node=node, bevel=0)
    g.cyl('pipe', (9.5, 1.05, 3.6), (9.5, HH - .02, 3.6), .08, 'stove', segs=10, node=node, bevel=0)
    for x in (-7, 7):                                                   # fluorescent ceiling lamp boxes (code .9 x .06 x .24)
        bx(g, 'lampb', x - .45, HH - .1, -.12, x + .45, HH - .04, .12, 'galv', node=node, bevel=.006)
        bx(g, 'lampt', x - .42, HH - .105, -.09, x + .42, HH - .1, .09, 'lamp_tube', node=node, bevel=0)
    bx(g, 'leaf', .75, 0, -HZ + .14, .8, 2.2, -HZ + 1.6, 'door_wood', node=node, bevel=.008)      # open door leaf (swung in, 90 deg)
    bx(g, 'board', -4, 1.2, HZ - .16, -1.6, 2.2, HZ - .13, 'board', node=node, bevel=.006)          # notice board


def build():
    g = K.Kit('base_barracks')
    g.define('plaster', 'concrete', c=(.47, .44, .36), r=.9, wc=(.3, .29, .27), wa=.25, g=.8, mb=.45, st=1.0, stc=(.085, .08, .065),
             hv=.18, patch=.7, patch_f=.35, mud=.7, mh=.9, dust=.15, sun=.12, rv=.12)
    g.define('plinth', 'concrete', c=(.2, .2, .19), r=.92, wa=.3, g=.85, mb=.6, st=.5, mud=.9, mh=.5, form=.15)
    g.define('concrete', 'concrete', c=(.3, .29, .27), r=.9, wa=.35, g=.8, mb=.6, st=.6, stc=(.08, .075, .065), dust=.3, form=.3)
    g.define('roof_felt', 'rubber', c=(.035, .034, .032), r=.82, wa=0, g=.6, mb=.4, kind='blast', dust=.6, dc=(.11, .1, .085), st=0, hv=.2)
    g.define('galv', 'steel', c=(.3, .31, .31), r=.45, m=.9, wa=.3, g=.8, mb=.06, kind='rust', st=.6, stc=(.12, .06, .03))
    g.define('flue', 'corrugated', c=(.12, .08, .05), r=.8, m=.3, wc=(.2, .1, .04), wm=0.0, wa=.4, g=1.0, mb=.2, gc=(.01, .01, .01))
    g.define('frame', 'painted_steel', c=(.17, .19, .15), r=.65, m=0.0, wc=(.2, .14, .08), wr=.8, wm=0.0, wa=.85, g=.8, mb=.2,
             kind='wood', grain='y', pc=(.28, .24, .18), st=.3)
    g.define('sill', 'concrete', c=(.32, .31, .29), r=.88, wa=.4, g=.85, mb=.5, st=.8, stc=(.07, .065, .055))
    g.define('sign_red', 'paint_red', c=(.32, .025, .02), r=.6, wa=.5, wc=(.25, .24, .22), g=.7, st=.5, sun=.3)
    g.define('cable', 'rubber', c=(.02, .02, .02), r=.6)
    g.define('inwall', 'concrete', c=(.11, .16, .12), r=.75, wa=.3, wc=(.3, .3, .28), g=.6, mb=.2, st=.15, sun=0, dust=0,
             vgrad=(1.18, 1.22, (.48, .46, .4)), hv=.08)
    g.define('ceiling', 'concrete', c=(.5, .48, .43), r=.9, wa=0, g=.5, mb=.2, st=.1, sun=0, dust=0)
    g.define('lino', 'rubber', c=(.16, .1, .06), r=.45, wa=.5, wc=(.1, .08, .06), wr=.7, g=.7, mb=.1, kind='checker', st=0, sun=0, dust=.3, hs=.3)
    g.define('bed_steel', 'painted_steel', c=(.05, .06, .045), r=.5, wa=.5, g=.6, st=0, sun=0)
    g.define('mattress', 'canvas', c=(.2, .19, .15), r=.92, wa=.1, g=.6, st=0, sun=0, dust=0)
    g.define('blanket', 'canvas', c=(.06, .07, .045), r=.95, wa=.1, g=.5, st=0, sun=0, dust=0)
    g.define('pillow', 'canvas', c=(.45, .44, .4), r=.92, wa=.1, g=.5, st=0, sun=0, dust=0)
    g.define('table_wood', 'wood', c=(.2, .12, .06), r=.6, wc=(.3, .2, .1), wa=.6, g=.7, mb=.3, grain='x', st=0, sun=0)
    g.define('door_wood', 'wood', c=(.12, .14, .1), r=.6, wc=(.25, .17, .1), wa=.7, g=.7, mb=.3, grain='y', pc=(.22, .16, .1), st=.2)
    g.define('locker', 'painted_steel', c=(.1, .13, .1), r=.5, wa=.6, g=.6, st=.1, sun=0)
    g.define('stove', 'painted_steel', c=(.02, .02, .02), r=.7, m=.3, wa=.4, wc=(.15, .07, .03), g=.9, st=0, sun=0)
    g.define('board', 'wood', c=(.25, .17, .09), r=.8, wa=.3, g=.6, grain='x', st=0, sun=0)
    g.define('curtain', 'canvas', c=(.25, .18, .1), r=.95, wa=0, g=.5, st=0, sun=0, dust=0)
    for m_ in ('win_lit', 'win_dark', 'lamp_tube'): g.define(m_, 'emissive')
    for nd in ('shell', 'interior', 'door2', 'glass1', 'glass2'): g.pivot(nd, (0, 0, 0))
    shell(g); interior(g)
    bx(g, 'leaf2', -.74, 0, -HZ - .03, .74, 2.24, -HZ + .03, 'door_wood', node='door2', bevel=.01, segs=2)
    for y in (.3, 1.1, 1.9):
        bx(g, 'rail2', -.7, y, -HZ - .05, .7, y + .12, -HZ - .03, 'door_wood', node='door2', bevel=.008)
    g.box('knob', (.55, 1.05, -HZ - .07), (.02, .06, .02), 'galv', node='door2', bevel=.006)
    litS1, litN1 = {0, 2, 5, 6}, {0, 2, 4, 6}
    litS2, litN2 = {1, 5, 7}, {0, 1, 3, 4, 6, 7}
    for k, x in enumerate(XW):
        if k != 3:
            pane(g, 'glass1', 'x', -HZ, x, 1.3, 1.05, 2.05, 'win_lit' if k in litS1 else 'win_dark', out_sign=-1)
            pane(g, 'glass2', 'x', -HZ, x, 1.3, 1.05, 2.05, 'win_lit' if k in litS2 else 'win_dark', curtain='curtain', out_sign=-1)
        pane(g, 'glass1', 'x', HZ, x, 1.3, 1.05, 2.05, 'win_lit' if k in litN1 else 'win_dark', out_sign=1)
        pane(g, 'glass2', 'x', HZ, x, 1.3, 1.05, 2.05, 'win_lit' if k in litN2 else 'win_dark', curtain='curtain', out_sign=1)
    slog, a = A.text_img('slogan', ['경계를 늦추지 말라'], px=48, stencil=False)
    A.decal(g, 'sign_red', slog, (0, 3.02, -HZ - .2), (-1, 0, 0), (0, 1, 0), 1.8, 1.8 / a, col=(.75, .72, .62), depth=.05, wear=.5, node='shell')
    num, a2 = A.text_img('bnum', ['3'], px=64, stencil=False)
    for sx in (-1, 1):
        A.decal(g, 'plaster', num, (sx * (HX + .125), 2.7, -3.2 * sx), (0, 0, -sx), (0, 1, 0), .5 * a2, .5, col=(.08, .08, .07), depth=.05, wear=.5, node='shell')
    plate, a3 = A.text_img('bplate', ['제3중대 막사'], px=40, stencil=False)
    A.decal(g, 'plaster', plate, (1.35, 1.6, -HZ - .125), (-1, 0, 0), (0, 1, 0), .5, .5 / a3, col=(.06, .06, .06), depth=.05, wear=.3, node='shell')
    g.anchor('lamp1', (-7, 3.23, 0)); g.anchor('lamp2', (7, 3.23, 0)); g.anchor('door', (0, 0, -HZ))
    g.finish()

    def custom():
        A.factor(g.mats['win_dark'], (.02, .025, .03), rough=.06, metal=0.0, alpha=.55, blend=True)
        nt = g.mats['win_lit']
        A.factor(nt, (.5, .4, .3), rough=.1, metal=0.0, alpha=.45, blend=True)
        bs = [n for n in nt.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
        bs.inputs['Emission Color'].default_value = (1.0, .66, .35, 1); bs.inputs['Emission Strength'].default_value = 1.2
        A.emissive(g.mats['lamp_tube'], (1.0, .9, .75), 3.0, base=(.8, .8, .75))

    def place():                                                        # review: barracks 2 next to barracks 1
        pass
    V2 = [Vector((-.55, -1.0, .45)), Vector((.6, .9, .35)), Vector((-.15, -1.0, 1.6))]
    A.run(g, bake_kw=dict(edge_r=.01, cav_d=.04, ao_d=.8, scale=.06), keep=('win_lit', 'win_dark', 'lamp_tube'), custom=custom,
          groups=[('b1', ['shell', 'interior', 'glass1'], None, V2)],
          close=[('c_door', (0, 1.6, -4.5), (-.25, .12, -1.0), 7.0, 35), ('c_corner', (-14, 1.8, -4.5), (-.7, .25, -1.0), 9.0, 35),
                 ('c_in', (-5, 1.3, 0), (.9, .3, -.25), 6.0, 24, A.lights_at(g, [(-7, 3.0, 0), (7, 3.0, 0)]))])


if __name__ == '__main__':
    build()

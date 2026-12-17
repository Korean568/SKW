# palace_set.py — SKW story 3 palace interior hero kit (mod_palace.js build(): hall columns, corridor pilasters, chandeliers, wall
# sconces, door leaves, meeting-room chairs): 1k maps.
# games: skw
# budget: 46000 1.0
# maps: 1k
# Every node is an EMPTY at the code's local origin + '<node>_mesh' (code frames kept, so the module swaps its procedural batch for a
# clone of the node with the same instance matrices):
#   column       hall marble column, code col(10): origin floor centre, 10 m to the ceiling; plinth 1.32 sq (collision box +-.62),
#                fluted shaft r .5, gilt astragal + stucco capital (top block .7 half)                       PIL x 8/12.5/22.5, z 29.5/38.5
#   pilaster     corridor wall pilaster (code PLS batch): origin floor at the wall face, +Z into the room, 5.1 m; base x +-.42, z -.1..+.32
#   chandelier   code chandelier batch: origin = ceiling fixing point, hangs down to y -2.62 (2 tiers: 10 arms R .95 at y -1.75,
#                6 arms R .55 at y -1.25; crystal festoons + drops); instances at (0,7.2,+-4.6) s 1, (17,10,34) s 1.45, (19,5.2,65) s .72
#   sconce       wall lamp (code SC batch): origin at the wall face on the floor (code ins([x,.1,z]) adds .1), backplate at y 3, 2 arms + shades
#   door_grand   meeting-room leaf, code leaf(1.3, 4.2, lux): origin = hinge axis at the floor, +X width, thickness +-.06 (z)
#   door_office  office leaf, code leaf(1, 3.4, lux)                 door_side   side-door leaf, code leaf(1.1, 2.7, plain)
#                (double doors: the second leaf is the same node turned by PI, as the code does)
#   chair        meeting chair, code chair(1.28): origin seat centre on the floor, +Z = the sitter's front     chair_high  head chair, chair(1.55)
# Lights: materials 'bulb' (emissive candle bulbs) and 'shade' (lit fabric shades) are plain factor materials; crystals use 'crystal'
# (alpha blend).  Empties: pt_lamp (chandelier light centre, y -1.6) and pt_sconce (y 3.08, z .25).
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import village_house as V
from village_house import A, K, bpy, bmesh, Vector, PI, bx, surf, rbox

H = 10.0


def ring_y(ys):
    """map v in [0, 1] to a list of heights (non-uniform rows)"""
    n = len(ys) - 1
    def f(v):
        x = min(max(v, 0.0), 1.0) * n; i = min(int(x), n - 1); t = x - i
        return ys[i] + (ys[i + 1] - ys[i]) * t
    return f


def column(g, node='column'):
    """origin floor centre; code: plinth .66 half to .42, gilt .58 half .42..56, shaft .5 half to h-.7, gilt band h-.86..76, capital .6/.7 half"""
    bx(g, 'plinth', -.66, 0, -.66, .66, .3, .66, 'marble_dark', node=node, bevel=.015, segs=2)
    bx(g, 'plinth2', -.62, .3, -.62, .62, .34, .62, 'marble_dark', node=node, bevel=.01, segs=2)
    base = [(.34, .6), (.36, .6), (.4, .59), (.42, .57), (.425, .575), (.44, .58), (.46, .57), (.47, .555), (.5, .53), (.52, .535), (.55, .545), (.58, .54), (.6, .52),
            (.62, .505), (.63, .5)]
    g.ylathe('base', base, 'marble', segs=36, c=(0, 0), node=node, bevel=0)
    g.ylathe('fil', [(.42, .58), (.425, .592), (.455, .592), (.46, .58)], 'gilt', segs=48, c=(0, 0), node=node, bevel=0, cap=False)
    y0, y1 = .63, H - .9
    ys = [y0, y0 + .06, y0 + .14, y0 + .3, 2.5, 4.5, 6.5, y1 - .3, y1 - .14, y1 - .06, y1]
    fy = ring_y(ys)
    NF = 20
    def fl(u, v):
        y = fy(v); th = u * 2 * PI
        r = .5 - .04 * ((y - y0) / (y1 - y0)) ** 1.4                    # entasis
        ph = (th * NF / (2 * PI)) % 1.0
        dep = 0.0
        if .12 < ph < .88: dep = .028 * math.sqrt(max(0.0, 1 - ((ph - .5) / .38) ** 2))
        fade = min(1.0, max(0.0, (y - y0 - .08) / .18), max(0.0, (y1 - .08 - y) / .18))
        rr = r - dep * fade
        return (rr * math.cos(th), y, rr * math.sin(th))
    surf(g, 'shaft', fl, NF * 6, len(ys) - 1, 'marble', node, hint=lambda p: (p[0], 0, p[2]), smooth=True)
    cap = [(y1, .47), (y1 + .02, .48), (y1 + .05, .49), (y1 + .1, .47), (y1 + .14, .47)]
    g.ylathe('neck', cap, 'marble', segs=36, c=(0, 0), node=node, bevel=0, cap=False)
    g.ring('astr', (0, H - .81, 0), 'y', .475, .035, 'gilt', node=node, segs=36, rsegs=6)
    ech = [(H - .76, .47), (H - .72, .5), (H - .66, .56), (H - .6, .6), (H - .56, .615), (H - .52, .62)]
    g.ylathe('ech', ech, 'stucco', segs=36, c=(0, 0), node=node, bevel=0)
    for k in range(24):                                                # egg-and-dart band (gilt eggs)
        a = k / 24 * 2 * PI
        y = H - .62
        g.ylathe('egg', [(y - .045, 0), (y - .04, .018), (y - .01, .025), (y + .02, .02), (y + .04, 0)], 'gilt', segs=8, c=(math.cos(a) * .6, math.sin(a) * .6), node=node, bevel=0)
    bx(g, 'abac', -.66, H - .52, -.66, .66, H - .4, .66, 'stucco', node=node, bevel=.015, segs=2)
    bx(g, 'abg', -.675, H - .4, -.675, .675, H - .37, .675, 'gilt', node=node, bevel=.006)
    bx(g, 'top', -.7, H - .37, -.7, .7, H, .7, 'stucco', node=node, bevel=.012, segs=2)
    bx(g, 'topg', -.715, H - .2, -.715, .715, H - .16, .715, 'gilt', node=node, bevel=.006)


def pilaster(g, node='pilaster'):
    """origin at the wall face on the floor, +Z into the room; code base x +-.42 z -.1..32 to .32, shaft +-.35 z -.1..25 to 4.6,
    gilt band 4.0..4.1, capital +-.44 z -.1..33 4.6..5.1"""
    bx(g, 'pb', -.42, 0, -.1, .42, .3, .32, 'marble_dark', node=node, bevel=.012, segs=2)
    bx(g, 'pb2', -.39, .3, -.1, .39, .36, .29, 'marble', node=node, bevel=.012, segs=2)
    bx(g, 'pcore', -.35, .36, -.1, .35, 4.6, .2, 'marble', node=node, bevel=.004)
    N = 3
    def path(u):
        L = [(-.35, .2), (-.35, .25)]
        k = 40
        for i in range(k + 1):
            x = -.35 + .7 * i / k
            ph = (x + .27) / .54 * N
            d = 0.0
            if 0 < ph < N:
                f = ph % 1.0
                if .15 < f < .85: d = .018 * math.sqrt(max(0.0, 1 - ((f - .5) / .35) ** 2))
            L.append((x, .25 - d))
        L += [(.35, .25), (.35, .2)]
        i = min(int(u * (len(L) - 1) + 1e-9), len(L) - 1)
        return L[i]
    NP = 40 + 5
    ys = [.36, .5, .6, 3.8, 3.9, 4.0]
    fy = ring_y(ys)
    def fr(u, v):
        x, z = path(u)
        y = fy(v)
        if (y < .55 or y > 3.85) and abs(x) < .35 and z < .25: z = .25
        return (x, y, z)
    surf(g, 'pfront', fr, NP - 1, len(ys) - 1, 'marble', node, hint=lambda p: (0, 0, 1) if abs(p[0]) < .345 else (p[0], 0, 0), smooth=False)
    bx(g, 'pup', -.35, 4.0, -.1, .35, 4.6, .25, 'marble', node=node, bevel=.004)
    bx(g, 'pg', -.38, 4.0, -.1, .38, 4.1, .28, 'gilt', node=node, bevel=.006, segs=2)
    bx(g, 'pc1', -.4, 4.6, -.1, .4, 4.72, .29, 'stucco', node=node, bevel=.01, segs=2)
    g.cyl('pcg', (-.4, 4.75, .3), (.4, 4.75, .3), .03, 'gilt', segs=10, node=node, bevel=0, bsegs=1)
    bx(g, 'pc2', -.44, 4.72, -.1, .44, 5.1, .33, 'stucco', node=node, bevel=.015, segs=2)
    for sx in (-1, 1):                                                 # small volutes
        g.ring('vol', (sx * .36, 4.86, .335), 'z', .06, .018, 'gilt', node=node, segs=14, rsegs=5)
    bx(g, 'pcap', -.46, 5.0, -.1, .46, 5.1, .35, 'gilt', node=node, bevel=.006)


def gem(g, name, c, r, h, mat, node, segs=6):
    """crystal drop (faceted, pointed at both ends)"""
    return g.ylathe(name, [(c[1] + h * .5, 0), (c[1] + h * .22, r), (c[1] - h * .1, r * .9), (c[1] - h * .5, 0)], mat, segs=segs, c=(c[0], c[2]), node=node, bevel=0)


def chandelier(g, node='chandelier'):
    """origin = ceiling fixing point; code extents: stem to y -1.1, body -2.05..-1.1, tier 1 R .95 at -1.75, tier 2 R .55 at -1.25"""
    g.ylathe('rose', [(0, .26), (-.03, .25), (-.06, .2), (-.09, .1), (-.1, .04), (-.11, 0)], 'gilt', segs=32, c=(0, 0), node=node, bevel=0)
    for k in range(7):                                                  # chain
        y = -.13 - k * .13
        g.ring('lk', (0, y, 0), 'x' if k % 2 else 'z', .045, .009, 'gilt', node=node, segs=10, rsegs=4)
    body = [(-1.04, 0), (-1.04, .05), (-1.1, .07), (-1.2, .06), (-1.32, .1), (-1.42, .08), (-1.5, .14), (-1.62, .2), (-1.72, .19), (-1.8, .22), (-1.88, .17),
            (-1.96, .1), (-2.05, .12), (-2.12, .08), (-2.2, .04), (-2.24, 0)]
    g.ylathe('body', body, 'gilt', segs=28, c=(0, 0), node=node, bevel=0)
    for (n, R, y, cr, s) in ((10, .95, -1.75, .05, 1.0), (6, .55, -1.25, .04, .8)):
        for k in range(n):
            a = k / n * 2 * PI + (PI / n if n == 6 else 0)
            ca, sa = math.cos(a), math.sin(a)
            pts = []
            for i in range(6):
                t = i / 5
                rr = .12 + (R - .12) * t
                yy = y - .07 + .3 * math.sin(t * PI) * (1 - .3 * t) - .12 * t * t
                if t > .85: yy += .1 * (t - .85) / .15
                pts.append((ca * rr, yy, sa * rr))
            g.tube('arm', pts, .016 * s, 'gilt', node=node, res=4, smooth_path=True)
            g.tube('scroll', [(ca * R * .55, y + .17, sa * R * .55), (ca * R * .5, y + .02, sa * R * .5), (ca * R * .6, y - .1, sa * R * .6), (ca * R * .68, y - .06, sa * R * .68)],
                   .009 * s, 'gilt', node=node, res=4, smooth_path=True)
            cx, cy, cz = ca * R, y - .02, sa * R
            g.ylathe('cup', [(cy - .05, 0), (cy - .045, .03), (cy - .01, .055 * s), (cy, .065 * s), (cy + .006, .06 * s)], 'gilt', segs=12, c=(cx, cz), node=node, bevel=0)
            g.ylathe('bob', [(cy + .006, .075 * s), (cy + .012, .085 * s), (cy + .016, .08 * s)], 'crystal', segs=12, c=(cx, cz), node=node, bevel=0)
            g.cyl('cand', (cx, cy + .012, cz), (cx, cy + .14 * s, cz), .018 * s, 'wax', segs=10, node=node, bevel=0, bsegs=1)
            g.ylathe('flame', [(cy + .14 * s, .006), (cy + .16 * s, .02), (cy + .19 * s, .024), (cy + .22 * s, .016), (cy + .25 * s, 0)], 'bulb', segs=10, c=(cx, cz), node=node, bevel=0)
            for j in range(3):                                          # drops under the cup
                gem(g, 'drop', (cx * 1.03, cy - .1 - j * .085, cz * 1.03), cr * .5, cr * 1.6, 'crystal', node)
                g.cyl('dlink', (cx * 1.03, cy - .06 - j * .085, cz * 1.03), (cx * 1.03, cy - .085 - j * .085, cz * 1.03), .003, 'gilt', segs=4, node=node, bevel=0, bsegs=1)
            if n == 10:                                                 # bead festoon to the next arm
                a2 = (k + 1) / n * 2 * PI; c2, s2 = math.cos(a2), math.sin(a2)
                for b in range(1, 10):
                    t = b / 10
                    px, pz = ca * R * (1 - t) + c2 * R * t, sa * R * (1 - t) + s2 * R * t
                    py = cy - .04 - .22 * math.sin(t * PI)
                    gem(g, 'bead', (px * .99, py, pz * .99), .013, .03, 'crystal', node, segs=4)
    for (n, R, y) in ((24, 1.05, -1.95), (16, .7, -1.5), (10, .35, -2.2)):
        for k in range(n):
            a = k / n * 2 * PI; cx, cz = math.cos(a) * R, math.sin(a) * R
            g.cyl('str', (cx, y, cz), (cx, y - .24, cz), .0025, 'gilt', segs=4, node=node, bevel=0, bsegs=1)
            gem(g, 'pend', (cx, y - .3, cz), .022, .1, 'crystal', node)
    g.ring('hoop', (0, -1.95, 0), 'y', 1.05, .012, 'gilt', node=node, segs=48, rsegs=5)
    g.ring('hoop2', (0, -1.5, 0), 'y', .7, .01, 'gilt', node=node, segs=36, rsegs=5)
    g.ylathe('ball', [(-2.24, 0), (-2.3, .07), (-2.4, .1), (-2.5, .07), (-2.58, .02), (-2.62, 0)], 'crystal', segs=12, c=(0, 0), node=node, bevel=0)
    g.anchor('lamp', (0, -1.6, 0))


def sconce(g, node='sconce'):
    """origin at the wall face on the floor; code backplate pill [0,3,.03] [.09,.2,.03], arms to x +-.22, cups at y 3.0 z .25"""
    ob = g.ylathe('bp', [(2.78, 0), (2.8, .07), (2.88, .09), (3.0, .075), (3.12, .09), (3.2, .07), (3.22, 0)], 'gilt', segs=16, c=(0, 0), node=node, bevel=0, sz=.4)
    g.deform(ob, lambda p: (p[0], p[1], max(p[2], 0.0) + .005))
    for s in (-1, 1):
        pts = [(s * .02, 2.92, .05), (s * .1, 2.88, .12), (s * .2, 2.93, .2), (s * .22, 3.0, .25)]
        g.tube('sarm', pts, .013, 'gilt', node=node, res=6, smooth_path=True)
        g.ylathe('scup', [(2.97, 0), (2.98, .03), (3.0, .045), (3.01, .04)], 'gilt', segs=12, c=(s * .22, .25), node=node, bevel=0)
        g.cyl('scand', (s * .22, 3.0, .25), (s * .22, 3.09, .25), .014, 'wax', segs=8, node=node, bevel=0, bsegs=1)
        g.ylathe('sbulb', [(3.09, .005), (3.11, .016), (3.13, .017), (3.16, 0)], 'bulb', segs=8, c=(s * .22, .25), node=node, bevel=0)
        g.ylathe('shade', [(3.04, .1), (3.1, .085), (3.17, .065), (3.2, .055)], 'shade', segs=16, c=(s * .22, .25), node=node, bevel=0, cap=False)
        g.ring('shr', (s * .22, 3.04, .25), 'y', .1, .004, 'gilt', node=node, segs=16, rsegs=4)
        for j in range(2): gem(g, 'sd', (s * .22, 2.93 - j * .06, .25), .012, .045, 'crystal', node)
    g.ylathe('fin', [(2.78, 0), (2.74, .02), (2.7, .012), (2.66, 0)], 'gilt', segs=8, c=(0, .03), node=node, bevel=0)
    g.anchor('sconce', (0, 3.08, .25))


def leaf(g, node, w, h, lux):
    """door leaf, code leaf(w, h, lux): origin = hinge axis on the floor, +X width, thickness +-.06"""
    bx(g, 'slab', .0, 0, -.06, w, h, .06, 'walnut', node=node, bevel=.008, segs=2)
    ph = [(.35, h * .42), (h * .52, h - .3)] if lux else [(.3, h * .45), (h * .55, h - .25)]
    for (y0, y1) in ph:
        for s in (-1, 1):
            z0, z1 = sorted((s * .06, s * .07))
            bx(g, 'rail', .12, y0 - .02, z0, w - .12, y0, z1, 'walnut', node=node, bevel=.003)
            bx(g, 'rail', .12, y1, z0, w - .12, y1 + .02, z1, 'walnut', node=node, bevel=.003)
            a, b = sorted((s * .055, s * .08))
            ob = bx(g, 'field', .16, y0 + .04, a, w - .16, y1 - .04, b, 'walnut_panel', node=node, bevel=.022, segs=3)
            a2, b2 = sorted((s * .075, s * .088))
            bx(g, 'boss', .24, y0 + .12, a2, w - .24, y1 - .12, b2, 'walnut_panel', node=node, bevel=.01, segs=2)
            if lux:
                z = s * .083
                for (p, q) in (((.18, y0 + .06), (w - .18, y0 + .06)), ((w - .18, y0 + .06), (w - .18, y1 - .06)), ((w - .18, y1 - .06), (.18, y1 - .06)), ((.18, y1 - .06), (.18, y0 + .06))):
                    g.cyl('gm', (p[0], p[1], z), (q[0], q[1], z), .009, 'gilt', segs=6, node=node, bevel=0, bsegs=1)
    for s in (-1, 1):                                                  # long pull + backplate, both faces
        z0 = s * .06
        g.ylathe('bplate', [(h * .47 - .26, 0), (h * .47 - .25, .035), (h * .47 + .25, .035), (h * .47 + .26, 0)], 'gilt', segs=12, c=(w - .12, z0), node=node, bevel=0, sz=.25)
        for yy in (h * .47 - .15, h * .47 + .15):
            g.cyl('post', (w - .12, yy, z0), (w - .12, yy, z0 + s * .06), .01, 'gilt', segs=8, node=node, bevel=0, bsegs=1)
        g.cyl('pull', (w - .12, h * .47 - .19, z0 + s * .06), (w - .12, h * .47 + .19, z0 + s * .06), .016, 'gilt', segs=12, node=node, bevel=.002, bsegs=1)
        g.cyl('key', (w - .12, h * .47 - .32, z0), (w - .12, h * .47 - .32, z0 + s * .004), .022, 'gilt', segs=10, node=node, bevel=0, bsegs=1)
    for yy in (.35, h / 2, h - .45):                                   # hinge knuckles on the hinge edge
        g.cyl('hk', (0, yy - .08, 0), (0, yy + .08, 0), .018, 'gilt', segs=10, node=node, bevel=.002, bsegs=1)
        g.ylathe('hf', [(yy + .08, .018), (yy + .1, .012), (yy + .11, 0)], 'gilt', segs=10, c=(0, 0), node=node, bevel=0)
    if lux: door_rosettes(g, node, w, h)


def door_rosettes(g, node, w, h):
    ph = [(.35, h * .42), (h * .52, h - .3)]
    for (y0, y1) in ph:
        cy = (y0 + y1) / 2
        for s in (-1, 1):
            pr = [(.087, .062), (.094, .068), (.1, .05), (.106, .02), (.11, 0)]
            g.lathe('ros', [(s * z, r) for (z, r) in pr], 'gilt', segs=16, c=(w / 2, cy), node=node, bevel=0)


def chair(g, node, hb):
    """code chair(hb): seat frame .32..41, cushion top ~.5, back to hb leaning back, arms at x +-.28/.29, turned legs .33"""
    bx(g, 'frame', -.28, .32, -.27, .28, .41, .27, 'walnut', node=node, bevel=.01, segs=2)
    for (x, z) in ((-.23, -.23), (.23, -.23), (-.23, .22), (.23, .22)):
        g.ylathe('leg', [(0, .02), (.02, .03), (.05, .026), (.12, .02), (.16, .028), (.2, .02), (.3, .026), (.33, .03)], 'walnut', segs=10, c=(x, z), node=node, bevel=0)
        g.ylathe('foot', [(0, 0), (.005, .033), (.02, .03)], 'gilt', segs=10, c=(x, z), node=node, bevel=0)
    rbox(g, 'cush', -.26, .4, -.245, .26, .51, .255, 'leather', node=node, bevel=.045, segs=3)
    for i in range(13):                                               # brass nailheads along the seat front
        x = -.25 + i * .5 / 12
        g.cyl('nail', (x, .38, .272), (x, .38, .277), .006, 'gilt', segs=6, node=node, bevel=0, bsegs=1)
    lean = .05
    zb = lambda y: -.25 - lean * (y - .5)
    def back(u, v, front=True):
        x = -.25 + .5 * u; y = .5 + (hb - .5) * v
        bow = .035 * math.sin(u * PI) * math.sin(v * PI)
        return (x, y, zb(y) + (bow if front else -.07))
    surf(g, 'backf', lambda u, v: back(u, v, True), 14, 18, 'leather', node, hint=(0, 0, 1))
    surf(g, 'backr', lambda u, v: (-.26 + .52 * u, .5 + (hb - .5) * v, zb(.5 + (hb - .5) * v) - .075), 2, 2, 'leather', node, hint=(0, 0, -1), smooth=False)
    for sx in (-1, 1):
        surf(g, 'backs', lambda u, v, sx=sx: (sx * .255, .5 + (hb - .5) * v, zb(.5 + (hb - .5) * v) - .075 + .095 * u), 2, 3, 'leather', node, hint=(sx, 0, 0), smooth=False)
    for i in range(3):                                                # button tufting (diamond grid)
        for j in range(4 if hb > 1.4 else 3):
            x = -.15 + i * .15; y = .66 + j * .2 + (.1 if i % 2 else 0)
            if y > hb - .08: continue
            z0 = zb(y) + .03
            g.lathe('btn', [(z0 - .012, .011), (z0, .009), (z0 + .006, 0)], 'leather_dark', segs=8, c=(x, y), node=node, bevel=0)
    pts = [(math.sin(a) * .29, hb + .03 + .05 * math.cos(a), zb(hb) - .04) for a in [(-.5 + i / 6) * PI for i in range(7)]]
    g.tube('crest', pts, .032, 'walnut', node=node, res=6, smooth_path=True)
    g.ylathe('fin', [(hb + .07, .025), (hb + .1, .03), (hb + .13, 0)], 'gilt', segs=10, c=(0, zb(hb) - .04), node=node, bevel=0)
    for s in (-1, 1):
        g.tube('stile', [(s * .28, .41, zb(.41) - .03), (s * .285, (hb + .5) / 2, zb((hb + .5) / 2) - .04), (s * .28, hb + .03, zb(hb) - .04)], .028, 'walnut', node=node, res=8, smooth_path=True)
        g.tube('arm', [(s * .29, .64, -.27), (s * .3, .655, -.05), (s * .3, .655, .15), (s * .29, .62, .25)], .025, 'walnut', node=node, res=8, smooth_path=True)
        rbox(g, 'pad', s * .29 - .04, .66, -.2, s * .29 + .04, .7, .18, 'leather', node=node, bevel=.018, segs=2)
        g.tube('supp', [(s * .29, .41, .21), (s * .3, .5, .235), (s * .29, .62, .25)], .02, 'walnut', node=node, res=8, smooth_path=True)
        g.ylathe('knob', [(.6, .03), (.63, .034), (.66, 0)], 'gilt', segs=10, c=(s * .29, .255), node=node, bevel=0)


def materials(g):
    IN = dict(st=0, sun=0, dust=0, mud=0)
    g.define('marble', 'whitepl', x4='marble', c=(.6, .55, .46), r=.16, wc=(.62, .57, .48), wr=.25, wa=.2, g=.4, gc=(.2, .17, .13), mb=.01, kind='', hv=.1,
             vs=1.4, vd=2.6, vc=(.28, .22, .16), rv=.06, **IN)
    g.define('marble_dark', 'whitepl', x4='marble', c=(.035, .04, .036), r=.14, wc=(.1, .1, .09), wr=.25, wa=.25, g=.3, mb=.01, kind='', hv=.15,
             vs=2.2, vd=3.0, vc=(.45, .45, .42), cloud=(.05, .07, .055), rv=.05, **IN)
    g.define('stucco', 'concrete', c=(.52, .47, .38), r=.6, wc=(.6, .55, .45), wa=.15, g=.55, gc=(.12, .1, .07), mb=.1, kind='', hv=.08, **IN)
    g.define('gilt', 'brass', x4='gilt', c=(.8, .56, .24), r=.28, wc=(.95, .75, .4), wr=.2, wa=.4, g=.55, gc=(.08, .05, .02), mb=.02, kind='', rub=.7, **IN)
    g.define('walnut', 'wood', c=(.09, .035, .015), r=.28, wc=(.2, .1, .05), wr=.4, wa=.35, g=.55, mb=.04, grain='y', **IN)
    g.define('walnut_panel', 'wood', c=(.11, .045, .02), r=.26, wc=(.22, .11, .05), wr=.4, wa=.3, g=.55, mb=.04, grain='x', **IN)
    g.define('leather', 'rubber', x4='leather', c=(.06, .022, .012), r=.42, wc=(.12, .06, .035), wr=.3, wa=.45, g=.55, mb=.05, kind='', gs=260, **IN)
    g.define('leather_dark', 'rubber', c=(.03, .012, .007), r=.35, wa=0, g=.3, kind='', **IN)
    g.define('wax', 'whitepl', c=(.72, .68, .58), r=.35, wa=0, g=.2, **IN)
    for m in ('bulb', 'shade', 'crystal'): g.define(m, 'emissive')


def build():
    g = K.Kit('palace_set')
    materials(g)
    for nd in ('column', 'pilaster', 'chandelier', 'sconce', 'door_grand', 'door_office', 'door_side', 'chair', 'chair_high'): g.pivot(nd, (0, 0, 0))
    column(g); pilaster(g); chandelier(g); sconce(g)
    leaf(g, 'door_grand', 1.3, 4.2, True); leaf(g, 'door_office', 1.0, 3.4, True); leaf(g, 'door_side', 1.1, 2.7, False)
    chair(g, 'chair', 1.28); chair(g, 'chair_high', 1.55)
    g.finish()

    def custom():
        A.emissive(g.mats['bulb'], (1.0, .78, .5), 6.0, base=(1, .9, .75))
        A.emissive(g.mats['shade'], (1.0, .72, .42), 1.6, base=(.75, .55, .35))
        A.factor(g.mats['crystal'], (.92, .95, 1.0), rough=.03, metal=0.0, alpha=.42, blend=True)
    V2 = [Vector((-.55, -1.0, .42)), Vector((.6, .9, .35)), Vector((-.15, -1.0, 1.0))]
    A.run(g, bake_kw=dict(edge_r=.004, cav_d=.02, ao_d=.25, scale=.25), keep=('bulb', 'shade', 'crystal'), custom=custom,
          groups=[('arch', ['column', 'pilaster'], [-1.2, 1.0], V2), ('light', ['chandelier', 'sconce'], [-.6, 1.6], V2),
                  ('doors', ['door_grand', 'door_office', 'door_side'], [-1.8, -.2, 1.2], V2), ('chairs', ['chair', 'chair_high'], [-.4, .4], V2)],
          close=[('c_cap', (0, 9.4, 0), (.5, -.15, 1.0), 2.6, 35), ('c_chand', (0, -1.7, 0), (.4, .05, 1.0), 3.2, 35),
                 ('c_door', (.65, 2.0, 0), (.3, .1, 1.0), 3.6, 35), ('c_chair', (0, .8, 0), (.5, .25, 1.0), 2.2, 35)])


if __name__ == '__main__':
    build()

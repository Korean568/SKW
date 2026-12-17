# mi8.py — Mi-8MTV / Mi-17-class medium transport helicopter (mod_ruins.js buildHeli(), TKW extraction + SKW story 4): 2k maps.
# games: tkw skw
# budget: 80000 1.7
# maps: 2k
# Model frame = the ruins code frame: origin = ground under the main-rotor axis, +Z nose, +X port (door side), metres.
# Real Mi-8MTV: fuselage 18.42 m (nose 8.65 .. tail end -14.1 here incl. boom = 22.75 m to the tail-rotor hub), width 2.5 m, height 4.76 m
# (hub top), main rotor D 21.29 m (blade tip r 10.65), tail rotor D 3.9 m, cabin 5.34 x 2.25 x 1.8 m, sliding door .82 x 1.4 m (code
# opening 1.4 x 1.82 m, kept), wheel track 4.5 m, wheelbase 4.26 m.
# Nodes:  body (static) · door (EMPTY at [1.30, 1.71, 4.25]: slides -Z 1.45 m when open, code put(1, trs([0,0,-1.45*door])))
#         hub (EMPTY at HUB [0, 4.58, .15], spins about +Y: rotation.y = H.ang) with children blade0..blade4 (EMPTYs at the hub,
#         rotation.y = k * 2pi/5, blade along local +X from r .9 to 10.65, one shared mesh) · tailrotor (EMPTY at TR [.42, 4.3, -14.45],
#         spins about +X).  Blades are straight (P14 may droop / cone them in the vertex shader like the old code: y += mix(-.5,.18,rs) r^2).
# Empties: pt_nav_port [1.76, 2.55, -12.45] (red) · pt_nav_stbd [-1.76, 2.55, -12.45] (green) · pt_nav_tail [0, 2.82, -14.12] (white)
#          pt_beacon_top [0, 3.12, -6.6] · pt_beacon_bot [0, .74, 1.6] (red, blink) · pt_land [0, .95, 7.55] (landing light)
#          pt_door [1.35, .9, 4.25] (boarding point at the door sill) · pt_hub [0, 4.58, .15] · pt_tr [.42, 4.3, -14.45]
# Materials: mi8_mat (baked) + factor materials heli_glass (tinted, alpha blend), nav_red / nav_grn / nav_wht / beacon (emissive),
#            land_lens (emissive 0 by default: P13/P14 raise it for the landing light).
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tkw'))
import base_props as A
from base_props import K, bpy, bmesh, Vector, Matrix, PI, bx

HUB = (0, 4.58, .15)
TR = (.42, 4.3, -14.45)
L = lambda a, b, t: a + (b - a) * t
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))


def fus(z):
    """outer section at z: half width, bottom y, top y, exponent top half, exponent bottom half (code fus() + flatter belly)"""
    if z > 6:
        t = min(1, (z - 6) / 2.65); k = math.sqrt(max(0, 1 - t ** 2.3))
        p = 3.2 - 1.1 * t
        return max(.02, 1.25 * k ** .85), 1.55 - .8 * k ** .75, 1.55 + 1.45 * k * (1 - .42 * t), p, max(p, 4.5 - 2.6 * t)
    if z > -2.6: return 1.25, .75, 3.0, 3.2, 4.5
    if z > -5.4:
        t = (-2.6 - z) / 2.8
        return 1.25 - .8 * t ** 1.2, .75 + 1.27 * t ** 1.4, 3 - .08 * t, 3.2 - 1.2 * t, 4.5 - 2.5 * t
    t = min(1, (-5.4 - z) / 8.7)
    r = L(.45, .27, t) * (math.sqrt(max(0, 1 - ((t - .96) / .04) ** 2)) if t > .96 else 1)
    c = L(2.47, 2.8, t)
    r = max(r, .012)
    return r, c - r, c + r, 2.0, 2.0


def section(z, d=0.0, n=56, dense=240):
    hw, y0, y1, pt, pb = fus(z)
    yc, hh = (y0 + y1) / 2, (y1 - y0) / 2
    hw, hh = max(.008, hw - d), max(.008, hh - d)
    P = []
    for k in range(dense):
        a = 2 * PI * k / dense
        c, s = math.cos(a), math.sin(a)
        p = pt if s >= 0 else pb
        P.append((hw * math.copysign(abs(c) ** (2 / p), c), yc + hh * math.copysign(abs(s) ** (2 / p), s)))
    return K.resample(P, n)


def side_x(z, y, d=0.0):
    """outer half width at height y (port side, x > 0)"""
    hw, y0, y1, pt, pb = fus(z)
    yc, hh = (y0 + y1) / 2, (y1 - y0) / 2
    q = min(1.0, abs(y - yc) / max(hh, 1e-6))
    p = pt if y >= yc else pb
    return (hw) * max(0.0, 1 - q ** p) ** (1 / p) - d


def boolean(g, target, other, op='DIFFERENCE'):
    """EXACT boolean that keeps the operand's materials on its faces (jambs, linings)"""
    m = target.modifiers.new('b', 'BOOLEAN'); m.operation = op; m.solver = 'EXACT'; m.object = other
    try: m.material_mode = 'TRANSFER'
    except Exception: pass
    with bpy.context.temp_override(object=target, active_object=target):
        bpy.ops.object.modifier_apply(modifier='b')
    g.drop(other)
    return target


def join(g, obs):
    act = obs[0]
    if len(obs) > 1:
        rest = obs[1:]
        g.objs = [o for o in g.objs if not any(o[0] is r for r in rest)]
        with bpy.context.temp_override(active_object=act, object=act, selected_objects=obs, selected_editable_objects=obs):
            bpy.ops.object.join()
    return act


def pipe(g, name, pts, r, mat, node='body', segs=12, r1=None, cap=True, bevel=0.0):
    """tube along a polyline with a radius that blends r -> r1 (parallel-transport frames)"""
    P = [Vector(p) for p in pts]
    n = len(P)
    T = [(P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized() for i in range(n)]
    up = Vector((0, 1, 0)) if abs(T[0].y) < .9 else Vector((1, 0, 0))
    N0 = T[0].cross(up).normalized()
    frames = []
    Nv = N0
    for i in range(n):
        if i:
            Nv = (Nv - T[i] * Nv.dot(T[i])).normalized()
        B = T[i].cross(Nv).normalized()
        frames.append((Nv.copy(), B))
    V, F = [], []
    for i in range(n):
        t = i / max(1, n - 1)
        rr = r if r1 is None else L(r, r1, t)
        Nv, B = frames[i]
        for k in range(segs):
            a = 2 * PI * k / segs
            V.append(tuple(P[i] + Nv * (rr * math.cos(a)) + B * (rr * math.sin(a))))
    for i in range(n - 1):
        for k in range(segs):
            kk = (k + 1) % segs
            F.append((i * segs + k, i * segs + kk, (i + 1) * segs + kk, (i + 1) * segs + k))
    if cap:
        F.append(tuple(range(segs - 1, -1, -1))); F.append(tuple((n - 1) * segs + k for k in range(segs)))
    ob = g.mesh(name, V, F, mat, node=node, bevel=bevel, smooth=True)
    A._fix_normals(ob)
    return ob


def xloft(g, name, rows, mat, node='body', bevel=0.0, closed=True):
    """loft along X: rows = [(x, [(z, y), ...])] (wings, stabilisers, blades)"""
    V, F = [], []
    n = len(rows[0][1])
    for (x, sec) in rows:
        for (z, y) in sec: V.append((x, y, z))
    for i in range(len(rows) - 1):
        for k in range(n):
            kk = (k + 1) % n
            F.append((i * n + k, i * n + kk, (i + 1) * n + kk, (i + 1) * n + k))
    if closed:
        F.append(tuple(range(n - 1, -1, -1))); F.append(tuple((len(rows) - 1) * n + k for k in range(n)))
    ob = g.mesh(name, V, F, mat, node=node, bevel=bevel, smooth=True)
    A._fix_normals(ob)
    return ob


def airfoil(chord, th, n=16, zc=0.0, yc=0.0, tw=0.0, axis='z'):
    """symmetric NACA 00xx section [(along-chord, thickness)]: leading edge at +chord/4 (nose forward), twist tw (rad)"""
    pts = []
    for k in range(n):
        a = 2 * PI * k / n
        xc = .5 - .5 * math.cos(a)                   # 0 = leading edge, 1 = trailing edge
        yt = 5 * th * chord * (.2969 * math.sqrt(xc) - .126 * xc - .3516 * xc ** 2 + .2843 * xc ** 3 - .1036 * xc ** 4)
        y = yt if k < n / 2 else -yt
        u = (.25 - xc) * chord
        uu, vv = u * math.cos(tw) - y * math.sin(tw), u * math.sin(tw) + y * math.cos(tw)
        pts.append((zc + uu, yc + vv))
    return pts


def RG(sx, z):
    return 'mi8_paint_' + ('t' if z < -6.0 else '') + ('s' if sx < 0 else ('' if z < -6.0 else 'p'))   # hull paint region: p / s cabin, t / ts tail


def build():
    g = K.Kit('mi8')
    camo = [((.045, .055, .032), .55, .5, .53, 0.0), ((.15, .12, .075), .45, .58, .61, 1.0)]  # Soviet-pattern olive / sand-brown
    g.define('mi8_paint', 'painted_steel', c=(.085, .095, .055), r=.56, m=0.0, wc=(.42, .43, .42), wr=.32, wm=1.0, wa=.6, g=.75,
             mb=.12, kind='blast', pc=(.19, .2, .17), hv=.16, sun=.28, st=.35, stc=(.035, .03, .025), dust=.3, patch=.6, patch_f=.45,
             camo=camo, belly=(.2, .23, .23), panels=(.5, .42), rivet=.06, mud=.3, mh=.75, oil=.25, rv=.16, bd=.003)
    for rg in ('p', 's', 't', 'ts', 'k'):                             # same paint, one material per hull region: each Cycles shader carries <= ~8 stencils
        g.define('mi8_paint_' + rg, *g.matdef['mi8_paint'][:1], **g.matdef['mi8_paint'][1])   # (one shader with 28 decals overflows the SVM stack -> black bake)
    g.define('mi8_cowl', 'painted_steel', c=(.085, .095, .055), r=.5, wc=(.45, .45, .44), wr=.3, wm=1.0, wa=.7, g=.8, mb=.12,
             kind='blast', pc=(.19, .2, .17), hv=.16, sun=.3, st=.6, stc=(.025, .022, .02), dust=.25, camo=camo, panels=(.62, .55),
             rivet=.05, oil=.45, rv=.18)
    g.define('mi8_metal', 'steel', c=(.22, .22, .22), r=.38, m=1.0, wc=(.5, .5, .5), wr=.25, wa=.5, g=.7, mb=.05, kind='brushed', oil=.4)
    g.define('mi8_dark', 'painted_steel', c=(.03, .032, .03), r=.6, wc=(.3, .3, .3), wa=.5, g=.85, mb=.1, oil=.5, st=.2)
    g.define('mi8_exh', 'corrugated', c=(.09, .075, .06), r=.62, m=.6, wc=(.18, .1, .05), wr=.7, wm=.2, wa=.5, g=1.0, mb=.2,
             gc=(.012, .011, .01), st=.0)
    g.define('mi8_rotor', 'painted_steel', c=(.035, .037, .035), r=.48, wc=(.38, .38, .38), wa=.55, g=.6, mb=.08, st=.15, hv=.08)
    g.define('mi8_tip', 'paint_red', c=(.55, .42, .03), r=.45, wa=.4, wc=(.3, .3, .3), g=.4)
    g.define('tr_red', 'paint_red', c=(.4, .02, .015), r=.45, wa=.4, wc=(.3, .3, .3), g=.5)
    g.define('tr_wht', 'paint_wht', c=(.62, .61, .57), r=.45, wa=.4, wc=(.3, .3, .3), g=.5)
    g.define('rubber', 'rubber', c=(.018, .018, .018), r=.85, g=.6, mud=.7, mh=.6, dust=.5)
    g.define('cabin_wall', 'painted_steel', c=(.13, .15, .13), r=.62, wc=(.35, .35, .34), wa=.35, g=.6, mb=.08, st=.0, sun=0, hv=.08)
    g.define('cabin_floor', 'painted_steel', c=(.045, .047, .045), r=.7, wc=(.3, .3, .3), wr=.35, wa=.8, g=.8, mb=.2, kind='checker',
             st=0, sun=0, dust=.5, oil=.3, hs=.7)
    g.define('cockpit', 'painted_steel', c=(.11, .25, .24), r=.55, wc=(.3, .32, .3), wa=.4, g=.55, mb=.05, st=0, sun=0, hv=.06)
    g.define('panel_blk', 'polymer', c=(.02, .02, .022), r=.55, wa=.3, st=0, sun=0)
    g.define('seat_canvas', 'canvas', c=(.12, .1, .06), r=.92, wa=.3, g=.8, mb=.45, st=0, sun=0, dust=.2)
    g.define('seat_red', 'canvas', c=(.22, .045, .03), r=.9, wa=.25, g=.7, mb=.4, st=0, sun=0)
    g.define('extinguisher', 'paint_red', c=(.42, .03, .02), r=.4, wa=.3, wc=(.4, .4, .4), g=.5)
    g.define('heli_glass', 'glass')
    for m_ in ('nav_red', 'nav_grn', 'nav_wht', 'beacon', 'land_lens'): g.define(m_, 'emissive')

    # ───────── fuselage shell: outer loft - inner loft (cabin + cockpit), windows / door / cockpit glazing cut through
    zt = [-14.1, -14.095, -14.08, -14.06, -14.03, -13.99, -13.93, -13.84, -13.7] + [L(-13.45, -5.6, i / 13) for i in range(14)]
    zr = [L(-5.4, -2.6, i / 9) for i in range(10)]
    zc = [-2.1, -1.2, 0, 1.2, 2.4, 3.5, 5.0, 5.7]
    zn = [6.0 + 2.645 * (1 - (1 - i / 25) ** 1.55) for i in range(26)]
    rows = [(z, section(z)) for z in zt + zr + zc + zn]
    hull = g.loft('hull', rows, 'mi8_paint', bevel=0)
    zi = [L(-4.85, -2.6, i / 6) for i in range(7)] + zc + [6.0 + 2.25 * (1 - (1 - i / 16) ** 1.4) for i in range(17)]
    inner = g.loft('inner', [(z, section(z, .055)) for z in zi], 'cabin_wall', bevel=0)
    boolean(g, hull, inner)

    def cutters():
        C = []
        for sx in (1, -1):                              # cockpit glazing (gaps between cutters = window frames)
            C.append(bx(g, 'c', sx * .055, 2.12, 6.98, sx * .6, 3.2, 8.12, 'mi8_paint', bevel=0))          # windscreen
            C.append(bx(g, 'c', sx * .67, 1.98, 7.02, sx * 1.4, 3.0, 7.98, 'mi8_paint', bevel=0))          # front side
            C.append(bx(g, 'c', sx * .9, 1.86, 6.05, sx * 1.5, 2.72, 6.9, 'mi8_paint', bevel=0))           # blister (sliding)
            C.append(bx(g, 'c', sx * .07, 2.55, 6.25, sx * .66, 3.3, 6.88, 'mi8_paint', bevel=0))          # roof eyebrow
            C.append(bx(g, 'c', sx * .24, 1.08, 7.95, sx * .78, 1.78, 8.8, 'mi8_paint', bevel=0))          # chin
        return C

    boolean(g, hull, join(g, cutters()))
    PW = [2.75, 1.75, .75, -.25, -1.25]                  # cabin round windows (r .2), port behind the door, starboard full length
    SW = [3.75, 2.75, 1.75, .75, -.25, -1.25]
    wc = []
    for z in PW: wc.append(g.cyl('w', (.7, 1.95, z), (1.6, 1.95, z), .2, 'mi8_paint', segs=24, bevel=0))
    for z in SW: wc.append(g.cyl('w', (-.7, 1.95, z), (-1.6, 1.95, z), .2, 'mi8_paint', segs=24, bevel=0))
    door_cut = g.box('dc', (1.2, 1.71, 4.25), (.5, .91, .7), 'mi8_paint', bevel=0)
    wc.append(door_cut)
    boolean(g, hull, join(g, wc))
    g.objs = [o if o[0] is not hull else [hull, 'body', .006, 1] for o in g.objs]
    me = hull.data                                       # region split (Blender frame: x = engine x, y = -engine z)
    for nm in ('mi8_paint_p', 'mi8_paint_s', 'mi8_paint_t', 'mi8_paint_ts'): me.materials.append(g.mat(nm))
    base_i = {m.name: i for i, m in enumerate(me.materials)}
    for p in me.polygons:
        if me.materials[p.material_index].name != 'mi8_paint': continue
        c = p.center
        tail = -c.y < -6.0
        p.material_index = base_i[RG(1 if c.x >= 0 else -1, -c.y)]

    zg = [z for z in zn if z < 8.62]                    # glazing panes: thin shell (outer - 14 mm .. - 22 mm) inside the cutters
    s1 = g.loft('gs1', [(z, section(z, .014)) for z in [5.95] + zg[1:]], 'heli_glass', bevel=0)
    s2 = g.loft('gs2', [(z, section(z, .022)) for z in [5.9] + zg[1:] + [zg[-1] + .05]], 'heli_glass', bevel=0)
    boolean(g, s1, s2)
    boolean(g, s1, join(g, cutters()), 'INTERSECT')
    g.setmat(s1, 'heli_glass')
    for (z, sx) in [(z, 1) for z in PW] + [(z, -1) for z in SW]:     # window glass + rubber gasket
        x = side_x(z, 1.95)
        g.cyl('wg', (sx * (x - .03), 1.95, z), (sx * (x - .036), 1.95, z), .203, 'heli_glass', segs=24, bevel=0)
        g.ring('gask', (sx * (x - .004), 1.95, z), 'x', .206, .012, 'rubber', segs=24, rsegs=4)
    for sx in (1, -1):                                  # wipers + blister slide rails
        g.tube('wiper', [(sx * .3, 2.18, 8.08), (sx * .36, 2.5, 7.62)], .008, 'mi8_dark', res=4)
        g.box('wipm', (sx * .3, 2.16, 8.11), (.03, .02, .03), 'mi8_dark', bevel=.005)
        g.box('blrail', (sx * 1.27, 2.76, 6.45), (.025, .02, .55), 'mi8_metal', bevel=.006)    # blister slide rails
        g.box('blrail', (sx * 1.27, 1.82, 6.45), (.025, .02, .55), 'mi8_metal', bevel=.006)
    g.box('mirror_arm', (.98, 1.72, 7.75), (.012, .012, .2), 'mi8_dark', bevel=.003, rx=10)
    g.box('mirror', (1.0, 1.75, 7.98), (.08, .06, .012), 'mi8_dark', bevel=.008)

    # ───────── door (port): curved panel 1.4 x 1.82 m sliding on top / bottom rails, round window, handle
    DZ0, DZ1, DY0, DY1 = 3.55, 4.95, .8, 2.62
    ys = [L(DY0, DY1, i / 14) for i in range(15)]
    sec_o = [(side_x(4.25, y) + .065, y) for y in ys]
    sec_i = [(side_x(4.25, y) + .035, y) for y in ys]
    prof = sec_o + list(reversed(sec_i))
    V = [(x, y, DZ0) for (x, y) in prof] + [(x, y, DZ1) for (x, y) in prof]
    n = len(prof)
    F = [tuple(range(n - 1, -1, -1)), tuple(n + k for k in range(n))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
    dr = g.mesh('door', V, F, 'mi8_paint', node='door', bevel=.006, segs=1, smooth=True)
    A._fix_normals(dr)
    dw = g.cyl('dw', (1.0, 1.95, 4.25), (1.6, 1.95, 4.25), .2, 'mi8_paint', segs=24, node='door', bevel=0)
    K.Kit.cut(g, dr, dw)
    xd = side_x(4.25, 1.95) + .05
    g.cyl('dwg', (xd - .002, 1.95, 4.25), (xd + .004, 1.95, 4.25), .203, 'heli_glass', segs=24, node='door', bevel=0)
    g.ring('dgask', (xd + .016, 1.95, 4.25), 'x', .206, .011, 'rubber', node='door', segs=24, rsegs=4)
    xh = side_x(4.25, 1.4) + .07
    g.box('dhandle', (xh + .015, 1.4, 4.75), (.012, .02, .09), 'mi8_metal', node='door', bevel=.006)
    g.box('dhbase', (xh, 1.4, 4.75), (.006, .04, .12), 'mi8_dark', node='door', bevel=.004)
    for (y, z) in ((DY1 + .01, 3.65), (DY1 + .01, 4.85), (DY0 - .01, 3.65), (DY0 - .01, 4.85)):
        g.cyl('roll', (side_x(4.25, min(max(y, .82), 2.6)) + .05, y, z - .03), (side_x(4.25, min(max(y, .82), 2.6)) + .05, y, z + .03), .025, 'mi8_metal', segs=10, node='door', bevel=0)
    for y in (2.66, .76):                               # rails on the hull, the full slide length
        xr = side_x(3.0, min(max(y, .78), 2.62)) + .02
        g.box('rail', (xr, y, 3.55), (.022, .018, 1.55), 'mi8_metal', bevel=.006)
    g.pivot('door', (1.30, 1.71, 4.25))
    for k in range(3):                                  # folding boarding step under the door
        bx(g, 'step', 1.05, .45 - k * .0, 3.8, 1.38, .48, 4.7, 'mi8_dark', bevel=.008)
    g.cyl('stepstrut', (1.1, .48, 3.85), (1.15, .78, 3.85), .02, 'mi8_dark', segs=8, bevel=0)
    g.cyl('stepstrut', (1.1, .48, 4.65), (1.15, .78, 4.65), .02, 'mi8_dark', segs=8, bevel=0)
    g.cyl('hoist_arm', (1.25, 2.95, 4.9), (1.55, 2.98, 4.6), .04, 'mi8_metal', segs=10, bevel=0)      # rescue hoist (LPG-150)
    g.cyl('hoist', (1.58, 2.86, 4.45), (1.58, 2.86, 4.85), .09, 'mi8_dark', segs=16, bevel=.006)

    # ───────── interior: floor, benches, ribs, bulkhead, cockpit
    bx(g, 'floor', -.93, .86, -4.6, .93, .92, 5.45, 'cabin_floor', bevel=.006)
    for z in [L(-4.2, 5.0, i / 8) for i in range(9)]:          # tie-down rings along the floor
        for x in (-.6, .6):
            g.ring('tie', (x, .925, z), 'y', .03, .006, 'mi8_metal', segs=8, rsegs=4)
    for z in (-4.2, -3.4, -2.6, -1.75, -.75, .25, 1.25, 2.25, 3.25, 5.25):   # frames (ribs) between the windows
        P = [(x, y, z) for (x, y) in section(min(z, 5.5), .075, n=56) if y > .95 and not (z > 5 and x > 0)]
        P = sorted(P, key=lambda p: math.atan2(p[0], p[1] - 1.9))
        g.tube('rib', P, .018, 'cabin_wall', res=4)
    for sx, z0, z1 in ((1, -4.3, 3.35), (-1, -4.3, 5.1)):       # troop benches (canvas on tube frames)
        bx(g, 'seat', sx * .72, 1.3, z0, sx * 1.12, 1.34, z1, 'seat_canvas', bevel=.01)
        g.cyl('srail', (sx * .71, 1.32, z0), (sx * .71, 1.32, z1), .016, 'mi8_metal', segs=8, bevel=0)
        for z in [L(z0 + .2, z1 - .2, i / 5) for i in range(6)]:
            g.cyl('sleg', (sx * .74, .92, z), (sx * .72, 1.3, z), .013, 'mi8_metal', segs=6, bevel=0)
        for z in [L(z0 + .3, z1 - .3, i / 8) for i in range(9)]:
            bx(g, 'strap', sx * 1.15, 1.4, z - .03, sx * 1.19, 1.95, z + .03, 'seat_red', bevel=.004)
        g.cyl('hrail', (sx * .9, 2.75, -4.3), (sx * .9, 2.75, 5.2), .014, 'mi8_metal', segs=8, bevel=0)
    g.cyl('ext', (-.95, .95, 5.25), (-.95, 1.5, 5.25), .07, 'extinguisher', segs=12, bevel=.01)
    for z in (-2.5, 0.5, 3.5):
        bx(g, 'lamp', -.2, 2.88, z - .25, .2, 2.95, z + .25, 'cabin_wall', bevel=.01)
    g.tube('loom', [(.55, 2.9, -4.5), (.6, 2.88, 0), (.58, 2.9, 5.3)], .03, 'mi8_dark', res=6)
    bh = g.loft('bulk', [(5.48, section(5.48, .05)), (5.52, section(5.52, .05))], 'cabin_wall', bevel=0)
    K.Kit.cut(g, bh, g.box('bd', (0, 1.72, 5.5), (.32, .8, .2), 'cabin_wall', bevel=0))
    bh2 = g.loft('rbulk', [(-4.62, section(-4.62, .05)), (-4.58, section(-4.58, .05))], 'cabin_wall', bevel=0)
    for sx in (1, -1):                                  # pilots' seats
        x = sx * .5
        bx(g, 'seatp', x - .24, 1.25, 6.05, x + .24, 1.36, 6.5, 'seat_canvas', bevel=.03, segs=2)
        g.box('seatb', (x, 1.72, 6.02), (.23, .36, .05), 'seat_canvas', bevel=.03, segs=2, rx=-12)
        bx(g, 'seatf', x - .2, .92, 6.1, x + .2, 1.25, 6.45, 'mi8_dark', bevel=.01)
        g.cyl('cyclic', (x, .95, 6.75), (x, 1.55, 6.7), .016, 'mi8_dark', segs=8, bevel=0)
        g.box('grip', (x, 1.6, 6.69), (.025, .06, .025), 'panel_blk', bevel=.008)
        g.cyl('coll', (x + sx * .3, .95, 6.2), (x + sx * .32, 1.35, 6.75), .018, 'mi8_dark', segs=8, bevel=0)
        for k in (-1, 1):
            g.box('pedal', (x + k * .12, 1.02, 7.35), (.05, .08, .015), 'mi8_dark', bevel=.005, rx=-40)
    g.box('ipanel', (0, 1.85, 7.25), (.85, .3, .03), 'cockpit', bevel=.01, segs=2, rx=-25)
    g.box('glare', (0, 2.12, 7.18), (.88, .02, .16), 'panel_blk', bevel=.01, rx=5)
    for i in range(14):                                 # instruments (round bezels on the panel)
        x = -.75 + (i % 7) * .25; y = 1.75 + (i // 7) * .2
        g.cyl('inst', (x, y, 7.21 + (y - 1.85) * .45), (x, y + .02, 7.17 + (y - 1.85) * .45), .055, 'panel_blk', segs=12, bevel=.004)
    bx(g, 'console', -.15, .92, 6.2, .15, 1.45, 7.1, 'cockpit', bevel=.02, segs=2)
    bx(g, 'ovh', -.35, 2.6, 5.7, .35, 2.7, 6.3, 'cockpit', bevel=.015, segs=2)
    bx(g, 'jump', -.22, 1.2, 5.6, .22, 1.28, 5.95, 'seat_canvas', bevel=.02)

    # ───────── engines: cowling, intakes with dust protectors (PZU), exhausts, gearbox + fan housing
    crow = []
    for i in range(30):
        t = i / 29
        z = L(-5.8, 5.05, t)
        k = math.sqrt(max(0, 1 - ((t - .5) / .5) ** 8)); bk = sm(.45, 0, t)
        hw = max(.03, .98 * k * (1 - .55 * bk)); top = L(3.98, 3.05, bk) * k + 2.75 * (1 - k)
        top = max(top, 2.8)
        P = []
        for j in range(240):
            a = 2 * PI * j / 240; c, s = math.cos(a), math.sin(a)
            p = 3.0 if s > 0 else 6.0
            P.append((hw * math.copysign(abs(c) ** (2 / p), c), (2.75 + top) / 2 + (top - 2.75) / 2 * math.copysign(abs(s) ** (2 / p), s)))
        crow.append((z, K.resample(P, 44)))
    g.loft('cowl', crow, 'mi8_cowl', bevel=0)
    for k in range(9):                                  # cowl hinge strips + latches along the lower edges
        z = L(-1.4, 4.6, k / 8)
        for sx in (1, -1):
            g.box('latch', (sx * .985, 3.05, z), (.012, .02, .05), 'mi8_dark', bevel=.004)
    for sx in (1, -1):
        g.box('hinge', (sx * .975, 3.0, 1.6), (.012, .012, 3.0), 'mi8_metal', bevel=.004)
    for sx in (1, -1):
        c = (sx * .52, 3.42)
        g.lathe('nac', [(4.1, .37), (4.6, .385), (5.15, .39), (5.32, .37), (5.36, .32)], 'mi8_cowl', segs=28, c=c, bevel=0, cap=False)
        g.lathe('pzu', [(5.36, .4), (5.42, .41), (5.5, .41), (5.6, .41), (5.7, .41), (5.8, .41), (5.88, .41)], 'mi8_dark', segs=48, c=c,
                bevel=0, cap=False, rmod=lambda th, z: 1 + .018 * abs(math.cos(12 * th)))
        g.lathe('pzuc', [(5.86, .425), (5.93, .43), (6.0, .41), (6.06, .35), (6.1, .22), (6.12, .0)], 'mi8_cowl', segs=32, c=c, bevel=0, cap=False)
        g.lathe('pzur', [(5.34, .43), (5.4, .43)], 'mi8_metal', segs=32, c=c, bevel=0, cap=False)
        for k in range(6):
            a = k * PI / 3
            g.box('pzus', (c[0] + .415 * math.cos(a), c[1] + .415 * math.sin(a), 5.62), (.012, .012, .26), 'mi8_cowl', bevel=.004)
        pipe(g, 'exh', [(sx * .78, 3.4, -.75), (sx * .95, 3.38, -1.15), (sx * 1.18, 3.32, -1.6), (sx * 1.38, 3.25, -2.05)], .22, 'mi8_exh', r1=.27, segs=20, cap=False)
        pipe(g, 'exhl', [(sx * 1.36, 3.255, -2.0), (sx * 1.4, 3.25, -2.1)], .275, 'mi8_exh', segs=20, cap=False)
        g.lathe('exhi', [(-2.1, .25), (-1.5, .2)], 'mi8_dark', segs=16, c=(sx * 1.3, 3.27), bevel=0, cap=True)
        g.box('step_c', (sx * 1.18, 2.55, 3.2), (.06, .03, .1), 'mi8_dark', bevel=.008)       # kick steps on the side
        g.box('step_c', (sx * 1.21, 2.15, 3.3), (.06, .03, .1), 'mi8_dark', bevel=.008)
    g.lathe('fan', [(-3.3, .0), (-3.3, .3), (-3.1, .36), (-2.3, .36), (-2.22, .33), (-2.26, .3)], 'mi8_cowl', segs=28, c=(0, 3.72), bevel=0)
    g.lathe('fangr', [(-2.25, .3), (-2.24, .0)], 'mi8_dark', segs=28, c=(0, 3.72), bevel=0, cap=False)
    g.ylathe('mastf', [(3.9, .42), (4.02, .4), (4.08, .3)], 'mi8_cowl', segs=28, c=(HUB[0], HUB[2]), bevel=0)
    g.ylathe('swash', [(4.08, .42), (4.14, .42), (4.16, .38)], 'mi8_metal', segs=28, c=(HUB[0], HUB[2]), bevel=0)

    # ───────── tail: boom frames, stabiliser, fin, skid, antennas, tanks, gear
    for z in [L(-6.0, -13.4, i / 9) for i in range(10)]:
        hw, y0, y1, *_ = fus(z)
        g.lathe('bring', [(z - .015, hw + .004), (z + .015, hw + .004)], 'mi8_paint', segs=28, c=(0, (y0 + y1) / 2), bevel=0, cap=False)
    rows = []
    for (x, ch, th) in ((-1.78, .5, .035), (-1.2, .66, .05), (-.25, .78, .06), (.25, .78, .06), (1.2, .66, .05), (1.78, .5, .035)):
        rows.append((x, airfoil(ch, th / ch, 16, zc=-12.45 + .1 - abs(x) * .06, yc=2.55)))
    xloft(g, 'stab', rows, 'mi8_paint')
    fin = []
    for (y, zc_, ch, th) in ((2.4, -13.6, 1.5, .13), (3.0, -13.95, 1.2, .12), (3.8, -14.25, .95, .11), (4.55, -14.5, .78, .1), (4.82, -14.58, .6, .08)):
        sec = airfoil(ch, th / ch, 16, zc=0, yc=0)
        fin.append((y, [(v, zc_ + u) for (u, v) in sec]))
    fo = g.vloft('fin', fin, 'mi8_paint', bevel=0)
    g.lathe('trgb', [(-14.75, .0), (-14.72, .12), (-14.45, .18), (-14.2, .16), (-14.05, .08), (-14.0, 0)], 'mi8_cowl', segs=20, c=(.12, 4.3), bevel=0)
    for sx in (1, -1):                                   # tail bumper: A-frame + shock strut + shoe
        pipe(g, 'skid', [(sx * .14, 2.4, -11.3), (sx * .03, 1.42, -12.05)], .032, 'mi8_paint', segs=10)
    pipe(g, 'skids', [(0, 2.42, -12.5), (0, 1.9, -12.25), (0, 1.43, -12.08)], .045, 'mi8_metal', segs=12)
    g.box('skidshoe', (0, 1.38, -12.08), (.06, .025, .2), 'mi8_dark', bevel=.01, rx=-6)
    g.box('doppler', (0, 1.98, -7.1), (.32, .08, .45), 'mi8_paint', bevel=.03, segs=2)
    g.box('ant_b', (0, 3.0, -8.6), (.005, .12, .08), 'mi8_dark', bevel=.003, rx=-25)
    g.box('ant_u', (0, 1.98, -5.9), (.005, .1, .07), 'mi8_dark', bevel=.003, rx=25)
    g.cyl('ant_m', (0, 3.0, 5.85), (0, 3.35, 5.8), .012, 'mi8_dark', segs=6, bevel=0)
    pipe(g, 'wire', [(0, 3.34, 5.8), (0, 3.62, 2.0), (0, 3.85, -2.0), (0, 3.55, -6.0), (0, 3.38, -9.0), (0, 3.7, -13.4)], .004, 'mi8_dark', segs=4, cap=True)
    for sx in (1, -1):
        for (z0, z1) in ((7.7, 8.85),):
            g.cyl('pitot', (sx * .55, 1.76, 7.5), (sx * .55, 1.76, 8.95), .016, 'mi8_metal', segs=8, bevel=0)
        g.lathe('tank', [(-.15, .0), (-.1, .2), (.1, .4), (.4, .465), (2.6, .465), (2.85, .38), (3.0, .18), (3.05, 0)], 'mi8_paint_k',
                segs=28, c=(sx * 1.74, 1.18), bevel=0)
        for z in (.35, 2.45):
            g.lathe('tstrap', [(z - .03, .475), (z + .03, .475)], 'mi8_metal', segs=28, c=(sx * 1.74, 1.18), bevel=0, cap=False)
            pipe(g, 'tsup', [(sx * 1.15, 1.62, z), (sx * 1.5, 1.58, z)], .04, 'mi8_dark', segs=8)
        g.cyl('tcap', (sx * 1.74, 1.64, 1.9), (sx * 1.74, 1.68, 1.9), .07, 'mi8_metal', segs=12, bevel=.006)
        w = (sx * 2.08, .5, -.9)                         # main gear: wheel, tyre, oleo + V struts
        g.lathe('tyre', [(-.15, .3), (-.155, .42), (-.12, .49), (0, .505), (.12, .49), (.155, .42), (.15, .3)], 'rubber',
                segs=32, c=(0, 0), bevel=0, cap=False).data.transform(Matrix.Identity(4))
        _tyre = g.objs[-1][0]
        _tyre.data.transform(Matrix.Rotation(PI / 2, 4, 'Z'))
        _tyre.data.transform(Matrix.Translation(K.g2b(w)))
        g.cyl('hubw', (w[0] - sx * .13, .5, -.9), (w[0] + sx * .13, .5, -.9), .3, 'mi8_metal', segs=24, bevel=.01)
        g.cyl('hubc', (w[0] + sx * .13, .5, -.9), (w[0] + sx * .16, .5, -.9), .12, 'mi8_dark', segs=16, bevel=.006)
        for q in ((sx * 1.05, .95, -.2), (sx * 1.05, .95, -1.6)):
            pipe(g, 'strut', [q, (w[0] - sx * .18, .52, -.9)], .055, 'mi8_paint', segs=12)
        pipe(g, 'oleo', [(sx * 1.45, 2.05, -.85), (sx * 1.78, 1.25, -.88)], .11, 'mi8_paint', segs=16)
        pipe(g, 'oleo2', [(sx * 1.74, 1.33, -.88), (sx * 1.98, .66, -.9)], .07, 'mi8_metal', segs=14)
        g.box('gearf', (sx * 1.3, 2.05, -.85), (.15, .12, .18), 'mi8_paint', bevel=.02, segs=2)
    for sx in (1, -1):                                  # nose gear (twin wheels)
        g.lathe('ntyre', [(-.08, .18), (-.085, .26), (-.06, .3), (0, .31), (.06, .3), (.085, .26), (.08, .18)], 'rubber', segs=28, bevel=0, cap=False)
        _t = g.objs[-1][0]; _t.data.transform(Matrix.Rotation(PI / 2, 4, 'Z')); _t.data.transform(Matrix.Translation(K.g2b((sx * .21, .31, 6.45))))
        g.cyl('nhub', (sx * .13, .31, 6.45), (sx * .29, .31, 6.45), .18, 'mi8_metal', segs=20, bevel=.008)
    pipe(g, 'nstrut', [(0, 1.0, 6.2), (0, .55, 6.38), (0, .33, 6.45)], .07, 'mi8_metal', segs=14)
    g.cyl('naxle', (-.13, .31, 6.45), (.13, .31, 6.45), .05, 'mi8_dark', segs=12, bevel=0)
    g.box('nfork', (0, .42, 6.42), (.11, .08, .06), 'mi8_paint', bevel=.015)
    pipe(g, 'ndrag', [(0, .95, 5.6), (0, .4, 6.42)], .035, 'mi8_paint', segs=10)

    # ───────── lights (keep-out emissive factor materials)
    g.ylathe('nl_p', [(2.5, .05), (2.55, .052), (2.6, .0)], 'nav_red', segs=12, c=(1.79, -12.45), bevel=0)
    g.ylathe('nl_s', [(2.5, .05), (2.55, .052), (2.6, .0)], 'nav_grn', segs=12, c=(-1.79, -12.45), bevel=0)
    g.lathe('nl_t', [(-14.2, .0), (-14.16, .045), (-14.1, .05)], 'nav_wht', segs=12, c=(0, 2.82), bevel=0)
    g.ylathe('bc_t', [(3.02, .075), (3.12, .07), (3.18, .0)], 'beacon', segs=16, c=(0, -6.6), bevel=0)
    g.ylathe('bc_b', [(.82, .075), (.74, .07), (.68, .0)], 'beacon', segs=16, c=(0, 1.6), bevel=0)
    g.lathe('land', [(7.52, .0), (7.55, .11)], 'land_lens', segs=20, c=(0, .95), bevel=0)
    g.lathe('landr', [(7.45, .13), (7.56, .13)], 'mi8_dark', segs=20, c=(0, .95), bevel=0, cap=False)

    # ───────── main rotor head (hub) + blade0 + tail rotor
    g.pivot('hub', HUB)
    hx, hy, hz = HUB
    g.cyl('mast', (hx, 3.9, hz), (hx, 4.45, hz), .11, 'mi8_metal', segs=20, node='hub', bevel=.006)
    g.ylathe('hubb', [(4.4, .0), (4.4, .28), (4.45, .32), (4.72, .32), (4.76, .26), (4.78, .0)], 'mi8_rotor', segs=30, c=(hx, hz), node='hub', bevel=0)
    g.ylathe('hubcap', [(4.78, .2), (4.86, .17), (4.92, .1), (4.94, .0)], 'mi8_rotor', segs=24, c=(hx, hz), node='hub', bevel=0)
    g.ylathe('swr', [(4.17, .38), (4.23, .38), (4.24, .3)], 'mi8_rotor', segs=28, c=(hx, hz), node='hub', bevel=0)
    for k in range(5):
        a = k * 2 * PI / 5
        ca, sa = math.cos(a), -math.sin(a)             # engine yaw a: local +X -> (cos a, 0, -sin a)
        P = lambda r, y=0.0, t=0.0: (hx + ca * r - sa * t * -1 * 0 + (-sa) * 0, y, hz + sa * r)
        def at(r, y, t):                               # radial r, height y, tangential t (towards the advancing side)
            return (hx + ca * r + sa * t, y, hz + sa * r - ca * t)
        pipe(g, 'arm', [at(.28, 4.59, 0), at(.62, 4.59, 0)], .075, 'mi8_rotor', node='hub', segs=12)
        g.cyl('fhinge', at(.6, 4.5, 0), at(.6, 4.68, 0), .07, 'mi8_metal', node='hub', segs=14, bevel=.006)
        pipe(g, 'sleeve', [at(.62, 4.59, 0), at(.92, 4.59, 0)], .085, 'mi8_rotor', node='hub', segs=14, r1=.07)
        pipe(g, 'damper', [at(.3, 4.68, .13), at(.75, 4.62, .12)], .035, 'mi8_metal', node='hub', segs=10)
        pipe(g, 'plink', [at(.36, 4.22, -.12), at(.66, 4.52, -.12)], .018, 'mi8_metal', node='hub', segs=8)
    g.pivot('blade0', HUB); g.nest('blade0', 'hub')
    rows = []
    for (r, ch, th, tw) in ((.9, .22, .45, 0), (1.15, .3, .3, 0), (1.6, .45, .16, -.01), (2.2, .53, .12, -.02), (3.0, .53, .12, -.03), (5.0, .53, .12, -.06),
                            (8.0, .53, .115, -.085), (10.3, .53, .11, -.1), (10.62, .44, .1, -.1), (10.65, .3, .08, -.1)):
        rows.append((hx + r, airfoil(ch, th, 16, zc=hz + .01, yc=hy + .01, tw=tw)))
    xloft(g, 'blade', rows[:-2], 'mi8_rotor', node='blade0')
    xloft(g, 'bladetip', [(rows[-3][0] - .0, airfoil(.53, .11, 16, zc=hz + .01, yc=hy + .01, tw=-.1)), rows[-2], rows[-1]], 'mi8_tip', node='blade0')
    g.box('tab', (hx + 8.6, hy + .01, hz - .3), (.25, .004, .04), 'mi8_rotor', node='blade0', bevel=.002)
    g.pivot('tailrotor', TR)
    tx, ty, tz = TR
    g.lathe('trhub', [(0, 0)], 'mi8_metal', node='tailrotor') if False else None
    g.cyl('trh', (tx - .08, ty, tz), (tx + .14, ty, tz), .1, 'mi8_metal', node='tailrotor', segs=16, bevel=.008)
    g.cyl('trc', (tx + .14, ty, tz), (tx + .22, ty, tz), .06, 'mi8_rotor', node='tailrotor', segs=14, bevel=.006)
    for k in range(3):
        b = k * 2 * PI / 3
        def tp(r, u=0.0, v=0.0):                        # tail-rotor blade frame: radial r in the YZ plane, u chord (z), v thickness (x)
            return (tx + .08 + v, ty + r * math.cos(b) - u * math.sin(b), tz + r * math.sin(b) + u * math.cos(b))
        for (r0, r1, m_) in ((.12, 1.35, 'mi8_rotor'), (1.35, 1.65, 'tr_red'), (1.65, 1.95, 'tr_wht')):
            V, F = [], []
            secs = []
            for r in (r0, r1):
                ch = .26 if r > .3 else .14
                secs.append([tp(r, u, v) for (u, v) in airfoil(ch, .1, 12)])
            for s_ in secs: V += s_
            n = 12
            F = [(k2, (k2 + 1) % n, n + (k2 + 1) % n, n + k2) for k2 in range(n)] + [tuple(range(n - 1, -1, -1)), tuple(n + k2 for k2 in range(n))]
            ob = g.mesh('trb', V, F, m_, node='tailrotor', smooth=True)
            A._fix_normals(ob)

    # ───────── stencils (invented markings: generic red star, side number, Korean / English service stencils)
    star = []
    for k in range(10):
        r = .5 if k % 2 == 0 else .2
        a = PI / 2 + k * PI / 5
        star.append((.5 + r * math.cos(a), .5 + r * math.sin(a)))
    st_img = A.poly_img('star', [[(.5, .5)] + star[i:i + 2] for i in range(9)] + [[(.5, .5), star[9], star[0]]], 256, 256)
    plate = A.poly_img('plate', [[(0, 0), (1, 0), (1, 1), (0, 1)]], 16, 16)
    ring_img = A.poly_img('disc', [[(.5 + .5 * math.cos(2 * PI * i / 48), .5 + .5 * math.sin(2 * PI * i / 48)) for i in range(48)]], 256, 256)
    for sx in (1, -1):
        zc_, yc_ = -9.2, 2.62
        PC, PT = RG(sx, 0.0), RG(sx, -9.0)                           # hull paint region of this side: cabin / tail
        x = fus(zc_)[0]
        u = (0, 0, -sx)
        A.decal(g, PT, ring_img, (sx * x, yc_, zc_), u, (0, 1, 0), .82, .82, col=(.6, .6, .56), depth=.25, wear=.4)
        A.decal(g, PT, st_img, (sx * x, yc_, zc_), u, (0, 1, 0), .74, .74, col=(.4, .02, .015), depth=.25, wear=.4)
        num, a_ = A.text_img('num%d' % sx, ['07'], px=64, stencil=False)
        A.decal(g, PC, num, (sx * side_x(6.45, 1.4), 1.4, 6.45), (0, 0, -sx), (0, 1, 0), .66 * a_, .66, col=(.78, .64, .2), depth=.25, wear=.25)
        for zs in (-4.62, -5.55):                                 # clamshell door seams (dark gap + lit lip) and hinge-line
            A.decal(g, PC, plate, (sx * side_x(zs, 1.4), 1.45, zs), (0, 0, -sx), (0, 1, 0), .022, 1.7, col=(.03, .03, .025), depth=.35, wear=.0)

        nst, a2 = A.text_img('nst%d' % sx, ['발판금지', 'NO STEP'], px=40)
        A.decal(g, 'mi8_paint', nst, (sx * 1.2, 2.6, -12.4), (1, 0, 0), (0, 0, -1), .42, .42 / a2, col=(.62, .6, .52), depth=.1)
        A.decal(g, 'mi8_paint_k', nst, (sx * 1.74, 1.65, 1.2), (1, 0, 0), (0, 0, -1), .4, .4 / a2, col=(.62, .6, .52), depth=.1)
        fuel, a3 = A.text_img('fuel%d' % sx, ['연료 TS-1', '1150 L'], px=40)
        A.decal(g, 'mi8_paint_k', fuel, (sx * 2.2, 1.2, 1.9), (0, 0, -sx), (0, 1, 0), .5, .5 / a3, col=(.6, .58, .5), depth=.3)
        esc, a4 = A.text_img('esc%d' % sx, ['비상탈출', 'EXIT'], px=40)
        A.decal(g, PC, esc, (sx * side_x(6.48, 1.7), 1.68, 6.48), (0, 0, -sx), (0, 1, 0), .42, .42 / a4, col=(.75, .58, .08), depth=.2)
        A.decal(g, PT, None, (sx * fus(-13.05)[0], 2.78, -13.05), (0, 0, -sx), (0, 1, 0), .5, .7, col=(.45, .03, .02), col2=(.65, .64, .6),
                kind='stripes', n=4, depth=.4, wear=.3)
    dng, a6 = A.text_img('dng', ['위험', 'DANGER'], px=40)
    A.decal(g, 'mi8_paint', dng, (.12, 3.4, -13.8), (0, 0, -1), (0, 1, 0), .5, .5 / a6, col=(.6, .05, .03), depth=.15)
    door_t, a7 = A.text_img('doort', ['출입문'], px=40)
    A.decal(g, 'mi8_paint', door_t, (side_x(4.25, 2.35) + .065, 2.35, 4.25), (0, 0, -1), (0, 1, 0), .32, .32 / a7, col=(.62, .6, .52), depth=.05, node='door')
    A.decal(g, 'mi8_paint_p', plate, (side_x(5.2, 1.2), 1.2, 5.2), (0, 0, -1), (0, 1, 0), .16, .1, col=(.45, .44, .4), depth=.05, rough=.35)

    # ───────── sockets
    for nm, p in (('nav_port', (1.76, 2.55, -12.45)), ('nav_stbd', (-1.76, 2.55, -12.45)), ('nav_tail', (0, 2.82, -14.12)),
                  ('beacon_top', (0, 3.12, -6.6)), ('beacon_bot', (0, .74, 1.6)), ('land', (0, .95, 7.55)), ('door', (1.35, .9, 4.25)),
                  ('hub', HUB), ('tr', TR)):
        g.anchor(nm, p)
    g.finish()

    def post():                                        # blade1..4: linked copies of blade0's mesh under the hub
        hub = bpy.data.objects['hub']; b0 = bpy.data.objects['blade0']; src = bpy.data.objects['blade0_mesh']
        for k in range(1, 5):
            e = bpy.data.objects.new('blade%d' % k, None); g.scene.collection.objects.link(e)
            e.parent = hub; e.location = (0, 0, 0); e.rotation_euler = (0, 0, k * 2 * PI / 5); e.empty_display_size = .1
            A.linked_copy(g, src, 'blade%d_mesh' % k, e)

    def custom():
        A.factor(g.mats['heli_glass'], (.05, .065, .07), rough=.04, metal=0.0, alpha=.38, blend=True, double=False)
        A.emissive(g.mats['nav_red'], (1.0, .05, .02), 3.0, base=(.5, .03, .02))
        A.emissive(g.mats['nav_grn'], (.05, 1.0, .25), 3.0, base=(.03, .4, .1))
        A.emissive(g.mats['nav_wht'], (1.0, .95, .85), 3.0, base=(.6, .6, .55))
        A.emissive(g.mats['beacon'], (1.0, .06, .02), 1.5, base=(.45, .03, .02))
        A.emissive(g.mats['land_lens'], (1.0, .95, .85), 0.0, base=(.55, .56, .55))

    def open_door():
        d = bpy.data.objects['door']; d.location.y += 1.45; bpy.context.view_layer.update()
        def undo(): d.location.y -= 1.45
        return undo

    def open_door_lit():
        u1 = open_door(); u2 = A.lights_at(g, [(0, 2.6, 2.0), (0, 2.6, -2.5)], energy=60)()
        def undo(): u1(); u2()
        return undo

    V = [Vector((-1.0, -.85, .32)), Vector((1.0, -.6, .45)), Vector((-.7, .9, .25)), Vector((.15, -1.0, .9))]
    A.run(g, bake_kw=dict(edge_r=.012, cav_d=.05, ao_d=.7, scale=.1), keep=('heli_glass', 'nav_red', 'nav_grn', 'nav_wht', 'beacon', 'land_lens'),
          custom=custom, post=post, turntable_kw=dict(views=V), before_turntable=None,
          close=[('c_nose', (0, 2.0, 7.0), (1, .35, .8), 5.0, 35), ('c_door', (1.2, 1.7, 3.2), (1, .12, .35), 4.5, 30),
                 ('c_hub', (0, 4.2, -.6), (.8, .55, .6), 4.5, 35), ('c_tail', (.3, 3.2, -13.0), (1, .25, .45), 5.0, 35),
                 ('c_side', (0, 2.4, -2.8), (1, .06, 0.0), 30, 50), ('c_in', (.3, 1.6, 1.0), (.25, .15, 1.0), 2.6, 18, open_door_lit)])


def side_cowl(z): return .95


if __name__ == '__main__':
    build()

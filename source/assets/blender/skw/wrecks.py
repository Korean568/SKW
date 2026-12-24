# wrecks.py — SKW story 4 burnt-out cars and bus (mod_ruins.js CARS / BUS: same instance matrices, collision boxes stay in the code).
# Geometry only: no bake, no UVs, no images. One glTF material 'wrecks'; COLOR_0 per corner = R heat (0 paint left .. 1 burnt out),
# G surface kind / 15, B per-piece random (.97 on the whole bus node).  Kinds (shared with skw/ruins_kit in mod_ruins kitCol):
#   10 body sheet steel (paint -> blistered -> ash-grey / rust / char by R)   11 bare steel (rims, beams, frames)
#   12 charred interior / engine bay   13 ash (floor piles)   14 spring wire   15 melted / broken glass   7 dark cavity (light sockets)
# (the scorch patch on the road and the tyre-ash rings are drawn by the road shader in mod_ruins, not here)
# games: skw
# budget: 8000 0.07
# maps: 512
# Nodes (EMPTY at the code's local origin + '<node>_mesh'); engine frame: +X left, +Y up, +Z forward.
#   car_a  sedan, origin = the procedural car's origin (code ins([x,-.05,z]) -> the road is at local y +.05): body on bare rims, so it
#          sits low (sill ~.2 above the road); roof sagged, empty window frames, bonnet warped, plastic bumpers burnt off (crash bars),
#          interior burnt to the floor pan (shared node 'cabin').  Length 4.4 (z +-2.2),
#          half width .86, top ~1.36 (inside the code box 2.2 x .9 x 1.4).  Rims and front seats are separate instanced nodes.
#   car_b  second sedan: bonnet sprung open over a burnt engine bay, front-left door hanging open, roof caved in deeper.
#   car_c  third sedan, authored upright in the same frame; the code turns it over onto its crushed roof (y -> 1.31 - y, x -> -x):
#          greenhouse crushed and leaning sideways, front end crumpled, rear-right door torn off, ash fallen onto the roof lining.
#          All three tubs are heat-buckled: panel warps, dents, the door tops sag between the pillars, ragged edges (buckle()).
#   bus    city bus, origin = the procedural bus's origin (ins([x,-.02,z])): 11 m (z +-5.5), half width 1.25, top ~3.0; window pillars,
#          sagging / holed roof, empty windscreen; rims and seats are instanced (code: rim x1.45, seat rows).
#   cabin  the burnt interior shared by car_a / b / c (same frame): tunnel, dash beam, column + bare steering ring, rear bench springs,
#          and the underbody (fuel tank, exhaust + silencer, subframe, gearbox, rear axle beam: seen under the flipped car_c / low angles).
#          The ash piles sit in the car nodes (upright on a / b, fallen onto the roof lining on c).
#   glass  melted glass for the upright cars (same frame): windscreen slumped over the dash beam, rear screen on the parcel shelf,
#          puddles on the door tops and the floor.
#   shards broken glass on the road around a car (car frame, the code places it without the instance's tilt: road at y +.05).
#   bseat  bus double-seat frame burnt to the tubes (tall back with grab rail, reads through the bus windows).
#   rim    bare steel wheel for the LEFT side (face +X), centre = axle: barrel, vented disc, hub, brake disc, tyre bead wire (road at y -.2),
#          The code puts it at the 4 axles (right side turned 180 deg about Y).
#   susp   the suspension behind a left wheel, same frame as rim: strut, coil spring, spring seat, knuckle, lower wishbone, track rod.
#   seat   front seat frame burnt to the wire, centre of the seat pan footprint at the floor (y 0): rails, pan frame + zigzag springs,
#          back frame (reclined) + springs, headrest posts.
import os, sys, math, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
import bpy, bmesh
from mathutils import Vector, Matrix, noise

KIND = {'body': 10, 'steel': 11, 'char': 12, 'ash': 13, 'wire': 14, 'glass': 15, 'dark': 7}
KN = 15.0
L = lambda a, b, t: a + (b - a) * t
GY = .05                     # road height in the car frame (code y -.05)
AXY = GY + .2                # axle height (rim radius .2 on the road)
WB, TRK = 1.33, .73          # half wheelbase, half track


def sm(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def interp(tab, z):
    """piecewise linear table [(z, v)...] (z ascending)"""
    if z <= tab[0][0]: return tab[0][1]
    for (z0, v0), (z1, v1) in zip(tab, tab[1:]):
        if z <= z1: return L(v0, v1, (z - z0) / (z1 - z0))
    return tab[-1][1]


# ──────────────────────────────────────────── primitives (engine frame) ────────────────────────────────────────────
def bm_mk(g, name, V, F, mat, node, smooth=True, angle=35):
    bm = bmesh.new()
    vv = [bm.verts.new(K.g2b(p)) for p in V]
    for f in F:
        try: bm.faces.new([vv[i] for i in f])
        except ValueError: pass
    return g._mk(name, bm, mat, node, 0.0, 1, smooth=smooth, angle=angle)


def loft(g, name, rows, mat, node, smooth=True, angle=35, caps=True):
    """closed loft through rows (each a closed loop of engine points, same count)"""
    n = len(rows[0]); V = [p for r in rows for p in r]; F = []
    for i in range(len(rows) - 1):
        for k in range(n):
            a = i * n + k; b = i * n + (k + 1) % n
            F.append((a, b, b + n, a + n))
    if caps:
        F.append(tuple(reversed(range(n)))); F.append(tuple(range((len(rows) - 1) * n, len(rows) * n)))
    return bm_mk(g, name, V, F, mat, node, smooth, angle)


def box(g, x0, y0, z0, x1, y1, z1, mat, node, rx=0.0, ry=0.0, rz=0.0, piv=None, soft=False):
    """soft = smooth-shaded (8 shared corners instead of 24: a third of the glb bytes; only for small or charred parts)"""
    ob = g.box('b', ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), mat, node=node, bevel=0.0, segs=1)
    ob.data.polygons.foreach_set('use_smooth', [soft] * len(ob.data.polygons))
    if soft: ob.data.auto_smooth_angle = math.radians(120)
    return ob


def rod(g, pts, r, node, mat='steel'):
    """4-sided tube, shaded smooth all round (reads round, shares its vertices: half the glb bytes of a faceted one)"""
    ob = g.tube('r', pts, r, mat, node=node, res=4)
    ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons)); ob.data.auto_smooth_angle = math.radians(120)
    return ob


def sheet(g, name, P, nu, nv, th, mat, node, smooth=True):
    """thin plate: P(u, v) -> engine point (u, v 0..1), nu x nv quads, thickness th along the local normal (closed solid)"""
    top = [[Vector(P(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
    nrm = []
    for j in range(nv + 1):
        row = []
        for i in range(nu + 1):
            du = top[j][min(i + 1, nu)] - top[j][max(i - 1, 0)]
            dv = top[min(j + 1, nv)][i] - top[max(j - 1, 0)][i]
            row.append(du.cross(dv).normalized())
        nrm.append(row)
    V = []; W = nu + 1
    for j in range(nv + 1):
        for i in range(W): V.append(tuple(top[j][i]))
    for j in range(nv + 1):
        for i in range(W): V.append(tuple(top[j][i] - nrm[j][i] * th))
    o = (nv + 1) * W; F = []
    for j in range(nv):
        for i in range(nu):
            a = j * W + i
            F.append((a, a + 1, a + 1 + W, a + W)); F.append((o + a, o + a + W, o + a + 1 + W, o + a + 1))
    ring = [j * W for j in range(nv + 1)] + [nv * W + i for i in range(1, W)] + [j * W + nu for j in range(nv - 1, -1, -1)] + [i for i in range(nu - 1, 0, -1)]
    for k in range(len(ring)):
        a, b = ring[k], ring[(k + 1) % len(ring)]
        F.append((a, b, o + b, o + a))
    return bm_mk(g, name, V, F, mat, node, smooth, 100)


def lump(g, c, r, seed, node, mat='ash', sub=1, amp=.35):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    off = Vector((seed * 3.17, seed * 1.93, seed * 2.71))
    for v in bm.verts:
        d = v.co.normalized(); k = 1 + amp * noise.noise(d * 1.8 + off)
        v.co = K.g2b((c[0] + d.x * r[0] * k, c[1] + d.z * r[1] * k, c[2] - d.y * r[2] * k))
    return g._mk('l', bm, mat, node, 0.0, 1, smooth=False)


def pile(g, c, r, h, seed, node, n=7):
    """low ash heap on a floor: apex + noisy ring (open bottom)"""
    rng = random.Random(seed); V = [(c[0] + rng.uniform(-.05, .05), c[1] + h, c[2] + rng.uniform(-.05, .05))]; F = []
    for k in range(n):
        a = 2 * math.pi * k / n; rr = r * rng.uniform(.7, 1.15)
        V.append((c[0] + rr * math.cos(a), c[1] - .005, c[2] + rr * math.sin(a) * 1.2))
    for k in range(n): F.append((0, 1 + (k + 1) % n, 1 + k))
    return bm_mk(g, 'pile', V, F, 'ash', node, smooth=True, angle=70)


def zig(g, x0, x1, y0, y1, z0, z1, n, node, r=.0045, amp=.035, axis='x'):
    """zigzag spring wire from (x0,y0,z0) to (x1,y1,z1) with n bends, amplitude amp across the run (in the seat plane)"""
    pts = []
    for k in range(n + 1):
        t = k / n; s = amp * (1 if k % 2 else -1) * (0 if k in (0, n) else 1)
        p = [L(x0, x1, t), L(y0, y1, t), L(z0, z1, t)]
        if axis == 'x': p[2] += s
        else: p[0] += s
        pts.append(tuple(p))
    return rod(g, pts, r, node, 'wire')


# ──────────────────────────────────────────── heat buckling ────────────────────────────────────────────
NV = lambda x, y, z, o=0.0: noise.noise(Vector((x + o * 3.1, y + o * 1.7, z + o * 2.3)))
PIL = [(.86, -.04), (-.04, -1.06)]           # door openings between pillar stations (z front, z back)
DENT = {0: [(-.55, .6, .27, .045, 1), (1.62, .68, .22, .03, -1), (-1.75, .72, .24, .035, 1)],
        1: [(.42, .55, .3, .05, -1), (-1.5, .6, .28, .04, -1), (1.72, .74, .2, .03, 1)],
        2: [(-.3, .62, .34, .06, 1), (1.2, .64, .25, .04, -1), (-1.85, .7, .2, .03, -1)]}
DRIPZ = (.62, .25, -.3, -.72)                # glass puddles on the door tops


def beltsag(z):
    """the door tops droop between the pillars (alloy-free steel still softens at ~700 C)"""
    for z0, z1 in PIL:
        if z1 <= z <= z0: return .034 * math.sin(math.pi * (z0 - z) / (z0 - z1)) ** 1.4
    return 0.0


def side_off(s, y, z, var, dents=True):
    """outward offset of the side skin (m): broad warp + oil-can wave (+ dents)"""
    d = .024 * NV(y * 2.1, z * 1.9, 0, 5) + .009 * math.sin(z * 9.5 + y * 4) * math.sin(y * 7 + 1.3) * sm(.3, .5, y)
    if dents:
        for zc, yc, r, dp, sd in DENT[var]:
            if sd == s: d -= dp * math.exp(-((z - zc) ** 2 + ((y - yc) * 1.3) ** 2) / (r * r))
    return d


def buckle(ob, var, y1f):
    """heat-buckle a car tub in place (after the booleans): the side skins (outer + inner wall move together) warp and dent, the
    door tops sag between the pillars and curl in, the boot lid and wings ripple, every vertex gets a little ragged jitter"""
    for v in ob.data.vertices:
        x, y, z = K.b2g(v.co); s = 1 if x > 0 else -1; ax = abs(x); y1 = y1f(z)
        wx = sm(.5, .78, ax)
        dx = s * wx * side_off(s, y, z, var) * sm(.28, .4, y) * (1 - sm(2.0, 2.2, abs(z)) * .6)
        sg = beltsag(z) * sm(y1 - .14, y1 - .02, y) * sm(.65, .78, ax)
        dy = -sg; dx -= s * sg * .55
        top = sm(y1 - .1, y1 - .02, y) * (1 - wx * .6)
        dy += top * (.012 * NV(x * 2.6, z * 2.2, 0, 11 + var) + .005 * math.sin(x * 11 + z * 6 + var)) * (z < -1.0 or z > 2.0)
        if var == 2 and z > 1.85:                                                   # c: front end crumpled into the wings
            k = sm(1.85, 2.2, z); dz = -k * (.07 + .04 * NV(x * 4, y * 4, 0, 21)); dy += k * .03 * NV(x * 5, 0, z * 3, 23); dx -= s * k * .03
        else: dz = 0.0
        j = .006
        v.co = K.g2b((x + dx + j * NV(x * 9, y * 9, z * 9, 31 + var), y + dy + j * .7 * NV(x * 9, y * 9, z * 9, 37 + var), z + dz + j * NV(x * 9, y * 9, z * 9, 41 + var)))
    ob.data.update()


def under_steel(g, ob):
    """down-facing faces of a tub (floor pan, sill bottoms) are bare steel / underseal, not paint"""
    me = ob.data; me.materials.append(g.mat('steel')); k = len(me.materials) - 1
    dn = K.g2b((0, -1, 0))
    for p in me.polygons:
        if p.normal.dot(dn) > .6: p.material_index = k


# ──────────────────────────────────────────── sedan (a, b, c) ────────────────────────────────────────────
def car(g, node, var):
    rng = random.Random(11 + var)
    # body tub: sections across X along Z; y0 sill/bumper bottom, y1 deck / beltline, hw half width (plan rounding at the ends)
    ZS = [-2.2, -2.13, -1.95] + [-1.75 + .4375 * k for k in range(9)] + [1.95, 2.12, 2.2]
    Y0 = [(-2.2, .4), (-2.14, .33), (-2.0, .29), (-1.7, .27), (1.7, .27), (2.0, .29), (2.14, .33), (2.2, .4)]
    if var != 1: Y1 = [(-2.2, .86), (-2.14, .93), (-2.0, .97), (-1.75, .99), (-1.35, .99), (-1.05, .96), (.9, .95), (1.3, .91), (1.75, .87), (2.0, .83), (2.14, .79), (2.2, .72)]
    else:        Y1 = [(-2.2, .9), (-2.14, .96), (-2.0, .98), (-1.75, .98), (-1.35, .97), (-1.05, .96), (.9, .95), (1.3, .92), (1.75, .88), (2.0, .84), (2.14, .8), (2.2, .73)]
    HW = [(-2.2, .7), (-2.14, .79), (-2.0, .84), (-1.75, .86), (1.75, .86), (2.0, .83), (2.14, .77), (2.2, .68)]
    rows = []
    for z in ZS:
        y0, y1, hw = interp(Y0, z), interp(Y1, z), interp(HW, z)
        ym = y0 + (y1 - y0) * .55
        sec = [(hw * .9, y0), (hw, y0 + .09), (hw, L(y0, ym, .5)), (hw * 1.0, ym), (hw * .985, y1 - .08), (hw * .9, y1), (0, y1 + .018)]
        sec = sec + [(-x, y) for (x, y) in reversed(sec[:-1])] + [(0, y0 - .01)]
        rows.append([(x, y, z) for (x, y) in sec])
    tub = loft(g, 'tub', rows, 'body', node, smooth=True, angle=38)
    # cut: cabin (burnt out, open above the beltline), wheel wells, light sockets, (b) engine bay + open door, (c) rear-right door torn off
    cut = []
    cut.append(box(g, -.79, .36, -1.06, .79, 2.0, .86, 'char', node))
    for s in (1, -1):
        for zc in (WB, -WB):
            c = g.cyl('w', (s * .5, AXY + .02, zc), (s * 1.2, AXY + .02, zc), .335, 'char', segs=8, node=node, bevel=0.0)
            cut.append(c)
        cut.append(box(g, s * .4, .56, 2.08, s * .7, .7, 2.4, 'dark', node))       # headlight sockets (lenses burnt out)
        cut.append(box(g, s * .45, .7, -2.4, s * .72, .84, -2.1, 'dark', node))     # tail-light sockets
    if var == 1:
        cut.append(box(g, -.72, .62, 1.02, .72, 2.0, 2.05, 'char', node))           # engine bay (bonnet sprung open)
        cut.append(box(g, .77, .3, -.04, 1.2, 1.2, .86, 'char', node))              # front-left door gone from the opening
    if var == 2:
        cut.append(box(g, -1.2, .3, -1.0, -.77, 1.2, -.1, 'char', node))            # rear-right door torn off in the roll
    for c in cut:
        m = tub.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.object = c; m.material_mode = 'TRANSFER'
        with bpy.context.temp_override(object=tub, active_object=tub):
            bpy.ops.object.modifier_apply(modifier='b')
        g.drop(c)
    buckle(tub, var, lambda z: interp(Y1, z))
    if var == 2: under_steel(g, tub)                                                # (only c shows its floor pan)
    # crash bars (bumper covers burnt off), radiator support, number-plate bracket (c: the front bar bent back)
    fb = (lambda p: (p[0], p[1] + .04 * (1 - (p[0] / .66) ** 2), p[2] - .09 * (1 - (p[0] / .7) ** 2))) if var == 2 else (lambda p: p)
    rod(g, [fb((-.66, .44, 2.21)), fb((-.3, .44, 2.23)), fb((.3, .44, 2.23)), fb((.66, .44, 2.21))], .045, node, 'steel')
    box(g, -.66, .4, -2.27, .66, .51, -2.15, 'steel', node)
    for s in (1, -1):
        box(g, s * .5, .4, 2.0, s * .56, .48, 2.18, 'steel', node, soft=True)
        box(g, s * .5, .41, -2.18, s * .56, .49, -2.0, 'steel', node, soft=True)
    # greenhouse: A / B / C pillars, roof rails, door window frames (glass and seals gone), cowl + headers
    RY = (1.34, 1.32, 1.23)[var]
    ln = (lambda p: (p[0] + .09 * sm(.97, 1.23, p[1]), p[1], p[2])) if var == 2 else (lambda p: p)     # c: greenhouse crushed sideways
    R = lambda pts, r, mat='body': rod(g, [ln(p) for p in pts], r, node, mat)
    for s in (1, -1):
        if var == 2:                                                                                                   # c: pillars buckled
            R([(s * .8, .95, .86), (s * .79, 1.07, .62), (s * .69, 1.14, .5), (s * .66, RY - .02, .22)], .028)
            R([(s * .83, .93, -.04), (s * .84, 1.08, -.07), (s * .72, 1.15, -.1), (s * .68, RY - .01, -.13)], .03)
            R([(s * .81, .98, -1.22), (s * .79, 1.1, -1.0), (s * .66, RY - .02, -.74)], .034)
        else:
            R([(s * .8, .95, .86), (s * .73, 1.12, .56), (s * .66, RY - .02, .22)], .028)               # A
            R([(s * .83, .93, -.04), (s * .77, 1.15, -.08), (s * .68, RY - .01, -.13)], .03)            # B
            R([(s * .81, .98, -1.22), (s * .74, 1.16, -.98), (s * .66, RY - .02, -.74)], .034)          # C
        R([(s * .66, RY - .02, .22), (s * .675, RY - .01, -.4), (s * .66, RY - .02, -.74)], .022)         # roof rail
        if not (var == 1 and s > 0) and var != 2:
            R([(s * .83, .965 - .01, .8), (s * .78, 1.14, .5), (s * .7, 1.3, .2), (s * .71, 1.3, -.06), (s * .83, .96, -.06)], .011, 'steel')   # front door frame
        if not (var == 2 and s < 0):
            if var == 2: R([(s * .83, .965, -.1), (s * .74, 1.12, -.12), (s * .73, 1.13, -.7), (s * .8, 1.0, -1.0), (s * .83, .965, -1.0)], .011, 'steel')
            else: R([(s * .83, .965, -.1), (s * .71, 1.3, -.12), (s * .705, 1.31, -.7), (s * .8, 1.0, -1.0), (s * .83, .965, -1.0)], .011, 'steel')     # rear door frame
    R([(-.8, .95, .87), (0, .975, .9), (.8, .95, .87)], .03)                                             # cowl
    R([(-.66, RY - .02, .22), (0, RY + .005, .24), (.66, RY - .02, .22)], .025)                          # windscreen header
    zr = -.74
    R([(-.66, RY - .02, zr), (0, RY, zr - .02), (.66, RY - .02, zr)], .025)                              # rear header
    R([(-.8, .99, -1.24), (0, 1.01, -1.27), (.8, .99, -1.24)], .025)                                     # rear screen base
    # roof skin: crowned, sagged by the heat (deeper on b), wrinkled + dented; c: pressed flat on the road and creased
    sag = (.09, .2, -.015)[var]
    def roof(u, v):
        x = L(.655, -.655, u); z = L(.21, zr + .01, v)
        cr = .025 * (1 - (x / .66) ** 2) * (.3 if var == 2 else 1)
        s = sag * math.sin(math.pi * u) ** 1.3 * math.sin(math.pi * v) ** 1.1
        w = .014 * math.sin(u * 17 + v * 5 + var) * math.sin(math.pi * u) * math.sin(math.pi * v) + .012 * NV(u * 3, v * 3, 0, 51 + var) * math.sin(math.pi * u)
        if var == 2: w += .02 * max(0.0, 1 - abs(v - .45 - .2 * u) * 8)                                # crease across the roof
        return ln((x, RY + cr - s + w, z))
    sheet(g, 'roof', roof, 5, 4, .008, 'body', node)
    # bonnet: a separate warped panel (a: shut, buckled up at the rear; b: sprung open ~24 deg about its hinge at the cowl; c: folded up)
    def bonnet(u, v):
        x = L(.73, -.73, u); z = L(1.0, 2.08 - (.1 if var == 2 else 0), v)
        y = interp(Y1, z) + .012 + .02 * (1 - (x / .75) ** 2) + .03 * math.sin(math.pi * u) * math.sin(math.pi * v * .8) ** 2 * (1, 1.6, 1)[var]
        y += .006 * math.sin(u * 13 + v * 9) + .012 * max(0.0, NV(u * 2.5, v * 2.5, 0, 61 + var)) * math.sin(math.pi * u)
        if var == 2: y += .13 * max(0.0, 1 - abs(v - .62 + .15 * (u - .5)) * 3.2) * math.sin(math.pi * u) ** .5    # buckled up in a ridge
        if var == 1:
            a = math.radians(24); dy, dz = y - .95, z - 1.0
            y, z = .95 + dy * math.cos(a) + dz * math.sin(a), 1.0 + dz * math.cos(a) - dy * math.sin(a)
        return (x, y, z)
    sheet(g, 'bon', bonnet, 5, 3, .008, 'body', node)
    if var == 1:
        # engine bay: block, head, radiator core, battery tray (all charred)
        box(g, -.3, .42, 1.25, .3, .82, 1.75, 'char', node, soft=True)
        box(g, -.33, .82, 1.3, .33, .92, 1.7, 'char', node, soft=True)
        box(g, -.6, .4, 1.92, .6, .88, 1.98, 'steel', node)
        box(g, .38, .5, 1.25, .66, .72, 1.6, 'char', node, soft=True)
        box(g, -.66, .5, 1.3, -.4, .66, 1.75, 'char', node, soft=True)
        rod(g, [(-.2, .88, 1.3), (-.45, .9, 1.15), (-.6, .85, 1.1)], .025, node, 'steel')
        # front-left door hanging open ~38 deg about the front hinge (x .86, z .86): skin + inner frame + window frame
        a = math.radians(38)
        def dr(p):
            x, y, z = p; dx, dz = x - .86, z - .86
            return (.86 + dx * math.cos(a) - dz * math.sin(a), y, .86 + dx * math.sin(a) + dz * math.cos(a))
        def door(u, v):
            z = L(.84, -.03, u); y = L(.3, .95, v) - beltsag(L(.84, -.03, u)) * v ** 3
            x = .86 - .03 * (1 - v) ** 2 + .006 * math.sin(u * 9 + v * 7) + .014 * NV(u * 2.4, v * 2.4, 0, 71) - .03 * math.exp(-((u - .55) ** 2 + (v - .45) ** 2) / .05)
            return dr((x, y, z))
        sheet(g, 'door', door, 4, 3, .045, 'body', node)
        rod(g, [dr((.83, .965, .8)), dr((.78, 1.14, .5)), dr((.7, 1.3, .2)), dr((.71, 1.3, -.02)), dr((.83, .96, -.02))], .011, node, 'steel')
        rod(g, [dr((.8, .45, .7)), dr((.8, .85, .1))], .012, node, 'steel')                                           # window regulator arm
    # ash: upright cars on the floor pan + under the front seats; c: the ash fell onto the roof lining (apex down)
    if var != 2:
        for k, (x, z, r, h) in enumerate(((.42, .25, .3, .06), (-.42, -.7, .32, .05), (-.35, .3, .26, .045), (.3, -.62, .28, .04), (.38, .12, .22, .045), (-.38, .12, .22, .04))):
            pile(g, (x, .36, z), r, h, 40 + k, node)
    else:
        for k, (x, z, r, h) in enumerate(((.3, .1, .3, .07), (-.25, -.45, .34, .06))):
            pile(g, (x + .09, RY - .01, z), r, -h, 50 + k, node)
        rod(g, [(.75, .97, -.98), (.9, .7, -1.05), (.95, .45, -.9)], .012, node, 'steel')                         # c: rear-left door frame torn half out
    return tub


def cabin(g, node='cabin'):
    """car interior burnt to the floor pan (shared by car_a / b / c, same frame): tunnel, cross-car beam (dash plastic gone), steering
    column + bare ring, rear bench springs; underbody: fuel tank, exhaust + silencer, front subframe, gearbox, rear axle beam"""
    box(g, -.13, .36, -.95, .13, .5, .86, 'char', node)
    rod(g, [(-.78, .78, .7), (0, .8, .72), (.78, .78, .7)], .032, node, 'steel')                                             # cross-car beam
    for s in (1, -1): rod(g, [(s * .25, .78, .7), (s * .25, .45, .78)], .015, node, 'steel')
    rod(g, [(.36, .8, .66), (.36, .93, .4)], .02, node, 'steel')                                                             # column (LHD: driver at +x)
    g.ring('sw', (.36, .95, .37), 'z', .17, .009, 'steel', node=node, segs=9, rsegs=4)
    ob = g.objs[-1][0]
    g.deform(ob, lambda p: (p[0], .95 + (p[1] - .95) * .9, .37 + (p[1] - .95) * .45 - .03 * max(0.0, -(p[0] - .36) / .17)))   # ring drooped
    for k in range(2):                                                                                                      # rear bench: base springs
        zig(g, -.68, .68, .52, .52, -.68 + k * .16, -.68 + k * .16, 5, node, amp=.05)
    rod(g, [(-.7, .5, -.95), (-.7, .52, -.4), (.7, .52, -.4), (.7, .5, -.95)], .009, node, 'wire')
    for k in range(2):                                                                                                      # rear back springs
        y = .66 + k * .2
        zig(g, -.68, .68, y, y, -.98 - (y - .6) * .28, -.98 - (y - .6) * .28, 5, node, amp=.05)
    # underbody (floor pan bottom at y .27)
    box(g, -.52, .17, -1.45, .5, .265, -.92, 'steel', node)                                                                  # fuel tank
    box(g, -.48, .19, 1.08, .48, .265, 1.5, 'steel', node, soft=True)                                                                  # front subframe
    box(g, -.14, .2, .55, .14, .33, 1.08, 'char', node, soft=True)                                                                     # gearbox
    rod(g, [(-.22, .24, 1.0), (-.26, .21, .3), (-.27, .21, -.85), (-.3, .2, -1.5), (-.4, .21, -2.0), (-.42, .25, -2.25)], .022, node, 'steel')   # exhaust
    box(g, -.58, .14, -2.02, -.2, .26, -1.6, 'steel', node, soft=True)                                                                 # rear silencer
    rod(g, [(-.7, AXY, -WB), (0, AXY - .01, -WB), (.7, AXY, -WB)], .03, node, 'steel')                                      # rear axle beam
    for s in (1, -1): rod(g, [(s * .55, AXY, -WB), (s * .58, .26, -.75)], .02, node, 'steel')                               # trailing arms


def glass(g, node='glass'):
    """melted glass of the upright cars (car frame): screens slumped over the dash beam / parcel shelf, puddles"""
    def ws(u, v):                                                                                  # windscreen draped over the cowl onto the beam
        x = L(.6, -.6, u); drip = .07 * max(0.0, math.sin(x * 8.5 + 1.2)) ** 3 + .03 * max(0.0, math.sin(x * 17))
        return (x, .985 - .19 * v ** 1.4 - drip * v * v + .01 * math.sin(u * 7), .885 - .22 * v + .02 * v * math.sin(u * 5))
    sheet(g, 'ws', ws, 6, 3, .007, 'glass', node)
    def rs(u, v):                                                                                  # rear screen slumped onto the parcel shelf
        x = L(.62, -.62, u); drip = .06 * max(0.0, math.sin(x * 7 + .4)) ** 3
        return (x, 1.015 - .13 * v ** 1.3 - drip * v * v, -1.27 + .26 * v)
    sheet(g, 'rs', rs, 5, 2, .007, 'glass', node)
    rng = random.Random(23)
    for s in (1, -1):
        for z in DRIPZ:
            if s > 0 and z > 0: continue                                                          # (b's front-left door hangs open)
            y = .965 - beltsag(z) - .01
            pile(g, (s * .82, y, z + rng.uniform(-.06, .06)), .05, .012, 70 + int(z * 10) + s, node, n=5)          # puddle on the door top
    for x, z, r in ((.55, .5, .13), (-.58, -.35, .12), (.6, -.55, .1), (-.55, .55, .1)):
        pile(g, (x, .362, z), r, .008, 80 + int(z * 10), node, n=6)                                # glass puddles on the floor under the side windows


def shards(g, node='shards'):
    """broken glass on the road around a car: single up-facing slivers, one corner propped up (car frame, road at y GY)"""
    rng = random.Random(29); V, F = [], []
    for k in range(44):
        if k < 32:                                                                                # under the side windows (most fell outwards)
            s = 1 if k % 2 else -1; x = s * (.92 + min(1.5, rng.expovariate(1 / .4))); z = rng.uniform(-1.3, 1.0)
        else:                                                                                     # in front of the windscreen / behind the rear screen
            x = rng.uniform(-.8, .8); z = (2.3 + rng.expovariate(1 / .4)) * (1 if k % 3 else -1)
        a = rng.uniform(0, 2 * math.pi); r = rng.uniform(.025, .07); y = GY + .003
        p = [(x + r * math.cos(a + d) * rng.uniform(.5, 1.3), y + rng.uniform(0, r * .45), z + r * math.sin(a + d) * rng.uniform(.5, 1.3)) for d in (0, 2.2, 4.2)]   # tilted: some catch the light
        n = (Vector(p[1]) - Vector(p[0])).cross(Vector(p[2]) - Vector(p[0]))
        if n.y < 0: p = [p[0], p[2], p[1]]
        F.append((len(V), len(V) + 1, len(V) + 2)); V += p
    g.mesh('sh', V, F, 'glass', node=node, smooth=False)


# ──────────────────────────────────────────── bus ────────────────────────────────────────────
def bus(g, node='bus'):
    rng = random.Random(31)
    BY = .02           # road at local y +.02 (code -.02)
    ZS = [-5.5, -5.46, -5.3, 5.3, 5.46, 5.5]
    rows = []
    for z in ZS:
        e = max(0.0, abs(z) - 5.3) / .2
        hw = 1.25 - .06 * e ** 2; y0 = .38 + .04 * e; y1 = 1.32 - .02 * e
        sec = [(hw * .97, y0), (hw, y0 + .08), (hw, y1 - .04), (hw * .98, y1), (-hw * .98, y1), (-hw, y1 - .04), (-hw, y0 + .08), (-hw * .97, y0)]
        rows.append([(x, y, z) for (x, y) in sec])
    tub = loft(g, 'btub', rows, 'body', node, smooth=True, angle=30)
    cut = [box(g, -1.19, .5, -5.4, 1.19, 3.0, 5.42, 'char', node)]
    for s in (1, -1):
        for zc in (3.5, -3.5):
            cut.append(box(g, s * .85, BY + .05, zc - .62, s * 1.5, BY + .86, zc + .62, 'char', node))
    cut.append(box(g, -1.4, .5, 4.1, -1.15, 1.6, 5.0, 'char', node))                                                        # front door (right side)
    for c in cut:
        m = tub.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.object = c; m.material_mode = 'TRANSFER'
        with bpy.context.temp_override(object=tub, active_object=tub):
            bpy.ops.object.modifier_apply(modifier='b')
        g.drop(c)
    # (the side panels' oil-canning, dents and seams are in the kit shader: B = .97 marks the bus shell)
    # window pillars (every ~1.2 m), sill + header rails, corner posts
    zs = [-5.42 + k * 1.355 for k in range(9)]
    for s in (1, -1):
        for k, z in enumerate(zs):
            lean = .02 * math.sin(k * 1.7 + s) + .05 * (k in (3, 4)) * (s < 0)
            rod(g, [(s * 1.2, 1.3, z), (s * (1.2 - lean), 2.72, z + .3 * lean)], .045, node, 'body')
        rod(g, [(s * 1.22, 1.33, -5.45), (s * 1.22, 1.31, -2.7), (s * 1.22, 1.33, 0), (s * 1.22, 1.30, 2.7), (s * 1.22, 1.33, 5.45)], .03, node, 'body')
        rod(g, [(s * 1.2, 2.72, -5.45), (s * 1.2, 2.74, 0), (s * 1.2, 2.72, 5.45)], .04, node, 'body')
    for z, y0 in ((5.46, 1.3), (-5.46, 1.3)):
        rod(g, [(-1.2, 2.72, z), (0, 2.76, z), (1.2, 2.72, z)], .045, node, 'body')
    box(g, -1.22, 1.3, -5.5, 1.22, 1.85, -5.4, 'body', node)                                                              # rear panel below the back window
    # roof: sagging skin with two burnt-through holes (panels missing: open lattice of roof bows there)
    def rf(z0, z1, sg):
        def P(u, v):
            x = L(1.2, -1.2, u); z = L(z0, z1, v)
            return (x, 2.74 + .1 * (1 - (x / 1.2) ** 2) - sg * math.sin(math.pi * u) * math.sin(math.pi * v) + .01 * math.sin(u * 11 + v * 7), z)
        return P
    for z0, z1, sg in ((5.45, 2.0, .12), (.9, -1.6, .3), (-2.9, -5.45, .16)):
        sheet(g, 'r', rf(z0, z1, sg), 4, 3, .01, 'body', node)
    for z in (1.45, -2.25):                                                                                                # roof bows in the holes
        rod(g, [(-1.2, 2.72, z), (0, 2.7, z), (1.2, 2.72, z)], .025, node, 'steel')
    box(g, -1.12, .52, -5.35, 1.12, .58, 5.3, 'ash', node)                                                                 # floor ash
    box(g, -1.2, .4, 5.5, 1.2, .52, 5.62, 'steel', node); box(g, -1.2, .42, -5.62, 1.2, .54, -5.5, 'steel', node)          # bumpers
    # (code: rims at (+-1.05, .3, +-3.5) x1.45, double seats in rows)
    return tub


# ──────────────────────────────────────────── rim + seats (instanced by the code) ────────────────────────────────────────────
def rim(g, node='rim'):
    N = 12
    prof = [(-.085, .207), (-.06, .178), (.06, .178), (.085, .207), (.085, .194), (.065, .168), (-.065, .168), (-.085, .194)]
    V, F = [], []
    for k in range(N):
        a = 2 * math.pi * k / N
        for (x, r) in prof: V.append((x, r * math.cos(a), r * math.sin(a)))
    P = len(prof)
    for k in range(N):
        for i in range(P):
            a = k * P + i; b = k * P + (i + 1) % P; c = ((k + 1) % N) * P + (i + 1) % P; d = ((k + 1) % N) * P + i
            F.append((a, d, c, b))
    bm_mk(g, 'barrel', V, F, 'steel', node, smooth=True, angle=50)
    # disc (front face +X, dished): 3 bands, 6 vent holes in the middle band
    M = 12; R = [.055, .095, .135, .17]; X = [.05, .046, .038, .028]
    V, F = [], []
    for k in range(M):
        a = 2 * math.pi * k / M
        for x, r in zip(X, R): V.append((x, r * math.cos(a), r * math.sin(a)))
    for k in range(M):
        for i in range(3):
            if i == 1 and k % 2 == 0: continue
            a = k * 4 + i; b = ((k + 1) % M) * 4 + i
            F.append((a, b, b + 1, a + 1))
    ob = bm_mk(g, 'disc', V, F, 'steel', node, smooth=True, angle=60)
    me = ob.data
    for p in me.polygons:                                             # face +X (outward)
        if p.normal.dot(K.g2b((1, 0, 0)) - K.g2b((0, 0, 0))) < 0: p.flip()
    me.update()
    g.cyl('hub', (.03, 0, 0), (.072, 0, 0), .05, 'steel', segs=8, node=node, bevel=0.0)
    g.cyl('brake', (-.02, 0, 0), (.005, 0, 0), .14, 'steel', segs=10, node=node, bevel=0.0)
    # tyre gone: bead wire loop slumped round the rim, ash ring on the road (road shader)
    pts = [(.06 + .015 * math.sin(a * 3), max(.215 * math.cos(a), -.19), .26 * math.sin(a)) for a in [2 * math.pi * k / 11 for k in range(12)]]
    rod(g, pts, .005, node, 'wire')


def susp(g, node='susp'):
    """suspension behind a LEFT wheel (same frame as rim; inboard = -X): knuckle, strut + coil spring + spring seat, lower wishbone,
    track rod.  A separate node so a wheel can be missing while its strut still hangs in the arch."""
    box(g, -.075, -.08, -.04, -.03, .11, .04, 'steel', node, soft=True)
    rod(g, [(-.07, .1, 0), (-.13, .3, .01)], .028, node, 'steel')                                                         # damper body
    rod(g, [(-.13, .3, .01), (-.165, .44, .016)], .012, node, 'steel')                                                    # piston rod
    g.cyl('ss', (-.085, .13, .0), (-.09, .145, .0), .075, 'steel', segs=8, node=node, bevel=0.0)                           # lower spring seat
    A, Bv = Vector((-.09, .145, 0)), Vector((-.16, .42, .015)); ax = (Bv - A); tw = 3.5; n = 20
    u = ax.cross(Vector((0, 0, 1))).normalized(); w = ax.normalized().cross(u)
    coil = [tuple(A + ax * (k / n) + (u * math.cos(2 * math.pi * tw * k / n) + w * math.sin(2 * math.pi * tw * k / n)) * .062) for k in range(n + 1)]
    rod(g, coil, .0085, node, 'wire')                                                                                     # coil spring (rusted, temper gone)
    rod(g, [(-.34, -.06, .15), (-.06, -.075, 0), (-.34, -.06, -.13)], .016, node, 'steel')                                # lower wishbone
    rod(g, [(-.05, .06, -.04), (-.3, .07, -.12)], .01, node, 'steel')                                                     # tie / track rod


def seat(g, node='seat'):
    """front seat frame, origin = floor under the seat centre; +Z forward; pan .5 wide (the ash under it is in the car nodes)"""
    w = .25
    for s in (1, -1): box(g, s * w - .02, 0, -.3, s * w + .02, .05, .28, 'steel', node)                            # rails
    rod(g, [(-w, .17, .26), (w, .17, .26), (w, .15, -.2), (-w, .15, -.2), (-w, .17, .26)], .011, node)               # pan frame
    for s in (1, -1): rod(g, [(s * (w - .02), .05, .2), (s * (w - .01), .16, .24)], .012, node)
    for k in range(2): zig(g, L(-w, w, (k + .5) / 2), L(-w, w, (k + .5) / 2), .15, .17, -.18, .24, 5, node, amp=.045, axis='z')
    a = math.radians(22)
    bp = lambda y, x: (x, .16 + y * math.cos(a), -.21 - y * math.sin(a))
    rod(g, [bp(0, -w + .01), bp(.62, -w + .03), bp(.64, w - .03), bp(0, w - .01)], .012, node)                        # back frame
    for k in range(2): zig(g, -w + .03, w - .03, bp(.2 + k * .24, 0)[1], bp(.2 + k * .24, 0)[1], bp(.2 + k * .24, 0)[2], bp(.2 + k * .24, 0)[2], 6, node, amp=.035)
    for s in (1, -1): rod(g, [bp(.62, s * .1), bp(.75, s * .1)], .006, node)
    rod(g, [bp(.75, -.12), bp(.82, -.1), bp(.82, .1), bp(.75, .12)], .008, node)


def bseat(g, node='bseat'):
    """bus double seat burnt to its tubes, origin = floor under the seat centre, +Z forward: pedestal + wall leg, pan frame + springs,
    tall back frame with the grab rail on top (the back reads above the window sills from outside)"""
    w = .44
    rod(g, [(-.3, 0, .0), (-.3, .36, .02)], .022, node)                                                               # aisle leg
    rod(g, [(-.3, .36, .02), (w, .4, .02)], .016, node)                                                               # cross tube
    rod(g, [(-w, .42, .2), (w, .42, .2), (w, .4, -.2), (-w, .4, -.2), (-w, .42, .2)], .012, node)                       # pan frame
    for k in range(2): zig(g, L(-w, w, (k + .5) / 2), L(-w, w, (k + .5) / 2), .4, .42, -.18, .18, 4, node, amp=.05, axis='z')
    a = math.radians(9)
    bp = lambda y, x: (x, .41 + y * math.cos(a), -.22 - y * math.sin(a))
    rod(g, [bp(0, -w), bp(.68, -w), bp(.74, -w + .06), bp(.74, w - .06), bp(.68, w), bp(0, w)], .015, node)            # back frame + grab rail
    zig(g, -w + .04, w - .04, bp(.3, 0)[1], bp(.3, 0)[1], bp(.3, 0)[2], bp(.3, 0)[2], 6, node, amp=.035)
    box(g, -w, .62, -.24, w, .7, -.22, 'char', node)                                                                  # charred back-shell remnant


# ──────────────────────────────────────────── kinds -> COLOR_0, one material ────────────────────────────────────────────
def heat(node, p, k):
    """R channel: 0 = paint survived .. 1 = burnt out. Cars burn from the cabin outwards: the roof, pillars and the cabin are gone
    first, the lower doors / bumper corners keep blistered paint; the fire vents through the window openings."""
    x, y, z = p
    if k in (11, 12, 13, 14, 7): return 1.0
    if k == 15: return max(0.0, min(1.0, .45 + .7 * noise.noise(Vector((x * 6.1, y * 5.3, z * 4.7)))))     # glass: soot film (R)
    if node == 'bus':
        h = .5 + .5 * sm(.7, 1.6, y) - .25 * sm(.2, -.4, -abs(z) + 5.0) * 0
    else:
        h = .32 + .62 * sm(.45, 1.05, y) + .18 * sm(1.2, 2.2, abs(z)) * (z > 0) - .12 * sm(1.6, 2.2, -z)
    h += .35 * noise.noise(Vector((x * 1.3, y * 1.6, z * 1.1)) + Vector((3.3, 1.1, 7.7)))
    return max(0.0, min(1.0, h))


def encode(g):
    one = bpy.data.materials.new('wrecks'); one.use_nodes = True; one.use_backface_culling = True
    for node, ob in g.nodes.items():
        me = ob.data
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
        names = [m.name.split('.')[0] if m else 'body' for m in me.materials]
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        pid = me.attributes.get('pid')
        for p in me.polygons:
            nm = names[p.material_index] if p.material_index < len(names) else 'body'
            k = KIND.get(nm, 10)
            pv = .97 if node == 'bus' else (pid.data[p.index].value if pid else 0.0)                 # B .97 = bus shell (kit shader: side seams, dents)
            for li in p.loop_indices:
                co = K.b2g(me.vertices[me.loops[li].vertex_index].co)
                hv = heat(node, co, k)
                ca.data[li].color = (hv, k / KN, pv, 1.0)
        me.color_attributes.active_color = ca
        try: me.color_attributes.render_color_index = me.color_attributes.find('Col')
        except Exception: pass
        if pid: me.attributes.remove(pid)
        me.materials.clear(); me.materials.append(one)


def build():
    g = K.Kit('wrecks')
    for nm, c in (('body', (.3, .2, .14)), ('steel', (.2, .12, .07)), ('char', (.05, .045, .04)), ('ash', (.4, .39, .37)), ('wire', (.2, .1, .05)),
                  ('glass', (.1, .13, .12)), ('dark', (.02, .02, .02))):
        m = g.mat(nm); m.diffuse_color = (*c, 1)
        bs = m.node_tree.nodes.get('Principled BSDF')
        if bs: bs.inputs['Base Color'].default_value = (*c, 1)
    car(g, 'car_a', 0); car(g, 'car_b', 1); car(g, 'car_c', 2); cabin(g); glass(g); shards(g); bus(g); rim(g); susp(g); seat(g); bseat(g)
    rng = random.Random(7)
    for ob, *_ in g.objs:
        a = ob.data.attributes.new('pid', 'FLOAT', 'FACE'); v = .1 + .8 * rng.random() if ob.name.startswith('l') else 0.0
        for d in a.data: d.value = v
    g.finish(angle=40)
    for n, ob in g.nodes.items(): K.log('node', n, len(ob.data.polygons))
    return g


def preview(g, out):
    """review renders (WR_PREVIEW=<dir>)"""
    sc = g.scene; K._cycles(sc); sc.cycles.samples = 16
    sc.render.resolution_x, sc.render.resolution_y = 1400, 700
    for n, loc in (('car_a', (-3, 0, 0)), ('car_b', (3, 0, 0)), ('car_c', (0, 6, 0)), ('bus', (0, -9, 0)), ('rim', (-6, 3, .2)), ('seat', (-6, 5, 0)), ('bseat', (-6, 7, 0))):
        g.nodes[n].parent.location = loc
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .6, 1)
    wd.node_tree.nodes['Background'].inputs[1].default_value = .6
    ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = 4; lo = bpy.data.objects.new('sun', ld); sc.collection.objects.link(lo)
    lo.rotation_euler = (math.radians(55), 0, math.radians(-40))
    cd = bpy.data.cameras.new('c'); cd.lens = 30; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
    for k, (loc, tgt) in enumerate((((6, -7, 4), (0, 0, .6)), ((-6, 6, 3.5), (0, 0, .6)), ((-3.2, -2.2, 3.2), (-3, 0, .7)), ((9, -16, 6), (0, -9, 1.5)))):
        cam.location = loc; cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(out, 'wr_%d.png' % k); bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    g = build()
    if os.environ.get('WR_PREVIEW'):
        preview(g, os.environ['WR_PREVIEW'])
    else:
        encode(g)
        K.run(g, bake_kw=False)

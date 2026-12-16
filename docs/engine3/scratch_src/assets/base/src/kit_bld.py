"""kit_bld.py — modular building kit used by the base buildings (barracks, HQ, gate hut, warehouses).

All functions take the Kit K and LOCAL coordinates (building origin = footprint centre at ground).
Wall convention (mod_tkwmap.js wall()/bld()): walls are 0.25 m thick and CENTRED on the footprint lines,
doors are 2.25 m high gaps, windows span y 1.05 ... 2.05 (sill 1.05); roof slab = footprint + 0.35 m
overhang, 0.22 m thick, on top of the walls.  Kit pieces:
  shell()      4 walls with openings (one manifold grid each) + plinth + roof slab, gutters, downpipes
  window()     steel frame + mullions + sill + glass (+ lit card / dark card for solid buildings)
  door_leaf()  hinged door as part_<name> (pivot = hinge)
  ceiling_lamp() fluorescent fixture + anchor (light position = today's M.lamps entry)
  bunk(), table(), bench(), locker(), cabinet(), chair()  interior furniture
"""
import math
from lib_base import *

TH = 0.25

def shell(K, hx, hz, h, doors, wins, mat='concrete', mat_in='plaster_int', plinth='concrete_dark', roof_top='roof_tar',
          roof_side='concrete', interior=True, lit_style='glass', du=1.0, roof_y=None, gutters=True, wall_tag=None, roof=True, plinth_h=0.45):
    """hx, hz: half footprint. doors/wins: {'s'|'n'|'e'|'w': [(centre_u, width[, lit])]} in LOCAL along-axis coords
    (s/n walls: u = x ; e/w walls: u = z).  Returns list of opening dicts for frames."""
    sides = {'s': ('x', -hz, -hx, hx, (0, 0, -1)), 'n': ('x', hz, -hx, hx, (0, 0, 1)),
             'w': ('z', -hx, -hz, hz, (-1, 0, 0)), 'e': ('z', hx, -hz, hz, (1, 0, 0))}
    ops = []
    for sd, (ax, c, u0, u1, n) in sides.items():
        o = []
        # walls overlap at corners like bld(): each wall spans the full footprint length +- th/2 on the x walls
        if ax == 'x': a0, a1 = u0 - TH / 2, u1 + TH / 2
        else: a0, a1 = u0 + TH / 2, u1 - TH / 2
        for d in doors.get(sd, []):
            o.append((d[0] - d[1] / 2, d[0] + d[1] / 2, 0.0, 2.25)); ops.append(dict(kind='door', side=sd, u=d[0], w=d[1], n=n, ax=ax, c=c))
        for wdw in wins.get(sd, []):
            o.append((wdw[0] - wdw[1] / 2, wdw[0] + wdw[1] / 2, 1.05, 2.05)); ops.append(dict(kind='win', side=sd, u=wdw[0], w=wdw[1], lit=wdw[2] if len(wdw) > 2 else 0, n=n, ax=ax, c=c))
        # the wall's +w face is the outside for n/e walls, the -w face for s/w walls
        outside_pos = sd in ('n', 'e')
        K.wall(ax, c, a0, a1, 0.0, h, TH, mat if outside_pos else (mat_in if interior else mat), openings=o, du=du,
               vbreaks=(0.45, 1.05, 2.05, 2.25, 2.7, h - 0.4), mat_in=(mat_in if interior else mat) if outside_pos else mat, mat_reveal=mat, tag=wall_tag)
    # plinth band (darker, 3 cm proud) 0 .. 0.45 m, broken at doors
    for sd, (ax, c, u0, u1, n) in sides.items():
        a0, a1 = (u0 - TH / 2 - 0.03, u1 + TH / 2 + 0.03)
        cuts = sorted([(d[0] - d[1] / 2, d[0] + d[1] / 2) for d in doors.get(sd, [])])
        segs = []; cur = a0
        for d0, d1 in cuts: segs.append((cur, d0)); cur = d1
        segs.append((cur, a1))
        for s0, s1 in segs:
            if s1 - s0 < 0.05: continue
            w0 = c + (TH / 2 if n[0] + n[2] > 0 else -TH / 2 - 0.03); w1 = w0 + 0.03
            if ax == 'x': K.box(s0, 0, w0, s1, plinth_h, w1, plinth, bev=0.008)
            else: K.box(w0, 0, s0, w1, plinth_h, s1, plinth, bev=0.008)
    ry = h if roof_y is None else roof_y
    if not roof: return ops
    # roof slab with overhang + tar top + steel drip edge
    K.box(-hx - 0.35, ry, -hz - 0.35, hx + 0.35, ry + 0.22, hz + 0.35, roof_side, bev=0.015, mats={'py': roof_top})
    for sx in (-1, 1):
        K.box(sx * (hx + 0.35) - 0.012, ry + 0.16, -hz - 0.362, sx * (hx + 0.35) + 0.012, ry + 0.235, hz + 0.362, 'steel_dark', bev=0.003)
    for sz in (-1, 1):
        K.box(-hx - 0.362, ry + 0.16, sz * (hz + 0.35) - 0.012, hx + 0.362, ry + 0.235, sz * (hz + 0.35) + 0.012, 'steel_dark', bev=0.003)
    if gutters:
        for sx in (-1, 1):
            for sz in (-1, 1):
                x = sx * (hx + 0.2); z = sz * (hz + 0.2)
                K.tube([(x, 0.12, z), (x, ry - 0.05, z), (x, ry + 0.02, z - sz * 0.05 + sz * 0.1)], 0.045, 'steel', n=8)
                K.cyl((x, 0.0, z), (x, 0.14, z), 0.06, 'steel', r1=0.045, n=8)
                for yy in (0.8, 1.9, ry - 0.4):
                    K.box(x - 0.06, yy, z - 0.012, x + 0.06, yy + 0.03, z + 0.012, 'steel_dark', bev=0.002)
    return ops


def window(K, op, lit_style='glass', depth=TH, card_lit='window_lit', card_dark='window_dark', tag=None, sill=True):
    """Frame + mullion cross + sill + glass in a wall opening (op from shell())."""
    ax, c, n = op['ax'], op['c'], op['n']
    sgn = n[0] + n[2]
    u0, u1, y0, y1 = op['u'] - op['w'] / 2, op['u'] + op['w'] / 2, 1.05, 2.05
    def P(u, y, w):  # w = offset along the outward normal from the wall centre plane
        return (u, y, c + w * sgn) if ax == 'x' else (c + w * sgn, y, u)
    def bx(ua, ub, ya, yb, wa, wb, mat, bev=0.004):
        p0 = P(ua, ya, wa); p1 = P(ub, yb, wb)
        K.box(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], mat, bev=bev, tag=tag)
    f = 0.055; wf0, wf1 = -0.02, 0.05
    bx(u0, u1, y0, y0 + f, wf0, wf1, 'metal_green'); bx(u0, u1, y1 - f, y1, wf0, wf1, 'metal_green')
    bx(u0, u0 + f, y0, y1, wf0, wf1, 'metal_green'); bx(u1 - f, u1, y0, y1, wf0, wf1, 'metal_green')
    um = (u0 + u1) / 2; ym = y0 + (y1 - y0) * 0.55
    bx(um - 0.022, um + 0.022, y0, y1, wf0 + 0.01, wf1 - 0.005, 'metal_green')
    bx(u0, u1, ym - 0.022, ym + 0.022, wf0 + 0.01, wf1 - 0.005, 'metal_green')
    if sill:
        bx(u0 - 0.06, u1 + 0.06, y0 - 0.06, y0 + 0.005, depth / 2 - 0.02, depth / 2 + 0.06, 'concrete_dark', bev=0.01)
    # glass
    g0 = P(u0 + 0.01, y0 + 0.01, 0.015); g1 = P(u1 - 0.01, y1 - 0.01, 0.015)
    gm = 'glass_clear' if lit_style == 'glass' else 'glass_dark'
    corners = [P(u0 + 0.01, y0 + 0.01, 0.015), P(u1 - 0.01, y0 + 0.01, 0.015), P(u1 - 0.01, y1 - 0.01, 0.015), P(u0 + 0.01, y1 - 0.01, 0.015)]
    if lit_style == 'glass':
        K.quad(*corners, gm, nrm=n, two=True, tag=tag)
    if lit_style == 'card':
        import lib_mats as LM
        reg = card_lit if op.get('lit') else card_dark
        cc = [P(u0, y0, -0.06), P(u1, y0, -0.06), P(u1, y1, -0.06), P(u0, y1, -0.06)]
        # uv so the card reads correctly from outside
        uvs = LM.decal_uv(reg)
        g = K.G('root', 0.0, tag); I = [g.v(p) for p in cc]
        g.face(I, 'window_lit' if op.get('lit') else 'sign', uvs, nrm=n)


def door_frame(K, op, tag=None):
    ax, c, n = op['ax'], op['c'], op['n']; sgn = n[0] + n[2]
    u0, u1 = op['u'] - op['w'] / 2, op['u'] + op['w'] / 2
    def P(u, y, w): return (u, y, c + w * sgn) if ax == 'x' else (c + w * sgn, y, u)
    def bx(ua, ub, ya, yb, wa, wb, mat, bev=0.004):
        p0 = P(ua, ya, wa); p1 = P(ub, yb, wb); K.box(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], mat, bev=bev, tag=tag)
    bx(u0, u0 + 0.06, 0, 2.25, -TH / 2, TH / 2 + 0.02, 'metal_green'); bx(u1 - 0.06, u1, 0, 2.25, -TH / 2, TH / 2 + 0.02, 'metal_green')
    bx(u0, u1, 2.19, 2.25, -TH / 2, TH / 2 + 0.02, 'metal_green')
    # threshold step outside
    bx(u0 - 0.25, u1 + 0.25, 0, 0.14, TH / 2, TH / 2 + 0.38, 'concrete_dark', bev=0.015)
    # small canopy above (inside the roof overhang footprint)
    bx(u0 - 0.35, u1 + 0.35, 2.55, 2.65, TH / 2, TH / 2 + 0.3, 'concrete', bev=0.01)


def door_leaf(K, op, name, open_deg=0.0, hinge='left', mat='wood_door', inward=False):
    """Hinged leaf as part_<name>; pivot at the hinge axis bottom.  open_deg rotates it open (outward +)."""
    ax, c, n = op['ax'], op['c'], op['n']; sgn = n[0] + n[2]
    w = op['w'] - 0.12; u0 = op['u'] - op['w'] / 2 + 0.06
    hu = u0 if hinge == 'left' else u0 + w
    wpos = TH / 2 - 0.03 if not inward else -TH / 2 + 0.03
    piv = (hu, 0.0, c + wpos * sgn) if ax == 'x' else (c + wpos * sgn, 0.0, hu)
    K.part(name, piv)
    # build closed leaf along u, then rotate about Y at pivot
    du_ = 1 if hinge == 'left' else -1
    d = (du_, 0, 0) if ax == 'x' else (0, 0, du_)
    nn = n if not inward else vmul(n, -1)
    sg = 1 if (d[2] * nn[0] - d[0] * nn[2]) > 0 else -1
    a = math.radians(open_deg) * sg
    M = T(*piv) @ Ry(a) @ T(-piv[0], 0, -piv[2])
    def lb(ua, ub, ya, yb, wa, wb, mat_, bev=0.004):
        if ax == 'x': K.box(hu + du_ * ua, ya, c + (wpos + wa) * sgn, hu + du_ * ub, yb, c + (wpos + wb) * sgn, mat_, part=name, bev=bev, M=M)
        else: K.box(c + (wpos + wa) * sgn, ya, hu + du_ * ua, c + (wpos + wb) * sgn, yb, hu + du_ * ub, mat_, part=name, bev=bev, M=M)
    lb(0.0, w, 0.02, 2.17, -0.025, 0.025, mat, bev=0.006)
    lb(w - 0.14, w - 0.08, 1.0, 1.04, 0.025, 0.07, 'steel')         # handle
    lb(w - 0.13, w - 0.09, 0.98, 1.06, 0.025, 0.035, 'steel_dark')
    for yy in (0.25, 1.9):
        lb(0.0, 0.08, yy, yy + 0.12, 0.025, 0.035, 'steel_dark')    # hinges
    return name


def ceiling_lamp(K, x, y, z, name, mat='lamp_glass', tag='int'):
    """mod_tkwmap inLamp(): 0.9 x 0.06 x 0.24 emissive box hanging at the ceiling; light at y - 0.25."""
    K.box(x - 0.47, y - 0.07, z - 0.13, x + 0.47, y - 0.01, z + 0.13, 'metal_grey', bev=0.006, tag=tag, skip=('ny',))
    K.box(x - 0.45, y - 0.075, z - 0.11, x + 0.45, y - 0.06, z + 0.11, mat, bev=0.0, tag=tag)
    K.box(x - 0.47, y - 0.01, z - 0.13, x + 0.47, y, z + 0.13, 'metal_grey', tag=tag)
    K.anchor(name, (x, y - 0.25, z))


def bunk(K, x, z0, tag='int'):
    """Two-tier metal bunk, 1 x 2 m (x-0.5..x+0.5, z0..z0+2) — mod_tkwmap barracks bunks."""
    for a in (-1, 1):
        for bz in (0, 2):
            K.box(x + a * 0.48 - 0.03, 0, z0 + bz - 0.03, x + a * 0.48 + 0.03, 1.75, z0 + bz + 0.03, 'metal_green', bev=0.004, tag=tag)
    for yb in (0.35, 1.5):
        K.box(x - 0.5, yb, z0, x + 0.5, yb + 0.05, z0 + 2, 'metal_green', bev=0.004, tag=tag)          # frame
        K.box(x - 0.46, yb + 0.05, z0 + 0.03, x + 0.46, yb + 0.2, z0 + 1.97, 'canvas', bev=0.03, tag=tag)  # mattress
        K.box(x - 0.47, yb + 0.2, z0 + 0.5, x + 0.47, yb + 0.235, z0 + 1.6, 'olive_dark', bev=0.012, tag=tag)  # folded blanket
        K.box(x - 0.3, yb + 0.2, z0 + 1.65, x + 0.3, yb + 0.29, z0 + 1.93, 'white_paint', bev=0.035, tag=tag)  # pillow
    for bz in (0.0, 2.0):
        K.box(x - 0.48, 1.75 - 0.05, z0 + bz - 0.02, x + 0.48, 1.75, z0 + bz + 0.02, 'metal_green', bev=0.003, tag=tag)


def table(K, x0, z0, x1, z1, h, mat='wood_dark', tag='int'):
    K.box(x0, h - 0.04, z0, x1, h, z1, mat, bev=0.008, tag=tag)
    K.box(x0 + 0.05, h - 0.12, z0 + 0.05, x1 - 0.05, h - 0.04, z1 - 0.05, mat, bev=0.004, tag=tag, skip=('py',))
    for xx in (x0 + 0.06, x1 - 0.12):
        for zz in (z0 + 0.06, z1 - 0.12):
            K.box(xx, 0, zz, xx + 0.06, h - 0.04, zz + 0.06, mat, bev=0.004, tag=tag)


def bench(K, x0, z0, x1, z1, h=0.45, mat='wood_dark', tag='int'):
    K.box(x0, h - 0.04, z0, x1, h, z1, mat, bev=0.006, tag=tag)
    for xx in (x0 + 0.08, x1 - 0.12):
        K.box(xx, 0, z0 + 0.04, xx + 0.04, h - 0.04, z1 - 0.04, mat, bev=0.004, tag=tag)


def cabinet(K, x0, z0, x1, z1, h, mat='metal_grey', drawers=4, face='px', tag='int'):
    """Filing cabinet / locker with drawer lines + handles on the given face."""
    K.box(x0, 0, z0, x1, h, z1, mat, bev=0.008, tag=tag)
    for k in range(drawers):
        y = h * (k + 0.5) / drawers
        if face == 'px': K.box(x1, y - 0.01, (z0 + z1) / 2 - 0.08, x1 + 0.025, y + 0.02, (z0 + z1) / 2 + 0.08, 'steel', bev=0.003, tag=tag)
        elif face == 'nx': K.box(x0 - 0.025, y - 0.01, (z0 + z1) / 2 - 0.08, x0, y + 0.02, (z0 + z1) / 2 + 0.08, 'steel', bev=0.003, tag=tag)
        elif face == 'pz': K.box((x0 + x1) / 2 - 0.08, y - 0.01, z1, (x0 + x1) / 2 + 0.08, y + 0.02, z1 + 0.025, 'steel', bev=0.003, tag=tag)
        else: K.box((x0 + x1) / 2 - 0.08, y - 0.01, z0 - 0.025, (x0 + x1) / 2 + 0.08, y + 0.02, z0, 'steel', bev=0.003, tag=tag)
        yl = h * (k + 1) / drawers
        if k < drawers - 1:
            if face in ('px', 'nx'):
                xx = x1 if face == 'px' else x0 - 0.004
                K.box(xx, yl - 0.004, z0 + 0.02, xx + 0.004, yl + 0.004, z1 - 0.02, 'steel_dark', tag=tag)
            else:
                zz = z1 if face == 'pz' else z0 - 0.004
                K.box(x0 + 0.02, yl - 0.004, zz, x1 - 0.02, yl + 0.004, zz + 0.004, 'steel_dark', tag=tag)


def chair(K, x, z, yaw=0.0, mat='black', tag='int', h=1.1):
    M = T(x, 0, z) @ Ry(yaw)
    K.box(-0.25, 0.44, -0.25, 0.25, 0.5, 0.25, mat, bev=0.02, tag=tag, M=M)
    K.box(-0.25, 0.5, 0.2, 0.25, h, 0.26, mat, bev=0.02, tag=tag, M=M)
    for a in (-1, 1):
        for b in (-1, 1):
            K.box(a * 0.21 - 0.02, 0, b * 0.21 - 0.02, a * 0.21 + 0.02, 0.44, b * 0.21 + 0.02, 'steel_dark', bev=0.003, tag=tag, M=M)


def intel_paper(K, name, p, yaw, kind, colour_region='roster'):
    """Pick-up item (part_intel_<k>, hidden by the importer when taken).  p = today's base position."""
    K.part(name, (p[0], p[1], p[2]))
    M = T(p[0], p[1], p[2]) @ Ry(yaw)
    import lib_mats as LM
    # sheet / folder as a thin box with the decal region on top
    g = K.G(name, 0.0, None)
    K.box(-0.2, 0.0, -0.15, 0.2, 0.012, 0.15, 'white_paint', part=name, bev=0.0, M=M)
    top = [mp(M, q) for q in ((-0.19, 0.0125, 0.14), (0.19, 0.0125, 0.14), (0.19, 0.0125, -0.14), (-0.19, 0.0125, -0.14))]
    I = [g.v(q) for q in top]; g.face(I, 'sign', LM.decal_uv(colour_region), nrm=(0, 1, 0))
    if kind == 'map':
        K.cyl(mp(M, (-0.05, 0.05, -0.3)), mp(M, (-0.05, 0.05, 0.3)), 0.045, 'white_paint', n=10, part=name)
    if kind == 'device':
        K.box(-0.15, 0.03, -0.1, 0.15, 0.08, 0.1, 'steel_dark', part=name, bev=0.006, M=M)
    if kind == 'folder':
        K.box(0.05, 0.012, -0.12, 0.18, 0.08, 0.12, 'red_paint', part=name, bev=0.005, M=M)
    K.anchor(name, (p[0], p[1] + 0.05, p[2]))

# casings.py — fired cartridge cases + M13 belt link for the casing-ejection sim (QUALITY.md §8, P04b; code = P11b).
# games: tkw skw
# budget: 2000 0.08
# maps: 256
# One kit, one shared 256² texture set (base / ORM / normal). Every node is a moving part: EMPTY at the part's centre of mass
# with an identity mesh child '<node>_mesh' (so the sim takes '<node>_mesh' geometry as-is: origin = centre, axis = local +Z).
#   case_556     5.56x45 brass (K2 / K2C1 / M16 / K1 / AUG)          long axis +Z, mouth at +Z, head (primer) at -Z
#   case_762x39  7.62x39 lacquered steel, green-grey (AKM)
#   case_9mm     9x19 brass (K5 / K7)
#   case_762x51  7.62x51 brass (K14, M134)
#   link_m134    M13 disintegrating belt link (phosphated steel): its cartridge axis = +Z, the big loop around the origin,
#                the two small loops (next round) offset +Y by the belt pitch
# Fired look: powder soot at the mouth (and down the neck), extractor scratch on the rim, firing-pin dent in the primer,
# invented headstamps (engraved), tarnish / handling marks, lacquer chipped on the steel case's rim. <= 400 tris each.
# Real dimensions (end-of-line comments in mm). The guns' pt_ej empties name the case node in their extras ('case').
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skw3 as K
import k2 as RZ
from skw3 import PI

g = K.Kit('casings', detail=1.0)
g.define('brass', 'brass', c=(.6, .4, .15), r=.3, m=1.0, wc=(.85, .66, .36), wr=.2, wm=1.0, wa=.35, g=.35, mb=.03, kind='brushed',
         tint=(.42, .26, .1), sc=.45, oil=.3, dust=.12, var=.1, isl=.06)
g.define('lacq', 'paint_blk', c=(.105, .115, .08), r=.4, m=0.0, wc=(.36, .36, .35), wr=.3, wm=1.0, wa=.75, g=.45, mb=.04, kind='',
         pc=(.16, .16, .14), pr=.35, sc=.5, dust=.15, var=.12)
g.define('primer', 'steel', c=(.55, .52, .48), r=.28, m=1.0, wc=(.7, .68, .64), wr=.2, wm=1.0, wa=.3, g=.5, kind='', sc=.2, dust=.05)
g.define('primer_cu', 'steel', c=(.5, .24, .12), r=.32, m=1.0, wc=(.62, .36, .2), wr=.22, wm=1.0, wa=.3, g=.5, kind='', sc=.2, dust=.05)
g.define('link', 'parker', c=(.05, .05, .048), r=.55, m=0.0, wc=(.46, .46, .47), wr=.28, wm=1.0, wa=.8, g=.6, mb=.1, kind='blast', dust=.2)

SEG = 11        # 11 sides: smooth at the sizes a casing is ever seen, keeps every case under 400 triangles


def case(node, x, L, rim_r, rim_t, groove_r, base_r, rp, mat, pmat, shoulder=None, neck_r=None, mouth_r=None):
    """bottleneck (shoulder=(z_sh, r_sh, z_neck)) or straight (mouth_r) case, head at z=0 before centring; returns z of the mouth"""
    zc = L * .44                                     # centre of mass sits a little toward the heavy head
    def Z(z): return z - zc
    g.pivot(node, (x, 0, 0))
    pr = g.lathe(node + '_primer', [(Z(.00038), .00055), (Z(0), .00125), (Z(0), rp), (Z(.00022), rp)], pmat, segs=SEG, c=(x, 0), node=node, bevel=0, cap=True)
    nr = neck_r if neck_r else mouth_r
    prof = [(Z(.00022), rp), (Z(0), rp + .00028), (Z(0), rim_r - .00028), (Z(.00028), rim_r), (Z(rim_t - .00018), rim_r),
            (Z(rim_t + .00028), groove_r), (Z(rim_t + .0011), groove_r), (Z(rim_t + .0017), base_r - .0001)]
    if shoulder:
        zs, rs, zn = shoulder
        prof += [(Z(zs), rs), (Z(zn), nr)]
    prof += [(Z(L - .00018), nr), (Z(L), nr - .00016), (Z(L), nr - .00034), (Z(L - .0045), nr - .00034), (Z(L - .0062), .0009)]
    body = g.lathe(node, prof, mat, segs=SEG, c=(x, 0), node=node, bevel=0, cap=False)   # open: the primer closes the head, the neck end is deep inside
    for ob in (pr, body): ob.data.auto_smooth_angle = math.radians(44)   # 11 sides = 32.7 deg per facet: smooth round, rim / groove steps stay crisp
    return Z(L), zc


def arcband(name, node, cx, cy, r0, t, z0, z1, a0, a1, n, mat):
    """sheet-steel band bent round the Z axis through (cx, cy): inner radius r0, thickness t, from z0 to z1, angles a0..a1 (deg)"""
    vs, fs = [], []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        for (r, z) in ((r0, z0), (r0 + t, z0), (r0 + t, z1), (r0, z1)):
            vs.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    for i in range(n):
        b, c = 4 * i, 4 * i + 4
        for k in range(4):
            k2 = (k + 1) % 4
            fs.append((b + k, b + k2, c + k2, c + k))
    fs.append((3, 2, 1, 0)); fs.append((4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3))
    return g.mesh(name, vs, fs, mat, node=node, smooth=True)


# ======================================================================= cases (x = layout only; each node's mesh is centred on its EMPTY)
X556, X39, X9, X51, XL = .036, .014, -.006, -.026, -.05
m556, c556 = case('case_556', X556, .0447, .0048, .00114, .004215, .00479, .00222, 'brass', 'primer',      # 44.70 long · rim 9.60 · rim 1.14 thick · groove 8.43 · head 9.58
                  shoulder=(.03652, .0045, .03955), neck_r=.003215)                                        # shoulder 9.00 at 36.52 · neck from 39.55 · neck 6.43
m39, c39 = case('case_762x39', X39, .0387, .005675, .0015, .0048, .005665, .00267, 'lacq', 'primer_cu',    # 38.70 · rim 11.35 · 1.50 · groove 9.60 · head 11.33
                shoulder=(.0305, .005035, .0330), neck_r=.0043)                                           # shoulder 10.07 at 30.50 (steep body taper) · neck 8.60
m9, c9 = case('case_9mm', X9, .01915, .00498, .00127, .004395, .004965, .00222, 'brass', 'primer',         # 19.15 · rim 9.96 · 1.27 · groove 8.79 · head 9.93
              mouth_r=.004825)                                                                            # straight taper to the 9.65 mouth
m51, c51 = case('case_762x51', X51, .05118, .006005, .00127, .005195, .00598, .00267, 'brass', 'primer',   # 51.18 · rim 12.01 · 1.27 · groove 10.39 · head 11.96
                shoulder=(.03962, .005765, .04348), neck_r=.004385)                                       # shoulder 11.53 at 39.62 · neck from 43.48 · neck 8.77

# ======================================================================= M13 link (7.62x51 belt): big loop holds round n, two small loops hold round n+1
PITCH = .0127       # belt pitch 12.7 (centre to centre of neighbouring rounds)
g.pivot('link_m134', (XL, 0, 0))
arcband('link_loop', 'link_m134', XL, 0, .0061, .0006, -.0048, .0048, -58, 238, 14, 'link')                    # main loop 9.6 wide round the case body (r 6.1)
for (z0, z1) in ((-.0112, -.0072), (.0072, .0112)):
    arcband('link_clip', 'link_m134', XL, PITCH, .0059, .0006, z0, z1, 122, 418, 12, 'link')                  # two clip loops 4.0 wide, open on the far side
for s in (-1, 1):
    g.box('link_bridge', (XL, PITCH * .5, s * .0068), (.0012, PITCH * .5 - .0045, .0021), 'link', node='link_m134', bevel=0)   # webs joining the loops
g.box('link_finger', (XL - .0008, .0045, .0105), (.0011, .0003, .0062), 'link', node='link_m134', rx=-18, bevel=0)                 # spring finger reaching forward to the case shoulder
g.box('link_finger_tip', (XL - .0008, .0026, .0164), (.0013, .0004, .0009), 'link', node='link_m134', rx=-50, bevel=0)

# ======================================================================= markings + fired look (RZ layer from k2.py)
RZ.setup(g, closeups=[dict(eye=(.03, .02, -.07), at=(.012, 0, -.02), fov=34, w=640, h=480),
                      dict(eye=(.06, .045, .06), at=(.004, 0, .005), fov=36, w=640, h=480)], dust=.6, grime=.8)
for (x, zm, zh, rr, sl, top, bot, mt) in ((X556, m556, -c556, .0048, .0055, 'KA 87', '5.56', 'brass'), (X39, m39, -c39, .0057, .005, '71', '27', 'lacq'),
                                          (X9, m9, -c9, .005, .0015, 'KA 91', '9MM', 'brass'), (X51, m51, -c51, .006, .006, 'KA 85', '7.62', 'brass')):
    RZ.carbon((x, 0, zm + .0005), (x, 0, zm - sl), rr * (1.25 if sl > .003 else .8), 1.0)                     # powder soot blown back over the mouth / neck
    RZ.decal(top, (x, rr * .62, zh), (0, 0, -1), (0, 1, 0), rr * .22, 'engrave', mats=[mt], font='sans', band=.0006, depth=1.3)   # headstamp (invented)
    RZ.decal(bot, (x, -rr * .62, zh), (0, 0, -1), (0, 1, 0), rr * .22, 'engrave', mats=[mt], font='sans', band=.0006, depth=1.3)
    RZ.decal('—', (x - rr, 0, zh + .0006), (-1, 0, 0), (0, 0, 1), .0009, 'engrave', mats=[mt], font='sans', band=.0008, depth=1.6)  # extractor scratch on the rim
    RZ.polish((x, 0, zh + .004), (x, 0, zm - .008), rr * 1.1, .35)                                            # chamber / magazine rub along the body

g.finish()
K.run(g, bake_kw=dict(edge_r=.00025, cav_d=.0008, ao_d=.005))

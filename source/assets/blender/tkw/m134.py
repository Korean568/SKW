# m134.py — HERO: M134 7.62 mm minigun on the heli_808 door mount (first-person gun of the TKW heli sortie).
# games: tkw
# budget: 45000 0.75
# maps: 2k
# Replaces mod_tkwair.js 'tka_g' (housing, origin = mount axis, +Z = muzzle side) and 'tka_gb' (6-barrel cluster).
# Drawn today as draw('tka_g', frame(piv, dw, hu)) and draw('tka_gb', GM * trs([0,0,.1], 0, 0, ga)):
#   origin = the mount (yaw/pitch) axis = heli PIV; 'barrels' EMPTY at [0,0,.1] rolls about +Z (identity child barrels_mesh).
# Code constants: muzzle = piv + dw*.74 -> pt_mz [0,0,.74]; gunner eye = piv - dw*.66 + up*.36 -> pt_eye [0,.36,-.66].
# Spade grips at z -.34, x +-.1 (pt_grip_l / pt_grip_r for the gunner's hands), feed chute toward [.2,-.3,-.16] (pt_feed).
# Frame: +X = gun's left (engine convention), +Y up, +Z muzzle. Fully procedural on lib/skw3.py.
import os, sys, math, re
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import skw3 as K
from skw3 import fillet, rrect, PI
import mathutils

g = K.Kit('m134')
g.define('housing', 'parkerized', c=(.045, .047, .045), wa=1.15, g=.95)                 # more handling wear + oily grime (QUALITY §3)
g.define('barrel', 'parkerized', c=(.05, .05, .052), r=.5)
g.define('barrel_hot', 'blued', c=(.03, .03, .038), r=.38, g=.8)                 # muzzle third: heat-blued, sooty
g.define('drive', 'paint_blk')
g.define('chute', 'olive', c=(.07, .075, .045))
g.define('trig', 'paint_red')

# ---------- receiver housing (rounded side profile across X) ----------
g.lathe('housing', [(-.262, .0), (-.262, .06), (-.256, .074), (-.246, .079), (.064, .079), (.072, .076)], 'housing', segs=56, bevel=.0012)   # cylindrical rotor housing (M134D: ~160 mm dia)
g.box('rearplate', (0, .0, -.268), (.082, .08, .008), 'housing', bevel=.002)          # rear plate carrying the spade-grip frame
for k in range(4):                                                    # housing reinforcement rings
    g.lathe('hring%d' % k, [(-.22 + k * .085, .0805), (-.208 + k * .085, .0805)], 'housing', segs=56, bevel=.0006)
g.box('gcu', (-.045, .07, -.13), (.03, .03, .06), 'housing', bevel=.003)             # gun-control unit box on the upper right
for s in (1, -1):                                                     # side cover plates + screws
    g.box('cover%d' % s, (s * .07, 0, -.1), (.012, .052, .12), 'housing', bevel=.0015)
    for (y, z) in ((.04, -.2), (-.04, -.2), (.04, .0), (-.04, .0)):
        g.screw('scr%d%d%d' % (s, int(y * 100), int(z * 100)), (s * .082, y, z), (s, 0, 0), .004, 'steel')
g.lathe('nose', [(.07, .074), (.085, .074), (.09, .07), (.15, .066), (.16, .06)], 'housing', segs=48, bevel=.0012)
g.lathe('bearing', [(.16, .062), (.175, .062)], 'steel', segs=48, bevel=.0008)
# drive motor on the right side (-X), clamp bands
g.lathe('motor', [(-.25, .034), (-.245, .04), (-.085, .04), (-.08, .034)], 'drive', segs=24, c=(-.105, .03), bevel=.001)
for z in (-.22, -.12):
    g.lathe('band%d' % int(-z * 100), [(z, .043), (z + .012, .043)], 'steel', segs=24, c=(-.105, .03), bevel=.0006)
g.cyl('motorcable', (-.105, .07, -.24), (-.06, .095, -.3), .008, 'rubber', segs=8)
# delinking feeder on the left (+X) + flexible chute stub (code chute [.09,-.02,-.1] -> [.2,-.3,-.16])
g.box('feeder', (.1, -.01, -.08), (.028, .045, .075), 'housing', bevel=.003)
g.box('feedlip', (.13, -.045, -.08), (.008, .012, .06), 'steel', bevel=.001)
pts = [(.12 + .08 * t, -.05 - .25 * t, -.1 - .06 * t) for t in [k / 7 for k in range(8)]]   # code chute [.09,-.02,-.1] -> [.2,-.3,-.16]
pts = [(x, y - .025 * math.sin(math.pi * k / 7), z) for k, (x, y, z) in enumerate(pts)]                    # sag between the ends
g.tube('chute', pts, .03, 'chute', res=12, smooth_path=True)          # flexible feed chute (round-cornered links)
for i in range(1, len(pts) - 1):                                      # link joint flanges along the path
    a, b = pts[i - 1], pts[i + 1]; d = [(b[k] - a[k]) for k in range(3)]; L = math.sqrt(sum(v * v for v in d)); d = [v / L for v in d]
    c = pts[i]
    g.cyl('chring%d' % i, tuple(c[k] - d[k] * .006 for k in range(3)), tuple(c[k] + d[k] * .006 for k in range(3)), .034, 'steel', segs=12, bevel=.001)
# ---------- spade grips + cross bar + side rails ----------
g.box('xbar', (0, .035, -.315), (.115, .015, .045), 'housing', bevel=.003)
for s in (1, -1):
    g.box('rail%d' % s, (s * .07, .02, -.3), (.008, .02, .04), 'housing', bevel=.0015)
    g.lathe('grip%d' % s, [(-.06, .02), (-.055, .023), (.08, .021), (.1, .019)], 'grip', segs=16,
            c=(0, 0), bevel=.0006)
    # lathe() revolves along Z: re-orient the grip vertically below the bar (y -.06..1 at x +-.1, z -.34)
    ob = g.objs[-1][0]
    ob.data.transform(mathutils.Matrix.Translation(K.g2b((s * .1, 0, -.34))) @ mathutils.Matrix.Rotation(-PI / 2, 4, 'X'))
    g.cyl('gcap%d' % s, (s * .1, .1, -.34), (s * .1, .108, -.34), .016, 'housing', segs=14)
    g.cyl('trig%d' % s, (s * .088, .085, -.33), (s * .078, .085, -.33), .009, 'trig', segs=12)   # thumb triggers (inner face)
g.box('safety', (0, .058, -.32), (.012, .008, .01), 'trig', bevel=.001)
# ---------- top: sight post + ring sight, carry handle ----------
g.box('sbase', (0, .086, -.13), (.03, .008, .06), 'housing', bevel=.0015)
g.box('rearpost', (0, .13, -.19), (.006, .022, .006), 'steel', bevel=.0008)
g.ring('ringsight', (0, .162, -.19), 'z', .022, .0022, 'steel', segs=20, rsegs=6)
g.box('frontpost', (0, .125, .12), (.003, .018, .004), 'steel', bevel=.0005)
g.cyl('fpbase', (0, .07, .12), (0, .11, .12), .007, 'steel', segs=10)
# ---------- mount: trunnion pins + yoke + pintle stub (sits on the heli_808 pintle pin, top at -.19) ----------
for s in (1, -1):
    g.cyl('trun%d' % s, (s * .074, 0, 0), (s * .1, 0, 0), .018, 'steel', segs=16)
    g.box('yoke%d' % s, (s * .104, -.045, 0), (.006, .055, .03), 'housing', bevel=.0015)
g.box('yokebase', (0, -.105, 0), (.11, .008, .03), 'housing', bevel=.0015)
g.cyl('pintle', (0, -.11, 0), (0, -.19, 0), .028, 'steel', segs=16, r1=.024)
g.box('adapter', (0, -.085, -.065), (.03, .016, .08), 'housing', bevel=.002)
# ---------- barrel cluster (node 'barrels', pivot [0,0,.1]; geometry in the gun frame, z .1 .. .72) ----------
B = dict(node='barrels')
g.pivot('barrels', (0, 0, .1))
for i in range(6):
    a = i / 6 * 2 * PI; x, y = math.cos(a) * .038, math.sin(a) * .038
    g.lathe('bar%d' % i, [(.08, .0115), (.5, .0115), (.505, .0105), (.52, .0105)], 'barrel', segs=20, c=(x, y), bevel=.0004, cap=True, **B)
    g.lathe('barh%d' % i, [(.52, .0105), (.72, .0105)], 'barrel_hot', segs=20, c=(x, y), bevel=.0004, cap=True, **B)
    g.cyl('bore%d' % i, (x, y, .719), (x, y, .7215), .0045, 'blackened', segs=12, **B)
    g.lathe('crown%d' % i, [(.705, .0118), (.712, .0122), (.719, .0118)], 'barrel', segs=20, c=(x, y), bevel=.0003, **B)   # muzzle crown ring
    for zz in (.2, .3): g.lathe('bfl%d%d' % (i, int(zz * 10)), [(zz, .0122), (zz + .012, .0122)], 'barrel', segs=20, c=(x, y), bevel=.0003, **B)   # barrel locking lugs
g.lathe('hub', [(.075, .06), (.085, .062), (.14, .062), (.15, .05)], 'housing', segs=48, bevel=.0012, **B)
g.lathe('clamp1', [(.375, .056), (.41, .056)], 'housing', segs=48, bevel=.0012, **B)
g.lathe('clamp2', [(.68, .053), (.705, .053)], 'housing', segs=48, bevel=.001, **B)
for i in range(6):                                                    # clamp bolts
    a = (i + .5) / 6 * 2 * PI
    g.screw('cb%d' % i, (math.cos(a) * .056, math.sin(a) * .056, .392), (math.cos(a), math.sin(a), 0), .004, 'steel', **B)

# ---------- secondary detail (QUALITY.md §1): connectors, gear cover, ejection chute, data plate, latches, screws ----------
g.lathe('gearcov', [(-.29, .0), (-.288, .03), (-.275, .046), (-.255, .05)], 'housing', segs=40, c=(-.105, .03), bevel=.0008)   # motor gear cover
for k in range(6):
    a = k / 6 * 2 * PI
    g.screw('gcs%d' % k, (-.105 + math.cos(a) * .036, .03 + math.sin(a) * .036, -.29), (0, 0, -1), .0035, 'steel')
for j, (cy, cz) in enumerate(((.05, -.27), (.06, -.215))):            # MIL connector plugs on the control box (knurled shells)
    g.cyl('conn%d' % j, (-.074, cy, cz), (-.1, cy, cz), .011, 'steel', segs=20)
    g.cyl('connk%d' % j, (-.1, cy, cz), (-.118, cy, cz), .013, 'blackened', segs=24)
    g.cyl('conncab%d' % j, (-.118, cy, cz), (-.14, cy - .01, cz - .03), .007, 'rubber', segs=10)
g.box('ejport', (-.02, -.085, -.03), (.03, .016, .05), 'housing', bevel=.002)          # spent-case ejection chute (down)
g.box('ejmouth', (-.02, -.103, -.03), (.024, .004, .042), 'blackened', bevel=.0008)
g.box('dataplate', (.0832, .028, -.16), (.0012, .022, .04), 'steel', bevel=.0005)     # data plate on the left cover
for (y, z) in ((.045, -.195), (.011, -.195), (.045, -.125), (.011, -.125)):
    g.screw('dps%d%d' % (int(y * 1000), int(-z * 1000)), (.0845, y, z), (1, 0, 0), .0018, 'steel')
for s_ in (1, -1):                                                    # cover latches
    g.box('latch%d' % s_, (s_ * .07, -.045, -.04), (.004, .008, .018), 'steel', bevel=.001)
    g.cyl('latchp%d' % s_, (s_ * .074, -.045, -.055), (s_ * .074, -.045, -.025), .003, 'steel', segs=8)
for k in range(10):                                                   # screw row along the top seam
    g.screw('tops%d' % k, (.03 * (1 if k % 2 else -1), .0745, -.23 + k * .03), (0, 1, .0), .0028, 'steel')
for s_ in (1, -1):                                                    # spade-grip frames + trigger guards
    g.cyl('gframe%d' % s_, (s_ * .1, .02, -.315), (s_ * .1, -.07, -.34), .007, 'housing', segs=10)
    g.ring('tguard%d' % s_, (s_ * .093, .085, -.33), 'x', .016, .0022, 'housing', segs=16, rsegs=6)
g.box('safetyplate', (0, .052, -.32), (.022, .003, .014), 'paint_blk', bevel=.0006)

g.anchor('mz', (0, 0, .74))
g.anchor('eye', (0, .36, -.66))
g.anchor('grip_l', (.1, .02, -.34))
g.anchor('grip_r', (-.1, .02, -.34))
g.anchor('feed', (.2, -.3, -.16))
# QUALITY §8 casing ejection: spent 7.62x51 cases drop straight down out of the ejection chute under the receiver (slightly
# forward with the bolt-head cam path); the delinking feeder strips the M13 links and throws them down-left beside the chute.
# EMPTY local +Z = ejection direction (engine frame); extras: dir, case (node in common/casings.glb), v (m/s), spin (rad/s), rate.
EJ = {'pt_ej': dict(p=(-.02, -.108, -.03), dir=(0, -1, .12), case='case_762x51', v=2.5, spin=18, rate=50),
      'pt_ej_link': dict(p=(.11, -.06, -.02), dir=(.45, -1, .05), case='link_m134', v=1.8, spin=10, rate=50)}
for nm, e in EJ.items(): g.empty(nm, e['p'])
_empties0 = K.empties


def _empties_dir(kit):
    objs = _empties0(kit)
    for e in objs:
        ex = EJ.get(e.name)
        if not ex: continue
        dv = mathutils.Vector(ex['dir']).normalized()
        e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = mathutils.Vector(K.g2b(tuple(dv))).to_track_quat('-Y', 'Z')   # Blender -Y = engine +Z
        e['dir'] = [round(c, 4) for c in dv]; e['case'] = ex['case']; e['v'] = ex['v']; e['spin'] = ex['spin']; e['rate'] = ex['rate']
    return objs


K.empties = _empties_dir


def _export_nt(kit, path, skins=False, anim=False):                  # skw3.export minus TANGENT (three derives the frame; A1 cap 4.0 MB)
    import bpy
    for im in bpy.data.images:                                        # ORM soften: down to half and back up (AO / roughness / metal are low-frequency; A1 cap 4.0 MB)
        if re.search(r'_orm(\.|$)', im.name.lower()) and im.size[0] >= 2048:      # not '_normal'
            w_, h_ = im.size[0], im.size[1]; im.scale(w_ // 2, h_ // 2); im.scale(w_, h_)
            if im.filepath_raw: im.save()
    for o in kit.scene.objects: o.select_set(False)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=False, export_apply=True, export_yup=True,
                              export_tangents=False, export_image_format='AUTO', export_cameras=False, export_lights=False,
                              export_extras=True, export_animations=False)
    return path


K.export = _export_nt
_turntable0 = K.turntable


def _turntable_cu(kit, prefix, **kw):                                 # 4 studio views + a close-up of the receiver / feeder / case chute
    out = _turntable0(kit, prefix, **kw)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import heli_808 as AK

    class _A: pass
    a = _A(); a.kit = kit
    out.append(AK.shot(a, prefix + '_cu.png', (.42, .16, .34), (.0, -.03, -.08), 38, size=(640, 360), spp=64, sun=(40, 150)))
    return out


K.turntable = _turntable_cu
g.finish()
K.run(g, bake_kw=dict(edge_r=.0015, cav_d=.006, ao_d=.06, orm_soften=3))

# games: tkw skw
# budget: 80000 0.60
# maps: 1k
# char_rok — ROK soldier body (PEOPLE3.md §1–2): black counter-terror combat uniform as in the game (charcoal shirt with
# shoulder straps, grey flag patch on the right sleeve, unit patch on the left, cargo trousers, black tactical gloves,
# black combat boots), skinned to the 18-bone rig. Nodes: body · body_lod1 · arms_fp · kneepads · holster.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import char_lib as C

SUIT = (.042, .044, .05)  # mod_pmat3 rok cloth (charcoal)
RECIPES = [
    dict(name='skin', out='skin_body', kind='skin', col=(.5, .36, .28), rough=.55),
    dict(name='shirt', out='cloth_rok', kind='cloth', col=SUIT, rough=.82, var=.3, fold=1.0, dirt=.25, dust=.18,
         bends=[(1.13, .05, .13, .9, .02), (1.37, .04, .13, .5, .03), (.99, .03, 0, .6, .018)],
         seams=[('y', 1.395), ('ang', .172, 0, 90, .9, 1.42), ('ang', -.172, 0, -90, .9, 1.42), ('ang', 0, 0, 90, .95, 1.4), ('ang', 0, 0, -90, .95, 1.4), ('y', .905, .12)],
         dirt_spots=[(1.12, .05)],
         pockets=[dict(c=(.085, 1.31, .05), hs=(.05, .055), flap=.022), dict(c=(-.085, 1.31, .05), hs=(.05, .055), flap=.022)],
         decals=[dict(shape='rect', c=(-.215, 1.3, 0), hs=(.026, .02), axis='x', col=(.075, .076, .078), raise_=0),
                 dict(shape='circle', c=(-.215, 1.3, 0), hs=(.0075, 0), axis='x', col=(.15, .15, .15)),
                 dict(shape='rect', c=(.215, 1.3, 0), hs=(.022, .026), axis='x', col=(.07, .07, .072)),
                 dict(shape='rect', c=(.215, 1.302, 0), hs=(.003, .015), axis='x', col=(.17, .17, .16))]),
    dict(name='trousers', out='cloth_rok', kind='cloth', col=(.038, .04, .046), rough=.84, var=.3, fold=1.3, dirt=.55, dust=.22,
         bends=[(.5, .06, 0, 1.0, .024), (.26, .05, 0, 1.2, .02), (.86, .03, 0, .5, .02)],
         seams=[('ang', .09, 0, 90, .2, 1.0), ('ang', -.09, 0, -90, .2, 1.0), ('ang', .09, 0, -90, .2, .85), ('ang', -.09, 0, 90, .2, .85), ('y', 1.0)],
         dirt_spots=[(.5, .06)],
         pockets=[dict(c=(.19, .64, 0), hs=(.058, .078), axis='x', flap=.028), dict(c=(-.19, .64, 0), hs=(.058, .078), axis='x', flap=.028),
                  dict(c=(.085, .88, -.05), hs=(.05, .05), zs=-1, flap=.02), dict(c=(-.085, .88, -.05), hs=(.05, .05), zs=-1, flap=.02),
                  dict(c=(.09, .5, .05), hs=(.055, .08), flap=0), dict(c=(-.09, .5, .05), hs=(.055, .08), flap=0)]),
    dict(name='boots', out='leather_boots_gloves', kind='leather', col=(.018, .018, .02), rough=.42, wear=.12, mud=.3, dust=.08, creases=[(.13, .02, .8)],
         laces=(.09, .07, .2), sole=.028),
    dict(name='gloves', out='leather_boots_gloves', kind='leather', col=(.03, .03, .033), rough=.5, wear=.25, mud=0, dust=.1),
    dict(name='web', out='cloth_rok', kind='web', col=(.03, .031, .034), rough=.72),
    dict(name='metal', out='cloth_rok', kind='metal', col=(.25, .25, .26), rough=.4, metal=1.0),
    dict(name='pads', out='rubber_pads', kind='rubber', col=(.028, .028, .03), rough=.7),
]
M = {r['name']: i for i, r in enumerate(RECIPES)}


def build():
    b = C.base_body()
    P, F, N, W = b['P'], b['F'], b['N'], b['W']
    R = C.regions(b)
    c = R['c']
    y = c[:, 1]
    foot = (y < .115) & ~R['arm'] & ~R['hand']
    shirt = ~R['neckhole'] & ~R['hand'] & ~foot & (y > .93) & ~(R['leg'] & (y < .98))
    trous = ~R['head'] & ~foot & (y < 1.04) & R['leg']
    ss = C.smoothstep
    arm = lambda Wv: Wv[:, [5, 6, 7, 8, 9, 10]].sum(1)
    # combat shirt ≈ size L on a 1.75 m / 70 kg man: 2–3 cm ease on the torso, 1.5–2 cm on the sleeves, bloused above the belt
    sh_off = lambda X, Wv: (.012 + .003 * ss(1.1, 1.35, X[:, 1]) + .01 * C.gauss(X[:, 1], 1.06, .035)) * (1 - arm(Wv)) + (.009 + .003 * C.gauss(X[:, 1], 1.13, .05) - .006 * ss(.99, .93, X[:, 1])) * arm(Wv)
    sh_min = lambda X, Wv: (.008 + .002 * ss(1.05, 1.3, X[:, 1]) + .006 * C.gauss(X[:, 1], 1.065, .03)) * (1 - arm(Wv)) + (.006 + .002 * C.gauss(X[:, 1], 1.13, .05) - .004 * ss(.99, .93, X[:, 1])) * arm(Wv)  # tension smoothing settles on these
    # cargo trousers: roomy seat and thighs, tapered knee, bloused over the boot tops (y .17–.27)
    tk = lambda X, o: o * (1 - ss(.28, .243, X[:, 1])) + .004 * ss(.28, .243, X[:, 1])  # C1: bloused above the boot top (.235), diving into the shaft just above its rim
    tr_off = lambda X, Wv: tk(X, .021 + .011 * C.gauss(X[:, 1], .74, .18) + .009 * C.gauss(X[:, 1], .5, .07) + .014 * C.gauss(X[:, 1], .3, .04))  # roomier (not tights)
    tr_min = lambda X, Wv: tk(X, .014 + .009 * C.gauss(X[:, 1], .74, .16) + .006 * C.gauss(X[:, 1], .5, .07) + .012 * C.gauss(X[:, 1], .3, .04))
    parts = []
    p, svid, SX = C.shell(P, N, F, shirt, sh_off, W, smooth=45, min_off=sh_min, mat=M['shirt'], name='shirt', proxy=40); parts += p
    sv, sf = C.submesh(F, shirt)
    Ws = W[sv]
    SX = C.drape_garment(SX, sf, Ws, [([0, 1, 2, 3], .95, 1.43, 0, .15), ([5, 6, 7], .88, 1.4, 1, .09), ([8, 9, 10], .88, 1.4, -1, .09)])
    SN = C.vnormals(SX, sf)
    elbow_in = lambda X: ss(.12, .16, np.abs(X[:, 0])) * ss(-.01, .03, X[:, 2])
    # C1: folds come from char_cloth (fold field: geometry + baked normal map)
    parts[0] = C.Part(SX, parts[0].F, parts[0].W, M['shirt'], 'shirt')
    p, tvid, TX = C.shell(P, N, F, trous, tr_off, W, smooth=90, min_off=tr_min, mat=M['trousers'], name='trousers', proxy=40); parts += p
    tv, tf = C.submesh(F, trous)
    Wt = W[tv]
    TX = C.bridge(TX, (np.abs(TX[:, 0]) < .11) & (TX[:, 1] > .76) & (TX[:, 1] < .98) & (TX[:, 2] > 0), True, .02)
    TX = C.bridge(TX, (np.abs(TX[:, 0]) < .11) & (TX[:, 1] > .74) & (TX[:, 1] < .9) & (TX[:, 2] < 0), False, .035)
    TX = C.drape_garment(TX, tf, Wt, [([11, 12, 13], .3, .86, 1, .06), ([14, 15, 16], .3, .86, -1, .06)])
    TN = C.vnormals(TX, tf)
    knee_back = lambda X: ss(.0, -.04, X[:, 2])
    # C1: folds come from char_cloth (fold field: geometry + baked normal map)
    k = next(i for i, q in enumerate(parts) if q.name == 'trousers')
    parts[k] = C.Part(TX, parts[k].F, parts[k].W, M['trousers'], 'trousers')
    p, _, _ = C.boot_part(b, R, M['boots']); parts += p
    p, _, _ = C.shell(P, N, F, R['hand'], .0022, W, smooth=2, min_off=.0015, mat=M['gloves'], name='gloves', proxy=2); parts += p
    cp, SX = C.collar_on(b, SX, M['shirt'], h=.034); parts += cp
    parts[0] = C.Part(SX, parts[0].F, parts[0].W, M['shirt'], 'shirt')
    # belt (4.5 cm rigger's belt) + buckle · pocket volumes (outlines, flaps and stitching are in the normal map: RECIPES pockets)
    zc = C.axis_of(TX, np.abs(TX[:, 1] - 1.0) < .04)(1.0)[1]
    parts.append(C.ring_band(TX, [.976, .999, 1.022], .006, (0, zc), M['web'], P, W, 'belt', sel=np.abs(TX[:, 1] - 1.0) < .05, thick=.006))
    TN = C.vnormals(TX, tf)
    for sx in (1, -1):
        TX = C.bulge(TX, TN, (sx * .19, .64, 0), 'x', .06, .08, .011)
        TX = C.bulge(TX, TN, (sx * .09, .5, .0), 'z', .055, .08, .003)
    parts[k] = C.Part(TX, parts[k].F, parts[k].W, M['trousers'], 'trousers')
    SN = C.vnormals(SX, sf)
    for sx in (1, -1):
        SX = C.bulge(SX, SN, (sx * .085, 1.31, 0), 'z', .05, .055, .004)
        SX = C.bulge(SX, SN, (sx * .205, 1.3, 0), 'x', .03, .035, .003)
    parts[0] = C.Part(SX, parts[0].F, C.torso_weights(SX, parts[0].W), M['shirt'], 'shirt')
    body = C.finish_parts(parts)
    bz = TX[(abs(TX[:, 0]) < .02) & (abs(TX[:, 1] - 1.0) < .02)][:, 2].max() + .007
    bx = box((0, 1.0, bz + .004), (.032, .022, .006), M['metal'])
    body = C.finish_parts([body, C.Part(bx.V, bx.F, C.nearest_weights(bx.V, P, W), bx.mat)])
    kp = []
    for sx in (1, -1):
        sel = (abs(TX[:, 0] - sx * .09) < .03) & (abs(TX[:, 1] - .5) < .03)
        kz = TX[sel][:, 2].max()
        kp.append(C.cap_part((sx * .09, .5, kz - .004), (.047, .064, .017), (0, .05, 1), M['pads'], P, W, 'kneepad'))
    out = dict(body=body, kneepads=C.finish_parts(kp))
    hx = TX[(TX[:, 0] < 0) & (np.abs(TX[:, 1] - .76) < .02)][:, 0].min()  # drop-leg holster on the outside of the right thigh
    out['holster'] = C.rbox((hx - .018, .76, .01), (.02, .075, .048), M['web'], P, W, 'holster', bone=14)  # rigid on the right thigh (nearest-vertex weights caught the hanging hand)
    return out


def box(c, hs, mat):
    c, hs = np.array(c, float), np.array(hs, float)
    V = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * hs + c
    F = np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]])
    return C.Part(V, F, np.zeros((8, 18)), mat)


if __name__ == '__main__':
    NAVY, NAVY_T = (.026, .034, .056), (.03, .031, .036)  # mod_pmat3 vr 1 / 2: 국정원 plainclothes (김민수)
    ARMBAND = [dict(shape='plane', pl=(0, 1, 0, 1.225), hs=(.022, 0), xgate=.14, col=(.46, .46, .43), rough=.85, **{'raise': .3})]  # vr 3: SDT white armband, left arm
    shirt = next(r for r in RECIPES if r['name'] == 'shirt')
    import char_cloth as CC
    CC.setup(RECIPES, dict(shirt=dict(type='top', belt=1.0), trousers=dict(type='legs', stack=(.27, .36), belt=1.0, pleats=True, s=1.25, boot=.235, layers=[('shirt', .9, 1.03, .005, True), ('boots_shaft', 0, .245, .005, False)])))
    C.run_body('char_rok', build, RECIPES, lod0=16500, variants={
        1: dict(shirt=dict(col=NAVY, decals=[], dirt=.12, dust=.1), trousers=dict(col=NAVY_T, dirt=.25, dust=.12)),
        3: dict(shirt=dict(decals=shirt['decals'] + ARMBAND))})

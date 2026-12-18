# games: tkw skw
# budget: 18000 0.50
# maps: 1k
# char_nk — KPA soldier body (PEOPLE3.md §1–2) as in the game (mod_pmat3 kd 2): khaki-olive field tunic worn over the
# trousers, stand-and-fall collar with red tabs, two chest pockets, brown leather belt with brass buckle, cross strap from
# the right shoulder to the left hip, two ammo pouches on the belt front, trousers tucked into black leather boots.
# Nodes: body · body_lod1 · holster (pm bit 8); no arms_fp (no first-person KPA). Skinned to the 18-bone rig.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import char_lib as C

KH = (.125, .12, .068)  # mod_pmat3 nk khaki
STRAP = dict(shape='plane', pl=(.8, .6, 0, .02 + .6 * 1.25), hs=(.016, 0))  # .8x + .6(y − 1.25) = .02 (right shoulder → left hip)
RECIPES = [
    dict(name='skin', out='skin_body', kind='skin', col=(.5, .36, .28), rough=.55),
    dict(name='tunic', out='cloth_nk', kind='cloth', col=KH, rough=.86, var=.35, fold=1.1, dirt=.3, dust=.25,
         bends=[(1.13, .05, .13, .9, .02), (1.37, .04, .13, .5, .03), (1.0, .03, 0, .7, .02)],
         seams=[('y', 1.395), ('ang', .172, 0, 90, .9, 1.42), ('ang', -.172, 0, -90, .9, 1.42), ('ang', 0, 0, 90, .86, 1.4), ('ang', 0, 0, -90, .86, 1.4), ('x', 0, 1)],
         dirt_spots=[(1.12, .05)],
         pockets=[dict(c=(.09, 1.31, .05), hs=(.048, .052), flap=.022), dict(c=(-.09, 1.31, .05), hs=(.048, .052), flap=.022)],
         decals=[dict(STRAP, col=(.09, .042, .02), rough=.5, **{'raise': .6})] + [dict(shape='rect', c=(.0, y, .06), hs=(.0045, .0045), col=(.07, .065, .04), rough=.4, **{'raise': .5}) for y in (1.1, 1.2, 1.3, 1.4)]),
    dict(name='trousers', out='cloth_nk', kind='cloth', col=(.118, .113, .064), rough=.87, var=.35, fold=1.3, dirt=.6, dust=.25,
         bends=[(.5, .06, 0, 1.0, .024), (.86, .03, 0, .5, .02), (.36, .05, 0, 1.0, .02)],
         seams=[('ang', .09, 0, 90, .3, 1.0), ('ang', -.09, 0, -90, .3, 1.0), ('ang', .09, 0, -90, .3, .85), ('ang', -.09, 0, 90, .3, .85)],
         dirt_spots=[(.5, .06)]),
    dict(name='collar', out='cloth_nk', kind='cloth', col=KH, rough=.85, var=.2, fold=.3, dirt=.1, dust=.1,
         decals=[dict(shape='rect', c=(sx * .035, 1.475, .06), hs=(.016, .011), col=(.25, .02, .02), rough=.7) for sx in (1, -1)]),
    dict(name='boots', out='leather_boots', kind='leather', col=(.016, .015, .016), rough=.32, wear=.14, mud=.4, dust=.12, creases=[(.13, .02, .8), (.24, .03, .6)], sole=.026),
    dict(name='belt', out='leather_belt', kind='leather', col=(.09, .042, .02), rough=.45, wear=.35, mud=0, dust=.15),
    dict(name='brass', out='metal_brass', kind='metal', col=(.5, .38, .12), rough=.35, metal=1.0),
    dict(name='pouch', out='cloth_pouch', kind='cloth', col=(.085, .08, .05), rough=.85, var=.3, fold=.4, dirt=.3, dust=.2),
]
M = {r['name']: i for i, r in enumerate(RECIPES)}


def build(recipes=None, female=False, boot_top=.3, pouches=True, skirt=False, epaulets=False, tight=0.0, belt=True, strap=True, tuck=True, leg_hang=.08):
    """KPA uniform builder (nk / nko / nkf): recipes must name skin tunic trousers collar boots belt brass pouch (+ stockings with skirt)"""
    M = {r['name']: i for i, r in enumerate(recipes or RECIPES)}
    b = C.base_body(female)
    P, F, N, W = b['P'], b['F'], b['N'], b['W']
    R = C.regions(b)
    c = R['c']
    y = c[:, 1]
    ss = C.smoothstep
    foot = (y < min(.2, boot_top - .03)) & ~R['arm'] & ~R['hand']
    tunic = ~R['neckhole'] & ~R['hand'] & (y > .84) & ~(R['leg'] & (y < .86))
    trous = ~R['head'] & ~foot & (y < (.56 if skirt else 1.0)) & R['leg']  # with a skirt: stockings below it
    if tuck and not skirt:  # C1: bloused trousers end in a hem hanging over the boot shaft top (no fabric / leather intersection)
        trous &= y > boot_top - .022
    arm = lambda Wv: Wv[:, [5, 6, 7, 8, 9, 10]].sum(1)
    # tunic: cotton drill, roomy (KPA cut), hem over the hips, gathered under the belt (y 1.045)
    tu_off = lambda X, Wv: (.015 - .4 * tight + .004 * ss(1.1, 1.35, X[:, 1]) + .008 * C.gauss(X[:, 1], 1.0, .04) + .01 * ss(.98, .88, X[:, 1])) * (1 - arm(Wv)) + (.012 - .25 * tight + .003 * C.gauss(X[:, 1], 1.13, .05) - .008 * ss(.99, .93, X[:, 1])) * arm(Wv)
    tu_min = lambda X, Wv: (.009 - .4 * tight + .003 * ss(1.05, 1.3, X[:, 1]) - .008 * C.gauss(X[:, 1], 1.045, .022) + .012 * ss(.98, .88, X[:, 1])) * (1 - arm(Wv)) + (.008 - .25 * tight + .002 * C.gauss(X[:, 1], 1.13, .05) - .006 * ss(.99, .93, X[:, 1])) * arm(Wv)
    # C1: roomy KPA trousers (cotton drill, not tights): seat / thigh / knee ease, bloused over the boot shaft before tucking in
    bl = lambda X: (.011 * C.gauss(X[:, 1], boot_top + .03, .045) if tuck else 0)
    tk = lambda X, o: o  # dives into the shaft opening just above its rim (clean rim, no zig-zag intersection)
    tr_off = lambda X, Wv: tk(X, .022 + .012 * C.gauss(X[:, 1], .72, .2) + .008 * C.gauss(X[:, 1], .5, .08) + bl(X))
    tr_min = lambda X, Wv: tk(X, .015 + .01 * C.gauss(X[:, 1], .72, .18) + .006 * C.gauss(X[:, 1], .5, .08) + bl(X)) + (0 if tuck else .006 * ss(.3, .12, X[:, 1]))
    parts = []
    p, svid, SX = C.shell(P, N, F, tunic, tu_off, W, smooth=45, min_off=tu_min, mat=M['tunic'], name='tunic', proxy=40); parts += p
    sv, sf = C.submesh(F, tunic)
    Ws = W[sv]
    SX = C.drape_garment(SX, sf, Ws, [([0, 1, 2, 3], .86, 1.43, 0, .18), ([5, 6, 7], .88, 1.4, 1, .09), ([8, 9, 10], .88, 1.4, -1, .09)])
    SN = C.vnormals(SX, sf)
    elbow_in = lambda X: ss(.12, .16, np.abs(X[:, 0])) * ss(-.01, .03, X[:, 2])
    # C1: folds come from char_cloth (fold field: geometry + baked normal map)
    strap_ = np.abs(.8 * SX[:, 0] + .6 * (SX[:, 1] - 1.25) - .02) < .02
    SX = SX + SN * (.004 * strap_ * (np.abs(SX[:, 0]) < .2) * strap)[:, None]
    for sx in (1, -1):
        SX = C.bulge(SX, SN, (sx * .09, 1.31, 0), 'z', .046, .05, .004)
    parts[0] = C.Part(SX, parts[0].F, parts[0].W, M['tunic'], 'tunic')
    if skirt:
        tr_off = tr_min = lambda X, Wv: .0012 + 0 * X[:, 1]
        trous_mat = M['stockings']
    else:
        trous_mat = M['trousers']
    p, tvid, TX = C.shell(P, N, F, trous, tr_off, W, smooth=90 if not skirt else 3, min_off=tr_min, mat=trous_mat, name='trousers', proxy=40 if not skirt else 0, hem=0 if skirt else .003); parts += p
    tv, tf = C.submesh(F, trous)
    Wt = W[tv]
    if not skirt:
        TX = C.bridge(TX, (np.abs(TX[:, 0]) < .11) & (TX[:, 1] > .76) & (TX[:, 1] < .98) & (TX[:, 2] > 0), True, .02)
        TX = C.bridge(TX, (np.abs(TX[:, 0]) < .11) & (TX[:, 1] > .74) & (TX[:, 1] < .9) & (TX[:, 2] < 0), False, .035)
        TX = C.drape_garment(TX, tf, Wt, [([11, 12, 13], .0 if not tuck else .36, .86, 1, leg_hang), ([14, 15, 16], .0 if not tuck else .36, .86, -1, leg_hang)])  # C1: suit trousers hang straight down to the hem (no rolled-in bag at the ankle)
        TN = C.vnormals(TX, tf)
        # C1: folds come from char_cloth (fold field: geometry + baked normal map)
        k = next(i for i, q in enumerate(parts) if q.name == 'trousers')
        parts[k] = C.Part(TX, parts[k].F, parts[k].W, M['trousers'], 'trousers')
    else:  # knee-length A-line skirt: a clean loft around both thighs (hull per level), flaring a little toward the hem
        Lg = R['leg'] & (y > .5) & (y < 1.0)
        lv = np.r_[np.linspace(.99, .55, 9), .537, .53]  # C1: an extra ring just above the hem keeps the edge crisp (no rounded bag)
        zc = C.axis_of(P, (np.abs(P[:, 0]) < .2) & (P[:, 1] > .5) & (P[:, 1] < 1.0))(.8)[1]
        sk = C.ring_band(P, lv, .009, (0, zc), M['trousers'], P, W, 'skirt', thick=.004, dk=.03, sel=(P[:, 1] > .48) & (P[:, 1] < 1.02) & (np.abs(P[:, 0]) < .19) & np.isin(np.argmax(W, 1), [0, 1, 11, 12, 14, 15]), flare=.03 * (.99 - lv) / .46, mono=True)
    p, _, _ = C.boot_part(b, R, M['boots'], top=boot_top, ease=.012 if not skirt else .007); parts += p
    p, _, _ = C.shell(P, N, F, R['hand'], .0012, W, smooth=2, min_off=.0008, mat=M['skin'], name='hands', proxy=0, hem=0); parts += p
    cp, SX = C.collar_on(b, SX, M['collar'], h=.036); parts += cp
    parts[0] = C.Part(SX, parts[0].F, C.torso_weights(SX, parts[0].W), M['tunic'], 'tunic')
    sel = (np.abs(SX[:, 1] - 1.045) < .05) & (arm(Ws) < .2)  # the torso only (the hanging sleeves pass the belt line)
    zc = C.axis_of(SX, sel & (np.abs(SX[:, 1] - 1.045) < .04))(1.045)[1]
    if belt:
        parts.append(C.ring_band(SX, [1.021, 1.045, 1.069], .004, (0, zc), M['belt'], P, W, 'belt', sel=sel, thick=.005))
        bz = SX[sel & (np.abs(SX[:, 0]) < .02)][:, 2].max() + .006
        parts.append(C.rbox((0, 1.045, bz + .003), (.03, .026, .005), M['brass'], P, W, 'buckle'))
    for sx in ((1, -1) if pouches else ()):
        pz = SX[sel & (np.abs(SX[:, 0] - sx * .1) < .02)][:, 2].max() + .004
        parts.append(C.rbox((sx * .1, 1.02, pz + .02), (.042, .05, .022), M['pouch'], P, W, 'pouch', bone=0))
    if skirt:
        parts.append(sk)
    body = C.finish_parts(parts)
    out = dict(body_f=body) if female and not skirt else dict(body=body)
    hx = SX[sel & (SX[:, 0] < 0)][:, 0].min()
    out['holster'] = C.rbox((hx - .012, 1.0, .02), (.02, .065, .042), M['belt'], P, W, 'holster', bone=0)  # rigid on the pelvis
    if epaulets:  # shoulder boards (pm bit 8 with the holster): gold-edged boards along the shoulder seam
        ep = []
        for sx in (1, -1):
            q = P[(np.abs(P[:, 0] - sx * .14) < .015) & (np.abs(P[:, 2]) < .025) & (P[:, 1] > 1.3) & (P[:, 1] < 1.5)]
            top = (q[:, 1].max() if len(q) else 1.41) + .012  # body shoulder + the tunic's ease
            ep.append(C.rbox((sx * .14, top + .004, -.002), (.042, .004, .024), M.get('epaulet', M['brass']), P, W, 'epaulet', n=4.0))
        out['epaulets'] = C.finish_parts(ep)
    return out


if __name__ == '__main__':
    import char_cloth as CC
    CC.setup(RECIPES, dict(tunic=dict(type='top', belt=1.045, below=True, layers=[('trousers', .8, 1.0, .007, True)]), trousers=dict(type='legs', stack=(.31, .42), belt=1.0, boot=.29, layers=[('boots_shaft', .2, .33, .006, True)])))
    C.run_body('char_nk', build, RECIPES, lod0=12500, arms=False)

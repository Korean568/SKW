# games: tkw skw
# budget: 18000 0.50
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
         decals=[dict(shape='rect', c=(-.215, 1.3, 0), hs=(.026, .02), axis='x', col=(.075, .076, .078), raise_=0),
                 dict(shape='circle', c=(-.215, 1.3, 0), hs=(.0075, 0), axis='x', col=(.15, .15, .15)),
                 dict(shape='rect', c=(.215, 1.3, 0), hs=(.022, .026), axis='x', col=(.07, .07, .072)),
                 dict(shape='rect', c=(.215, 1.302, 0), hs=(.003, .015), axis='x', col=(.17, .17, .16))]),
    dict(name='trousers', out='cloth_rok', kind='cloth', col=(.038, .04, .046), rough=.84, var=.3, fold=1.3, dirt=.55, dust=.22,
         bends=[(.5, .06, 0, 1.0, .024), (.26, .05, 0, 1.2, .02), (.86, .03, 0, .5, .02)],
         seams=[('ang', .09, 0, 90, .2, 1.0), ('ang', -.09, 0, -90, .2, 1.0), ('ang', .09, 0, -90, .2, .85), ('ang', -.09, 0, 90, .2, .85), ('y', 1.0)],
         dirt_spots=[(.5, .06)]),
    dict(name='boots', out='leather_boots_gloves', kind='leather', col=(.018, .018, .02), rough=.42, wear=.35, mud=.7, dust=.4, creases=[(.13, .02, .8)],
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
    foot = (y < .2) & ~R['arm'] & ~R['hand']
    shirt = ~R['head'] & ~R['hand'] & ~foot & (y > .93) & ~(R['leg'] & (y < .98))
    trous = ~R['head'] & ~foot & (y < 1.04) & R['leg']
    boot = (y < .235) & R['leg']
    sh_off = lambda X, Wv: .016 + .006 * np.clip((X[:, 1] - 1.0) / .3, 0, 1) + .004 * (Wv[:, [5, 8]].sum(1))  # loose combat shirt (≈ size L)
    sh_min = lambda X, Wv: .008 + .006 * np.clip((X[:, 1] - 1.05) / .25, 0, 1) - .003 * Wv[:, [6, 9]].sum(1)
    tr_off = lambda X, Wv: .022 + .012 * C.gauss(X[:, 1], .72, .14)
    tr_min = lambda X, Wv: .010 + .012 * C.gauss(X[:, 1], .72, .12) + .006 * C.gauss(X[:, 1], .3, .06)  # cargo cut, bloused over the boots
    parts = []
    p, svid, SX = C.shell(P, N, F, shirt, sh_off, W, smooth=30, min_off=sh_min, mat=M['shirt'], name='shirt'); parts += p
    p, tvid, TX = C.shell(P, N, F, trous, tr_off, W, smooth=30, min_off=tr_min, mat=M['trousers'], name='trousers'); parts += p
    p, _, _ = C.shell(P, N, F, boot, .009, W, smooth=14, min_off=.007, mat=M['boots'], name='boots', hem=.004); parts += p
    p, _, _ = C.shell(P, N, F, R['hand'], .0018, W, smooth=2, min_off=.0012, mat=M['gloves'], name='gloves', proxy=2); parts += p
    # belt + buckle, cargo pockets, shoulder (sleeve) pockets
    tv, tf = C.submesh(F, trous)
    TXs = TX
    Wt = W[tv]
    parts += C.band(TXs, tf, Wt, .975, 1.025, .006, M['web'], 'belt')
    for sx in (1, -1):
        m = C.surface_rect(TXs, tf, (sx * .175, .64, 0), 'x', .055, .075)
        parts += C.patch(TXs, None, tf, m, Wt, .011, M['trousers'], 6, 'cargo')
        m = C.surface_rect(TXs, tf, (sx * .175, .705, 0), 'x', .058, .018)
        parts += C.patch(TXs, None, tf, m, Wt, .016, M['trousers'], 3, 'flap')
    sv, sf = C.submesh(F, shirt)
    Ws = W[sv]
    for sx in (1, -1):
        m = C.surface_rect(SX, sf, (sx * .2, 1.3, 0), 'x', .032, .035)
        parts += C.patch(SX, None, sf, m, Ws, .006, M['shirt'], 3, 'sleevepocket')
    body = C.finish_parts(parts)
    # buckle (box) at the belt front
    bz = TXs[(abs(TXs[:, 0]) < .02) & (abs(TXs[:, 1] - 1.0) < .02)][:, 2].max() + .006
    bx = box((0, 1.0, bz + .004), (.03, .022, .005), M['metal'])
    bxw = C.nearest_weights(bx.V, P, W)
    body = C.finish_parts([body, C.Part(bx.V, bx.F, bxw, bx.mat)])
    # kneepads (pm bit 1) — hard caps over the trouser knees
    kp = []
    for sx in (1, -1):
        m = C.surface_rect(TXs, tf, (sx * .09, .5, 0), 'z', .055, .07)
        kp += C.patch(TXs, None, tf, m, Wt, .016, M['pads'], 8, 'kneepad')
    out = dict(body=body, kneepads=C.finish_parts(kp))
    # holster (pm bit 8): right thigh drop holster
    hb = box((-.205, .86, .01), (.022, .075, .05), M['web'])
    out['holster'] = C.Part(hb.V, hb.F, C.nearest_weights(hb.V, P, W), hb.mat)
    return out


def box(c, hs, mat):
    c, hs = np.array(c, float), np.array(hs, float)
    V = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * hs + c
    F = np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]])
    return C.Part(V, F, np.zeros((8, 18)), mat)


if __name__ == '__main__':
    C.run_body('char_rok', build, RECIPES, lod0=12000)

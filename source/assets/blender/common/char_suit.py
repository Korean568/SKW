# games: tkw skw
# budget: 18000 0.45
# maps: 512
# char_suit — 후조선 party cadre (PEOPLE3.md §1–2, mod_pmat3 kd suit): dark Mao suit (closed tunic, five buttons, four patch
# pockets with flaps, turn-down collar with a white liner, ribbon bar on the left chest), straight trousers over black
# leather shoes. Nodes: body · body_lod1 · holster (pm bit 8). Skinned to the 18-bone rig.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import char_lib as C
import char_nk as NK

DK = (.035, .036, .04)  # mod_pmat3 suit
RIB = [dict(shape='rect', c=(.075 + i * .012, 1.365, .06), hs=(.0058, .0045), col=c, rough=.6) for i, c in enumerate([(.3, .03, .03), (.5, .4, .08), (.05, .12, .3), (.3, .03, .03)])]
RECIPES = [
    dict(name='skin', out='skin_body', kind='skin', col=(.5, .36, .28), rough=.55),
    dict(name='tunic', out='cloth_suit', kind='cloth', col=DK, rough=.74, var=.15, fold=.6, dirt=.04, dust=.04,
         bends=[(1.13, .05, .13, .6, .02), (1.0, .03, 0, .4, .02)],
         seams=[('y', 1.395), ('ang', .172, 0, 90, .9, 1.42), ('ang', -.172, 0, -90, .9, 1.42), ('ang', 0, 0, 90, .86, 1.4), ('ang', 0, 0, -90, .86, 1.4), ('x', 0, 1)],
         pockets=[dict(c=(.09, 1.3, .05), hs=(.05, .055), flap=.022), dict(c=(-.09, 1.3, .05), hs=(.05, .055), flap=.022),
                  dict(c=(.1, .98, .05), hs=(.062, .07), flap=.028), dict(c=(-.1, .98, .05), hs=(.062, .07), flap=.028)],
         decals=[dict(shape='circle', c=(.0, y, .06), hs=(.0058, 0), col=(.02, .02, .022), rough=.3, **{'raise': .6}) for y in (1.0, 1.1, 1.2, 1.3, 1.4)] + RIB),
    dict(name='trousers', out='cloth_suit', kind='cloth', col=DK, rough=.76, var=.15, fold=.8, dirt=.08, dust=.05,
         bends=[(.5, .06, 0, .5, .024)], seams=[('ang', .09, 0, 90, .1, 1.0), ('ang', -.09, 0, -90, .1, 1.0)]),
    dict(name='collar', out='cloth_suit', kind='cloth', col=DK, rough=.72, var=.1, fold=.2, dirt=0, dust=0,
         decals=[dict(shape='plane', pl=(0, 1, .25, 1.448 + .038), hs=(.004, 0), col=(.62, .62, .6), rough=.7)]),
    dict(name='boots', out='leather_shoes', kind='leather', col=(.012, .011, .012), rough=.22, wear=.05, mud=.05, dust=.05, creases=[(.1, .015, .5)], sole=.02),
    dict(name='belt', out='leather_belt', kind='leather', col=(.03, .02, .015), rough=.35, wear=.1, mud=0, dust=.05),
    dict(name='brass', out='metal_brass', kind='metal', col=(.5, .4, .14), rough=.3, metal=1.0),
    dict(name='pouch', out='cloth_suit', kind='cloth', col=DK, rough=.75),
]

if __name__ == '__main__':
    import char_cloth as CC
    CC.setup(RECIPES, dict(tunic=dict(type='top', below=True, s=.75, layers=[('trousers', .8, 1.0, .007, True)]), trousers=dict(type='legs', suit=True, s=.75, drape=(.003, .5), layers=[('boots', .06, .16, .004, True), ('boots_shaft', .06, .16, .004, True)])))
    C.run_body('char_suit', lambda: NK.build(RECIPES, boot_top=.13, pouches=False, belt=False, strap=False, tuck=False, tight=.004, leg_hang=.025), RECIPES, lod0=12500, arms=False)

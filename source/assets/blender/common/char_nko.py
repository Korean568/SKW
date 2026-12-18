# games: tkw skw
# budget: 18000 0.45
# maps: 512
# char_nko — KPA / 후조선 officer body (PEOPLE3.md §1–2) as in the game (mod_pmat3 kd nko): olive fine-wool tunic with gold
# buttons and red collar tabs, Sam Browne belt with cross strap and brass buckle, breeches into tall glossy black boots,
# gold-edged shoulder boards. Nodes: body · body_lod1 · holster + epaulets (pm bit 8). Skinned to the 18-bone rig.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import char_lib as C
import char_nk as NK

OL = (.098, .102, .06)  # mod_pmat3 nko olive
STRAP = NK.STRAP
GOLD = (.55, .4, .12)


def recipes(cloth=OL, trousers=None):
    return [
        dict(name='skin', out='skin_body', kind='skin', col=(.5, .36, .28), rough=.55),
        dict(name='tunic', out='cloth_nko', kind='cloth', col=cloth, rough=.78, var=.18, fold=.7, dirt=.08, dust=.06,
             bends=[(1.13, .05, .13, .7, .02), (1.0, .03, 0, .5, .02)],
             seams=[('y', 1.395), ('ang', .172, 0, 90, .9, 1.42), ('ang', -.172, 0, -90, .9, 1.42), ('ang', 0, 0, 90, .86, 1.4), ('ang', 0, 0, -90, .86, 1.4), ('x', 0, 1)],
             pockets=[dict(c=(.09, 1.31, .05), hs=(.048, .052), flap=.022), dict(c=(-.09, 1.31, .05), hs=(.048, .052), flap=.022),
                      dict(c=(.1, 1.0, .05), hs=(.055, .06), flap=.025), dict(c=(-.1, 1.0, .05), hs=(.055, .06), flap=.025)],
             decals=[dict(STRAP, col=(.05, .03, .018), rough=.35, **{'raise': .6})] + [dict(shape='circle', c=(.0, y, .06), hs=(.0055, 0), col=GOLD, rough=.3, **{'raise': .6}) for y in (1.06, 1.15, 1.24, 1.33, 1.42)]),
        dict(name='trousers', out='cloth_nko', kind='cloth', col=trousers or cloth, rough=.8, var=.18, fold=.9, dirt=.15, dust=.08,
             bends=[(.5, .06, 0, .7, .024), (.86, .03, 0, .4, .02)],
             seams=[('ang', .09, 0, 90, .3, 1.0), ('ang', -.09, 0, -90, .3, 1.0)]),
        dict(name='collar', out='cloth_nko', kind='cloth', col=cloth, rough=.78, var=.15, fold=.2, dirt=.03, dust=.03,
             decals=[dict(shape='rect', c=(sx * .035, 1.47, .06), hs=(.017, .012), col=(.28, .02, .02), rough=.6) for sx in (1, -1)]
                    + [dict(shape='circle', c=(sx * .035, 1.47, .06), hs=(.004, 0), col=GOLD, rough=.3) for sx in (1, -1)]),
        dict(name='boots', out='leather_boots', kind='leather', col=(.012, .011, .012), rough=.18, wear=.05, mud=.12, dust=.05, creases=[(.13, .02, .5), (.3, .03, .4)], sole=.024),
        dict(name='belt', out='leather_belt', kind='leather', col=(.05, .03, .018), rough=.3, wear=.15, mud=0, dust=.05),
        dict(name='brass', out='metal_brass', kind='metal', col=(.55, .42, .14), rough=.3, metal=1.0),
        dict(name='pouch', out='leather_belt', kind='leather', col=(.05, .03, .018), rough=.3, wear=.15, mud=0, dust=.05),
        dict(name='epaulet', out='cloth_epaulet', kind='cloth', col=(.5, .38, .12), rough=.45, var=.1, fold=.1, dirt=0, dust=0,
             decals=[dict(shape='plane', pl=(0, 0, 1, 0), hs=(.006, 0), col=(.28, .02, .02), rough=.6)]),
    ]


RECIPES = recipes()

if __name__ == '__main__':
    import char_cloth as CC
    CC.setup(RECIPES, dict(tunic=dict(type='top', belt=1.045, below=True, s=.85, layers=[('trousers', .8, 1.0, .007, True)]), trousers=dict(type='legs', stack=(.39, .48), nstack=3, belt=1.0, s=.85, boot=.37, layers=[('boots_shaft', .28, .41, .006, True)])))
    C.run_body('char_nko', lambda: NK.build(RECIPES, boot_top=.38, pouches=False, epaulets=True, tight=.009), RECIPES, lod0=12500, arms=False)

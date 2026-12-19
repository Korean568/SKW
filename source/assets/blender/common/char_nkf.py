# games: tkw skw
# budget: 28000 0.50
# maps: 1k
# char_nkf — female KPA / 후조선 officer (PEOPLE3.md §1–2) as in the game (mod_pmat3 kd nkf): olive fine-wool tunic with gold
# buttons, red collar tabs, belt + cross strap, knee-length skirt (in the body), dark stockings, tall black boots, shoulder
# boards. body_v2 = 고선옥's black 후조선 officer uniform (vr 2). Nodes: body (+ skirt in it) · body_lod1 · body_v2 (+ _lod1)
# · holster + epaulets (pm bit 8). Skinned to the 18-bone rig.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import char_lib as C
import char_nk as NK
import char_nko as NKO

BLACK = (.045, .046, .054)  # mod_pmat3 nkf vr 2
RECIPES = NKO.recipes() + [dict(name='stockings', out='cloth_stockings', kind='cloth', col=(.06, .045, .038), rough=.5, var=.1, fold=.05, dirt=.05, dust=0)]

if __name__ == '__main__':
    import char_cloth as CC
    CC.setup(RECIPES, dict(tunic=dict(type='top', belt=1.045, below=True, s=.75, layers=[('skirt', .82, 1.0, .006, True)]), trousers=dict(type='skirt', parts=('skirt',), s=.8)))
    C.run_body('char_nkf', lambda: NK.build(RECIPES, female=True, boot_top=.34, pouches=False, skirt=True, epaulets=True, tight=.012), RECIPES, lod0=12500, arms=False,
               variants={2: dict(tunic=dict(col=BLACK), trousers=dict(col=BLACK), collar=dict(col=BLACK))})

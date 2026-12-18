# games: tkw skw
# budget: 120000 1.15
# maps: 1k
# char_heads — generic adult Korean heads for both games (PEOPLE3.md §2): head_m0..m3 (20–55 y), head_f0..f2, each + _lod1,
# hair_m0..m3 / hair_f0..f2, hair_short_cap (under caps / helmets), hair_bun (pm bit 4), balaclava. Morphs: jawOpen blink
# smile mouthWide browUp browKnit squint faceWide gazeL gazeR gazeU gazeD. Identity = MakeHuman (CC0) modelling targets on the
# shared proxy topology, so every head fits every body's neck and P10c's per-person tone / face width / expressions apply.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import char_lib as C

HEADS = [  # mods: MakeHuman modelling modifiers (+ = incr side); l-/r- pairs deliberately unequal (no mirror symmetry)
    dict(id='m0', age=24, hair='crop', beard=.35, mods={'l-eye-height2': .45, 'r-eye-height2': .4, 'l-eye-height1': .25, 'r-eye-height1': .3, 'head-age': .35, 'head-scale-horiz': -.12, 'l-cheek-volume': -.3, 'r-cheek-volume': -.25, 'chin-prominent': .25, 'head-oval': .35, 'nose-scale-horiz': -.15, 'chin-width': -.2, 'l-eye-epicanthus': .4, 'r-eye-epicanthus': .45,
                                                       'l-cheek-bones': .2, 'r-cheek-bones': .26, 'mouth-scale-vert': -.15, 'eyebrows-angle': .2}),
    dict(id='m1', age=33, hair='buzz', beard=.7, tone=(1.02, .98, .95), mods={'l-eye-height2': .45, 'r-eye-height2': .4, 'l-eye-height1': .25, 'r-eye-height1': .3, 'head-age': .5, 'head-scale-horiz': -.08, 'l-cheek-volume': -.2, 'r-cheek-volume': -.25, 'head-square': .45, 'chin-width': .35, 'nose-scale-horiz': .25, 'nose-flaring': .25, 'l-cheek-bones': .45,
                                                                           'r-cheek-bones': .4, 'l-eye-scale': -.2, 'r-eye-scale': -.25, 'mouth-scale-horiz': .1, 'chin-prominent': .2, 'neck-scale-horiz': .3}),
    dict(id='m2', age=44, hair='side', beard=.6, age_lines=.55, tone=(.98, .97, .97), mods={'l-eye-height2': .45, 'r-eye-height2': .4, 'l-eye-height1': .25, 'r-eye-height1': .3, 'head-age': .65, 'head-scale-horiz': -.1, 'head-rectangular': .4, 'nose-hump': .2, 'nose-scale-vert': .2, 'chin-height': .2,
                                                                                            'l-eye-bag': .4, 'r-eye-bag': .35, 'mouth-lowerlip-volume': -.2, 'l-cheek-volume': -.2, 'r-cheek-volume': -.15, 'forehead-scale-vert': .25}),
    dict(id='m3', age=55, hair='older', beard=.5, grey=.45, age_lines=.85, tone=(1.0, .97, .94), mods={'l-eye-height2': .45, 'r-eye-height2': .4, 'l-eye-height1': .25, 'r-eye-height1': .3, 'head-age': .85, 'head-scale-horiz': -.05, 'head-round': .35, 'head-fat': .25, 'nose-scale-horiz': .3, 'nose-volume': .25,
                                                                                                       'l-eye-bag': .6, 'r-eye-bag': .65, 'mouth-angles': -.3, 'chin-bones': .25, 'neck-double': .3}),
    dict(id='f0', female=True, age=24, hair='back', mods={'l-eye-height2': .45, 'r-eye-height2': .4, 'l-eye-height1': .25, 'r-eye-height1': .3, 'head-age': .3, 'head-scale-horiz': -.1, 'head-oval': .45, 'chin-width': -.3, 'nose-scale-horiz': -.25, 'l-eye-scale': .15, 'r-eye-scale': .2, 'l-eye-epicanthus': .3,
                                                          'r-eye-epicanthus': .35, 'mouth-upperlip-volume': .2, 'l-cheek-volume': .15, 'r-cheek-volume': .2}),
    dict(id='f1', female=True, age=34, hair='bob', tone=(1.02, .99, .97), mods={'l-eye-height2': .45, 'r-eye-height2': .4, 'l-eye-height1': .25, 'r-eye-height1': .3, 'head-age': .5, 'head-scale-horiz': -.08, 'head-invertedtriangular': .35, 'l-cheek-bones': .4, 'r-cheek-bones': .35, 'nose-point-width': -.2,
                                                                                 'mouth-scale-horiz': .15, 'chin-prominent': .15, 'eyebrows-angle': -.2}),
    dict(id='f2', female=True, age=52, hair='perm', grey=.2, age_lines=.75, tone=(1.03, .97, .93), mods={'l-eye-height2': .45, 'r-eye-height2': .4, 'l-eye-height1': .25, 'r-eye-height1': .3, 'head-age': .8, 'head-round': .4, 'head-fat': .3, 'nose-scale-horiz': .3, 'l-eye-bag': .45,
                                                                                                         'r-eye-bag': .5, 'mouth-angles': -.25, 'l-cheek-volume': .3, 'r-cheek-volume': .25}),
]

if __name__ == '__main__':
    C.run_heads('char_heads', [dict(h, res=384) for h in HEADS], extras=('cap', 'bun', 'balaclava'), hair_res=512)  # generic faces: 384 base (bytes; game-distance faces); named faces keep 1k

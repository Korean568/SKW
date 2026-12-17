# games: tkw
# budget: 40000 0.55
# maps: 1k
# char_heads_tkw — the two named TKW faces (PEOPLE3.md §2, $S/notes/P10c.md NAMED): head_minsu (김민수, the TKW player: NIS
# agent, late 20s, narrow oval face, side-parted short hair, clean-shaven) and head_seonok (고선옥, 후조선 officer: early 30s,
# slim face, high cheekbones, hair pulled back — hair_bun from char_heads under the cap), each + _lod1 and hair_<id>.
# Same proxy topology / UV layout / morph set as char_heads (P10c's expressions and tone tint apply unchanged).
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import char_lib as C

EYE = {'l-eye-height2': .45, 'r-eye-height2': .4, 'l-eye-height1': .25, 'r-eye-height1': .3}
HEADS = [
    dict(id='minsu', age=27, hair='side', beard=.22, age_lines=.1, tone=(1.0, .98, .96), own_morphs=True,
         mods=dict(EYE, **{'head-age': .4, 'head-scale-horiz': -.16, 'head-oval': .5, 'head-scale-vert': .08, 'chin-prominent': .3, 'chin-width': -.25, 'l-cheek-volume': -.35, 'r-cheek-volume': -.3,
                           'l-cheek-bones': .3, 'r-cheek-bones': .25, 'nose-scale-vert': .15, 'nose-scale-horiz': -.12, 'nose-hump': .1, 'mouth-scale-horiz': -.08, 'mouth-lowerlip-volume': -.1,
                           'l-eye-epicanthus': .3, 'r-eye-epicanthus': .35, 'eyebrows-angle': .3, 'forehead-scale-vert': .1})),
    dict(id='seonok', female=True, age=31, age_lines=.05, hair='back', tone=(1.01, .98, .97), lip=(.36, .14, .12), own_morphs=True,
         mods=dict(EYE, **{'head-age': .45, 'head-scale-horiz': -.14, 'head-oval': .45, 'head-invertedtriangular': .25, 'chin-prominent': .2, 'chin-width': -.3, 'l-cheek-bones': .55, 'r-cheek-bones': .5,
                           'l-cheek-volume': -.25, 'r-cheek-volume': -.2, 'nose-scale-horiz': -.2, 'nose-point-width': -.25, 'mouth-scale-horiz': -.1, 'mouth-upperlip-volume': -.1, 'eyebrows-angle': .45,
                           'l-eye-epicanthus': .35, 'r-eye-epicanthus': .3, 'l-eye-scale': .05, 'r-eye-scale': .08})),
]

if __name__ == '__main__':
    C.run_heads('char_heads_tkw', HEADS, hair_res=384)

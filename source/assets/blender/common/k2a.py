# k2a.py — Daewoo K2A (ROK 2010s upgrade of the K2): flat-top receiver rail, clamp-on handguard rails, K2 folding stock with a thicker pad.
# games: skw
# budget: 30000 0.5
# maps: 768
# W1 (12-19): built from the K2 parts in k2.py (build(VAR['k2a'])) — same node names / pivots as the K2 (bolt, mag, stock, trigger, selector,
# bolt_catch, dust_cover, mag_release, charging_handle (nested under bolt))
# so G4's reload choreography (mag out / in, bolt-catch slap) runs on it unchanged. Empties pt_* = G.gunModels.k2a.pt (mod_guns.js).
# maps 768: secondary SKW pickup, W1 size package + SKW html / gzip caps (m16 keeps 1k).
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import k2

if __name__ == '__main__':
    k2.build(k2.VAR['k2a'])

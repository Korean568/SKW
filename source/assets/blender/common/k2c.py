# k2c.py — Daewoo K2C carbine: 310 mm barrel, short handguard, full-length top rail + tube red dot, collapsible skeleton stock on a buffer tube.
# games: skw
# budget: 30000 0.5
# maps: 768
# W1 (12-19): built from the K2 parts in k2.py (build(VAR['k2c'])) — same node names / pivots as the K2 (bolt, mag, stock, trigger, selector,
# bolt_catch, dust_cover, mag_release, charging_handle (nested under bolt))
# so G4's reload choreography (mag out / in, bolt-catch slap) runs on it unchanged. Empties pt_* = G.gunModels.k2c.pt (mod_guns.js).
# maps 768: secondary SKW pickup, W1 size package + SKW html / gzip caps (m16 keeps 1k).
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import k2

if __name__ == '__main__':
    k2.build(k2.VAR['k2c'])

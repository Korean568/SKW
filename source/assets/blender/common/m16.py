# m16.py — Colt M16A2: 20 in barrel, A-frame front sight, carry handle + A2 rear sight, T charging handle, forward assist, fixed A2 stock.
# games: skw
# budget: 30000 0.5
# maps: 1k
# W1 (12-19): built from the K2 parts in k2.py (build(VAR['m16'])) — same node names / pivots as the K2 (bolt, mag, stock, trigger, selector,
# bolt_catch, dust_cover, mag_release, charging_handle (own node: AR T-handle), fwd_assist); NO stock node (fixed A2 stock)
# so G4's reload choreography (mag out / in, bolt-catch slap) runs on it unchanged. Empties pt_* = G.gunModels.m16.pt (mod_guns.js).
# maps 1k: SKW-only gun, size gate (sizegate W1 package).
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import k2

if __name__ == '__main__':
    k2.build(k2.VAR['m16'])

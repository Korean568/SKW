#!/bin/bash
source /tmp/claude-0/s/018716158753/scratchpad/three/bin/env.sh
cd /home/user/wt/int
echo "== gfx $(date -u +%T)"; hx node source/verify_gfx3.js --game tkw --scene home,base,heli,nuke,zoo --backend webgpu,webgl --q 2,7 --out $S/shots/rc 2>&1 | grep -E "PASS|FAIL" | cut -c1-200
cd source; echo "== online $(date -u +%T)"; hx env SKW_SIG=$(sig) node verify_tkw_online.js 2>&1 | tail -40 | cut -c1-200
echo "== done $(date -u +%T)"

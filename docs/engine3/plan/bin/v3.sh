#!/bin/bash
source /tmp/claude-0/s/018716158753/scratchpad/three/bin/env.sh
L=$S/v3; cd /home/user/wt/v2
grep -q "^start" $L/summary 2>/dev/null || echo "start $(git rev-parse --short HEAD) $(date -u +%T)" > $L/summary
run(){ n=$1; shift; grep -q "^$n rc=" $L/summary && return; t0=$(date +%s); "$@" > $L/$n.log 2>&1; rc=$?; p=$(grep -c "^PASS" $L/$n.log); f=$(grep -cE "^FAIL|Error" $L/$n.log); echo "$n rc=$rc pass=$p fail=$f $(( $(date +%s)-t0 ))s" >> $L/summary; }
run gfx_skw h node source/verify_gfx3.js --game skw --scene home,s2village,s5grounds --backend webgpu,webgl --q 2,7 --drawgate 600 --out $S/shots/v3
cd source
for t in home jump gpugov story5 arms_story voice; do run $t h node verify_$t.js; done
echo "done $(date -u +%T)" >> $L/summary

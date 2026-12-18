#!/bin/bash
source /tmp/claude-0/s/018716158753/scratchpad/three/bin/env.sh
L=$S/v2; cd /home/user/wt/v2
grep -q "^start" $L/summary 2>/dev/null || echo "start $(git rev-parse --short HEAD) $(date -u +%T)" > $L/summary; echo "resume $(date -u +%T)" >> $L/summary
run(){ n=$1; shift; grep -q "^$n rc=" $L/summary && return; t0=$(date +%s); "$@" > $L/$n.log 2>&1; rc=$?; p=$(grep -c "^PASS" $L/$n.log); f=$(grep -cE "^FAIL|Error" $L/$n.log); echo "$n rc=$rc pass=$p fail=$f $(( $(date +%s)-t0 ))s" >> $L/summary; }
run gfx_skw h node source/verify_gfx3.js --game skw --scene home,zoo,s1cabin,s1crash,s2village,s3palace,s5grounds --backend webgpu,webgl --q 2,7 --drawgate 600 --out $S/shots/v2
run gfx_tkw h node source/verify_gfx3.js --game tkw --scene home,base,heli,nuke,zoo --backend webgpu,webgl --q 2,7 --drawgate 600 --out $S/shots/v2
cd source
for t in s1 story2 story3 story4 story5 home arms arms_story campaign people3 slide gear3b jump voice pool gpugov nodlg; do run $t h node verify_$t.js; done
run diff h node verify_diff.js same
run tkw_online hx env SKW_SIG=$(sig) node verify_tkw_online.js
run skw_online hx env SKW_SIG=$(sig) node verify_online.js
echo "done $(date -u +%T)" >> $L/summary

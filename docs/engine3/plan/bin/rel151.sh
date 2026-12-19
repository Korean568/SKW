set -e
S=/tmp/claude-0/s/018716158753/scratchpad/three; source $S/bin/env.sh
cd /home/user/wt/relmain
git fetch -q origin main && git merge -q --no-edit FETCH_HEAD
git merge -q --no-edit e3/int
printf '{\n  "version": "1.5.3",\n  "label": "1.53"\n}\n' > source/tkw-version.json
sed -i '4s/"3.0.4"/"3.0.5"/; 5s/"1.52"/"1.53"/' desktop/package.json
sed -i '3s/"3.0.4"/"3.0.5"/; 9s/"3.0.4"/"3.0.5"/' desktop/package-lock.json
ln -sfn $S/node_modules desktop/node_modules
node source/build.js --tkw
node desktop/scripts/publish-update.js --tkw
node web/scripts/build-web.js
cp web/dist/index.html play/index.html
node desktop/scripts/publish-update.js
rm desktop/node_modules
git add -A
git commit -q -m "Release SKW 1.53 / TKW 1.53: first-person guns no longer black indoors

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01F2e3iS5MaQnWFpaeCXZqHv"
for i in 1 2 3 4; do git push -q origin HEAD:main && break || sleep $((i*5)); done
git log --oneline -1
echo REL153 DONE

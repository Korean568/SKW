set -e
S=/tmp/claude-0/s/018716158753/scratchpad/three; source $S/bin/env.sh
cd /home/user/wt/relmain
git fetch -q origin main && git merge -q --no-edit FETCH_HEAD
git merge -q --no-edit e3/int
printf '{\n  "version": "2.0.7",\n  "label": "2.00"\n}\n' > source/tkw-version.json
sed -i '4s/"3.1.6"/"3.1.7"/' desktop/package.json
sed -i '3s/"3.1.6"/"3.1.7"/; 9s/"3.1.6"/"3.1.7"/' desktop/package-lock.json
ln -sfn $S/node_modules desktop/node_modules
ln -sfn $S/node_modules tools/node_modules
node source/build.js --tkw
node desktop/scripts/publish-update.js --tkw
node web/scripts/build-web.js
cp web/dist/index.html play/index.html
node desktop/scripts/publish-update.js
rm desktop/node_modules tools/node_modules
git add -A
git commit -q -m "Release SKW 2.00 (3.1.7) / TKW 2.00 (2.0.7): story 3 palace corridor panelling, fluted pilasters, double doors, paintings, carpet and floor; story 4 facade variety, shell holes with rebar, shopfronts and signs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01F2e3iS5MaQnWFpaeCXZqHv"
for i in 1 2 3 4; do git push -q origin HEAD:main && break || sleep $((i*5)); done
git log --oneline -1
echo REL201 DONE

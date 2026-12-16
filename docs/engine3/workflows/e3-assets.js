export const meta = {
  name: 'e3-assets',
  description: 'Engine-3 asset runner: Blender hero assets to the QUALITY.md bar (build → visual critique → fix → critique → fix → contract check)',
  phases: [{ title: 'Build' }, { title: 'Critique 1' }, { title: 'Fix 1' }, { title: 'Critique 2' }, { title: 'Fix 2' }, { title: 'Check' }],
}
const S = '/tmp/claude-0/s/018716158753/scratchpad/three'
const ids = args.ids
const trailer = 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01F2e3iS5MaQnWFpaeCXZqHv'
const pkgPrompt = (id) => `python3 -c "import json;[print(x['prompt']) for x in json.load(open('${S}/packages.json')) if x['id']=='${id}']"`
const buildPrompt = (id) => `You implement Blender asset package ${id} for engine 3.
Your package instructions are the "prompt" field of package "${id}" in ${S}/packages.json — read them with: ${pkgPrompt(id)}
THE BINDING QUALITY BAR IS ${S}/notes/QUALITY.md (owner request today: realism close to a modern military FPS such as Modern Warfare). Read it fully before anything else; it overrides the older "512² / cut C5 / C6" guidance in the package prompt (bake resolutions, tri budgets, layered materials, self-review loop, raised size caps A1 4.0 / A2 4.0 / A3 3.0 MB). New deadline: everything released Sat 12-19, so do every owned asset properly.
Extra rules from the lead: never push; edit only your OWNS files (the shared lib source/assets/blender/lib/* is P04's — if you need a lib feature, put a local helper in your own script and write the request to ${S}/notes/${id}.md); commit WIP in your worktree at least every ~45 minutes (message 'WIP ${id}: …' + the two trailer lines below) so nothing is lost if the machine is replaced; every Blender bake and every browser page under \`h\` (4 shared cores, ~6 agents); never rename nodes/empties already present in your committed scripts or anchors sidecars (P11/P12/P13/P14 code against them right now).
${args.extra || ''}
Work in /home/user/wt/${id} (branch e3/${id}). When all owned assets meet the bar: check.js PASS (0 warn) for your folder, \`node tools/sizegate.js --projected\` within your cap, turntables in ${S}/shots/assets/${id}/, notes file ${S}/notes/${id}.md written (API names, per-asset tris/bytes/res, 5-point self-critique per asset, PASS lines), then commit with the trailer:
${trailer}
and append "<time> ${id} READY <sha>" to ${S}/notes/STATUS.
Return: per asset (name, tris, bytes, res, turntable paths), commits, check/sizegate results, open issues.`
const critiquePrompt = (id, report, round) => `You are an independent art director doing visual critique round ${round} of Blender hero assets (package ${id}) for a browser military shooter. The bar is ${S}/notes/QUALITY.md (read it): realism close to Modern Warfare (2019+) — proportions from real references, secondary detail, layered worn materials, roughness variation, decals, no CG look.
The implementer reported:\n${report}\n
Look at EVERY turntable / close-up PNG of these assets with the Read tool (${S}/shots/assets/${id}/ and paths in the report; if some are missing, render them yourself: cd /home/user/wt/${id}; source ${S}/bin/env.sh; export PKG=${id}-crit; h node source/verify_gfx3.js --help shows the model viewer options; or skw3 --turntable). For package A5 (characters) also open the reference shots of the CURRENT in-game look in ${S}/shots/assets/A5/ref/ and judge side by side: each character must be recognisably the same person/kind as now (PEOPLE3.md §6), only more realistic. Compare each asset with what the real object looks like in photographs (use your knowledge of the real thing: dimensions, silhouette, characteristic parts, colours, typical wear). Do NOT edit any files.
Return, per asset, a ranked list of the most important concrete defects (what is wrong, where, what the real object has instead, and the specific Blender-script fix), plus a 1–10 realism score. Be demanding: anything a player would notice as fake or toy-like is a defect. End with the 3 assets that need the most work.`
const fixPrompt = (id, report, crit, round) => `Fix round ${round} for Blender asset package ${id} in /home/user/wt/${id} (branch e3/${id}). Rules and bar: the package prompt (${pkgPrompt(id)}) and ${S}/notes/QUALITY.md (binding). source ${S}/bin/env.sh; export PKG=${id}; bakes and pages under \`h\`.
Previous state:\n${report}\n\nArt-director critique:\n${crit}\n
Fix every defect that is real (most important first; you may reject one only with a reason), re-bake, re-run check.js (0 warn) and sizegate --projected, re-render the turntables into ${S}/shots/assets/${id}/ and look at them yourself. Update ${S}/notes/${id}.md (critique round ${round}: fixed / rejected with reason; new self-critique). Commit with the trailer:\n${trailer}\nand append "<time> ${id} FIXED${round} <sha>" to ${S}/notes/STATUS.
Return the same report format as before (per asset name, tris, bytes, res, turntable paths; commits; results; open issues).`
const checkPrompt = (id, report) => `Contract check (do NOT edit files) of Blender asset package ${id}: cd /home/user/wt/${id}; source ${S}/bin/env.sh; export PKG=${id}-chk. Report:\n${report}\n
Verify: (1) git diff --stat $(git merge-base HEAD e3/int)..HEAD touches only the package's OWNS paths (${pkgPrompt(id)}); (2) node source/assets/check.js on its folders PASS with 0 warnings and empties within 1 mm of the code constants; (3) node tools/sizegate.js --projected within cap; (4) every node/empty name the consumers use still exists (grep the consumers in /home/user/wt/P11 /home/user/wt/P12 /home/user/wt/P13 /home/user/wt/P14 and in e3/int source for G.assets.gltf / G.useModel / getObjectByName calls with this package's asset names); (5) no built outputs committed; (6) the worktree is clean and everything is committed. Return 'CONTRACT OK' or a numbered list of defects (file, problem, fix).`
const results = await pipeline(ids,
  (id) => agent(buildPrompt(id), { label: 'build:' + id, phase: 'Build' }),
  (b, id) => agent(critiquePrompt(id, b, 1), { label: 'crit1:' + id, phase: 'Critique 1' }).then(c => ({ b, c })),
  ({ b, c }, id) => agent(fixPrompt(id, b, c, 1), { label: 'fix1:' + id, phase: 'Fix 1' }),
  (f1, id) => agent(critiquePrompt(id, f1, 2), { label: 'crit2:' + id, phase: 'Critique 2' }).then(c => ({ f1, c })),
  ({ f1, c }, id) => agent(fixPrompt(id, f1, c, 2), { label: 'fix2:' + id, phase: 'Fix 2' }),
  (f2, id) => agent(checkPrompt(id, f2), { label: 'check:' + id, phase: 'Check' }).then(k => ({ id, final: f2, check: k })),
)
return results

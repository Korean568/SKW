export const meta = {
  name: 'e3-packages',
  description: 'Engine-3 runner: implement work packages from packages.json (build → review → fix), each in its own worktree /home/user/wt/<id>',
  phases: [{ title: 'Build' }, { title: 'Review' }, { title: 'Fix' }],
}
const S = '/tmp/claude-0/s/018716158753/scratchpad/three'
const ids = args.ids
const promptOf = (id) => {
  const parts = id.split('+')
  const head = parts.length > 1
    ? `You implement packages ${parts.join(' then ')} in sequence as ONE agent (the second package continues in the SAME worktree /home/user/wt/${parts[0]} and branch e3/${parts[0]}). After finishing ${parts[0]}, commit and append a line "<time> ${parts[0]} READY <sha>" to ${S}/notes/STATUS, then continue with the next package and append its READY line too.`
    : `You implement package ${id}. When done, commit and append a line "<time> ${id} READY <sha>" to ${S}/notes/STATUS.`
  return `${head}
Your complete instructions are the "prompt" field of the package object(s) with id ${parts.map(p => '"' + p + '"').join(' / ')} in ${S}/packages.json — read them with: python3 -c "import json;[print(x['prompt']) for x in json.load(open('${S}/packages.json')) if x['id'] in (${parts.map(p => "'" + p + "'").join(',')},)]"  and follow them exactly (they reference ${S}/DESIGN.md, the study reports and the helper scripts). Respect the heavy-job locks (h / hx) — the machine has only 4 cores shared by ~10 agents.
Extra rules from the lead: never push; commit work-in-progress in your worktree at least every ~45 minutes (message starting 'WIP <id>:' with the two trailer lines) so nothing is lost if the session machine is replaced; never edit files outside your package's "owns" list; if blocked by a missing dependency, implement against the interface in DESIGN.md with a stub and say so. If you find a design defect, note it in ${S}/notes/ISSUES.md (append) and choose the safest fix inside your files.
${args.extra ? '\nEXTRA FROM THE LEAD: ' + args.extra : ''}
Return: worktree, branch, commits (sha + title), acceptance-command results, open issues.`
}
const results = await pipeline(ids,
  (id) => agent(promptOf(id), { label: 'build:' + id, phase: 'Build' }),
  (b, id) => agent(`Time-boxed (≈15 min) adversarial code review of engine-3 package ${id}. The implementer reported:\n${b}\n\nRead its package prompt(s) in ${S}/packages.json (id(s) ${id.split('+').join(', ')}) and the relevant parts of ${S}/DESIGN.md, then review the diff: cd /home/user/wt/${id.split('+')[0]} && git diff $(git merge-base HEAD e3/int)..HEAD. Hunt for real bugs: broken contracts other packages/tests rely on (exact API names in DESIGN.md), files edited outside the package's "owns" list, Ship War byte-identity risk, WebGL2-backend breakage, headless step-mode breakage, Math.random use, console warnings/errors, leaks, missing acceptance evidence. Do NOT edit files. Return a numbered list of concrete defects (file:line, problem, fix) or 'NO DEFECTS'.`, { label: 'review:' + id, phase: 'Review' }).then(r => ({ b, r })),
  ({ b, r }, id) => /NO DEFECTS/.test(r) ? { id, b, r, f: 'no fixes needed' } : agent(`Fix the review findings for engine-3 package ${id} in its worktree /home/user/wt/${id.split('+')[0]} (branch e3/${id.split('+')[0]}). Implementer report:\n${b}\n\nReview:\n${r}\n\nFollow the package prompt(s) in ${S}/packages.json (ids ${id.split('+').join(', ')}) and its rules (source ${S}/bin/env.sh; export PKG=${id.split('+')[0]}; heavy-job locks). Verify each finding, fix the real ones, re-run the package's acceptance commands, commit (same trailer), append "<time> ${id.split('+')[0]} FIXED <sha>" to ${S}/notes/STATUS. Return fixed / rejected (why) / commits / acceptance results.`, { label: 'fix:' + id, phase: 'Fix' }).then(f => ({ id, b, r, f })),
)
return results

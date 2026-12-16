# python3 manifest_glb.py <id> [<id> ...]
# Rebuild manifest entries straight from the compressed glb files (node names / world positions / triangle counts),
# plus notes from src/<id>.py — used when a Blender run finished exporting but not the manifest step, and as an
# independent check that anchors and part pivots survived gltf-transform.
import json, os, re, struct, sys, ast
G = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def glb_json(p):
    b = open(p, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]
    return json.loads(b[20:20 + n])


def world(j):
    nodes = j['nodes']; par = {}
    for i, n in enumerate(nodes):
        for c in n.get('children', []): par[c] = i
    def pos(i):
        x = [0., 0., 0.]
        while i is not None:
            t = nodes[i].get('translation', [0, 0, 0]); x = [x[k] + t[k] for k in range(3)]; i = par.get(i)
        return [round(v, 4) for v in x]
    return nodes, par, pos


def tris(j):
    t = 0; nodes = j['nodes']
    for n in nodes:
        if 'mesh' in n:
            for pr in j['meshes'][n['mesh']]['primitives']:
                t += j['accessors'][pr['indices']]['count'] // 3 if 'indices' in pr else j['accessors'][pr['attributes']['POSITION']]['count'] // 3
    return t


def entry(gid):
    f0 = os.path.join(G, 'glb', gid + '.glb'); f1 = os.path.join(G, 'glb', gid + '_lod1.glb')
    j = glb_json(f0); nodes, par, pos = world(j)
    anchors = {n['name'][7:]: pos(i) for i, n in enumerate(nodes) if n.get('name', '').startswith('anchor_')}
    parts = sorted(n['name'] for n in nodes if n.get('name', '').startswith('part_'))
    pivots = {n['name']: pos(i) for i, n in enumerate(nodes) if n.get('name', '').startswith('part_')}
    sp = os.path.join(G, 'src', gid + '.py'); notes = None
    if os.path.exists(sp):
        m = re.search(r"^notes = \((.*?)\)\n", open(sp).read(), re.S | re.M)
        notes = ast.literal_eval('(' + m.group(1) + ')') if m else ''
    if notes is None:   # e.g. rpg7r is built by rpg7.py -- keep the notes already in the manifest
        notes = next((d.get('notes', '') for d in json.load(open(os.path.join(G, 'manifest.json'))) if d.get('id') == gid), '')
    e = dict(id=gid, file='glb/%s.glb' % gid, lod1='glb/%s_lod1.glb' % gid, tris0=tris(j), tris1=tris(glb_json(f1)) if os.path.exists(f1) else None,
             bytes=os.path.getsize(f0), bytes1=os.path.getsize(f1) if os.path.exists(f1) else None, anchors=anchors, parts=parts, pivots=pivots, notes=notes)
    if gid == 'm134': e['spin_r'] = .032
    return e


if __name__ == '__main__':
    p = os.path.join(G, 'manifest.json')
    data = json.load(open(p)) if os.path.exists(p) else []
    for gid in sys.argv[1:]:
        e = entry(gid); data = [d for d in data if d.get('id') != gid] + [e]
        print(json.dumps(e)[:400])
    order = ['m134', 'k14', 'rpg7', 'rpg7r', 'k2', 'tscope', 'k5', 'akm', 'syr', 'radio', 'k2c1', 'k2c', 'k2a', 'k7', 'm16', 'aug', 'bds', 'knife', 'nade', 'molo', 'cuff', 'hook', 'rope', 'fist']
    data.sort(key=lambda e: order.index(e['id']) if e['id'] in order else 99)
    with open(p, 'w') as f:
        f.write('[\n' + ',\n'.join(json.dumps(e, separators=(',', ':')) for e in data) + '\n]\n')

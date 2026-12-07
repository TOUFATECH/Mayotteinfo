# Lisse le modèle 3D de Nyora sans abîmer sa peinture : on lisse la forme (filtre de Taubin sur la topologie
# fusionnée, pour ne pas ouvrir les coutures de texture) et on repère les yeux pour poser des paupières.
import struct, json, sys, numpy as np, io
from PIL import Image
import trimesh
src, dst, yeux_out = sys.argv[1], sys.argv[2], sys.argv[3]
b = open(src, 'rb').read(); o = 12; J = B = None
while o < len(b):
    cl, ct = struct.unpack('<I4s', b[o:o+8]); ch = b[o+8:o+8+cl]; o += 8 + cl
    if ct == b'JSON': J = json.loads(ch)
    elif ct == b'BIN\x00': B = bytearray(ch)
prim = J['meshes'][0]['primitives'][0]; A = J['accessors']
def lire(i, n):
    a = A[i]; bv = J['bufferViews'][a['bufferView']]; off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
    return np.frombuffer(bytes(B[off:off + a['count'] * n * np.dtype(dt).itemsize]), dt).reshape(-1, n) if n > 1 else np.frombuffer(bytes(B[off:off + a['count'] * np.dtype(dt).itemsize]), dt), off
P, offP = lire(prim['attributes']['POSITION'], 3); P = P.astype(np.float64).copy()
I, _ = lire(prim['indices'], 1); F = I.reshape(-1, 3)
UV, _ = lire(prim['attributes']['TEXCOORD_0'], 2)
print('sommets', len(P), 'faces', len(F))
# topologie fusionnée (mêmes positions = même sommet)
cle = np.round(P * 1e5).astype(np.int64); _, inv = np.unique(cle, axis=0, return_inverse=True); inv = inv.ravel()
U = np.zeros((inv.max() + 1, 3)); np.add.at(U, inv, P); U /= np.bincount(inv)[:, None]
m = trimesh.Trimesh(U, inv[F], process=False)
avant = m.vertices.copy()
trimesh.smoothing.filter_taubin(m, lamb=0.5, nu=-0.53, iterations=int(sys.argv[4]) if len(sys.argv) > 4 else 12)
print('déplacement moyen', np.linalg.norm(m.vertices - avant, axis=1).mean() / (U[:, 1].max() - U[:, 1].min()))
P2 = np.asarray(m.vertices)[inv].astype(np.float32)
B[offP:offP + P2.nbytes] = P2.tobytes()
a = A[prim['attributes']['POSITION']]; a['min'] = P2.min(0).tolist(); a['max'] = P2.max(0).tolist()
if 'NORMAL' in prim['attributes']:
    del prim['attributes']['NORMAL']  # les normales lisses sont recalculées à l'affichage
# --- repérage des yeux : zones blanches de la texture sur la tête ---
img = J['images'][0]; bv = J['bufferViews'][img['bufferView']]; tex = Image.open(io.BytesIO(bytes(B[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]))).convert('RGB')
T = np.asarray(tex).astype(float); h, w = T.shape[:2]
px = np.clip((UV[:, 0] * (w - 1)).astype(int), 0, w - 1); py = np.clip((UV[:, 1] * (h - 1)).astype(int), 0, h - 1)
col = T[py, px]
C = (P2.min(0) + P2.max(0)) / 2; K = 1 / (P2[:, 1].max() - P2[:, 1].min()); q = (P2 - C) * K
blanc = (col.mean(1) > 172) & (col.max(1) - col.min(1) < 60) & (q[:, 1] > .2)
fonce = (col.max(1) < 90) & (q[:, 1] > .2)
yeux = []
for s in (-1, 1):
    sel = blanc & (np.sign(q[:, 0]) == s)
    if sel.sum() < 5: print('œil non trouvé', s); continue
    c = q[sel].mean(0)
    # on ajoute l'iris (foncé) proche du blanc pour centrer l'œil
    proche = fonce & (np.linalg.norm(q - c, axis=1) < .06)
    allq = np.vstack([q[sel], q[proche]]); c = allq.mean(0); r = np.percentile(np.linalg.norm(allq - c, axis=1), 92)
    # normale moyenne de la surface à cet endroit
    mm = trimesh.Trimesh(np.asarray(m.vertices), m.faces, process=False); vn = mm.vertex_normals[inv]
    n = vn[np.linalg.norm(q - c, axis=1) < r].mean(0); n /= np.linalg.norm(n)
    anneau = (np.linalg.norm(q - c, axis=1) > r * 1.25) & (np.linalg.norm(q - c, axis=1) < r * 1.7)
    peau = np.median(col[anneau & ~blanc & ~fonce], axis=0)
    yeux.append({'c': c.tolist(), 'r': float(r), 'n': n.tolist(), 'peau': '#%02x%02x%02x' % tuple(int(v) for v in peau), 'nb': int(sel.sum())})
print(json.dumps(yeux, indent=1))
json.dump(yeux, open(yeux_out, 'w'))
# réécriture du GLB
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4); B += b'\0' * ((4 - len(B) % 4) % 4)
out = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(B)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(B), b'BIN\x00') + bytes(B)
open(dst, 'wb').write(out); print('écrit', dst, len(out))

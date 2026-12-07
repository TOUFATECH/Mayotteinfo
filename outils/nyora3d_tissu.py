# Ajoute au modèle un poids « tissu » par sommet (le salouva) pour le faire flotter, calculé d'après les couleurs
# de la peinture puis adouci sur le maillage, et l'enregistre comme attribut _TISSU du GLB.
import struct, json, sys, numpy as np
from PIL import Image
src, tex_png, dst = sys.argv[1:4]
b = open(src, 'rb').read(); o = 12
while o < len(b):
    cl, ct = struct.unpack('<I4s', b[o:o+8]); ch = b[o+8:o+8+cl]; o += 8 + cl
    if ct == b'JSON': J = json.loads(ch)
    else: B = bytearray(ch)
pr = J['meshes'][0]['primitives'][0]; A = J['accessors']
def rd(i, n, dt=np.float32):
    a = A[i]; v = J['bufferViews'][a['bufferView']]; off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
    return np.frombuffer(bytes(B[off:off + a['count'] * n * np.dtype(dt).itemsize]), dt).reshape(-1, n)
P = rd(pr['attributes']['POSITION'], 3).astype(float); UV = rd(pr['attributes']['TEXCOORD_0'], 2); F = rd(pr['indices'], 1).reshape(-1, 3)
T = np.asarray(Image.open(tex_png).convert('RGB')).astype(float); h, w = T.shape[:2]
col = T[np.clip((UV[:, 1] * (h - 1)).astype(int), 0, h - 1), np.clip((UV[:, 0] * (w - 1)).astype(int), 0, w - 1)]
R, G, Bc = col.T
C = (P.min(0) + P.max(0)) / 2; K = 1 / (P[:, 1].max() - P[:, 1].min()); q = (P - C) * K
bande = (q[:, 1] > -.37) & (q[:, 1] < .1)
brut = (((Bc > R + 8) | ((R > 140) & (G < 115) & (Bc < 125))) & bande).astype(float)
# lissage sur le maillage (topologie fusionnée) pour inclure les motifs jaunes du tissu
cle = np.round(P * 1e5).astype(np.int64); _, inv = np.unique(cle, axis=0, return_inverse=True); inv = inv.ravel(); nU = inv.max() + 1
wU = np.zeros(nU); np.maximum.at(wU, inv, brut)
E = np.vstack([inv[F[:, [0, 1]]], inv[F[:, [1, 2]]], inv[F[:, [2, 0]]]]); E = np.vstack([E, E[:, ::-1]])
deg = np.bincount(E[:, 0], minlength=nU).astype(float)
for _ in range(8):
    acc = np.zeros(nU); np.add.at(acc, E[:, 0], wU[E[:, 1]]); wU = .5 * wU + .5 * acc / np.maximum(deg, 1)
x = np.clip((wU - .28) / .3, 0, 1); wU = x * x * (3 - 2 * x)
W = wU[inv].astype(np.float32)
W[~bande] = 0
print('sommets tissu', (W > .5).sum(), '/', len(W))
# nouvel attribut dans le buffer
B += b'\0' * ((4 - len(B) % 4) % 4); off = len(B); B += W.tobytes()
J['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': W.nbytes, 'target': 34962})
J['accessors'].append({'bufferView': len(J['bufferViews']) - 1, 'componentType': 5126, 'count': len(W), 'type': 'SCALAR', 'min': [float(W.min())], 'max': [float(W.max())]})
pr['attributes']['_TISSU'] = len(J['accessors']) - 1
J['buffers'][0]['byteLength'] = len(B)
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
out = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(B)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(B), b'BIN\x00') + bytes(B)
open(dst, 'wb').write(out); print('écrit', dst, len(out))

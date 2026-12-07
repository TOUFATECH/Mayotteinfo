# Génère un modèle 3D (GLB texturé) de Nyora à partir de son dessin validé, via des espaces Hugging Face
# (TRELLIS, Hunyuan3D). Lancé par .github/workflows/nyora3d.yml ; on essaie plusieurs services jusqu'à ce qu'un réponde.
import os, shutil, sys, traceback
from gradio_client import Client, handle_file
IMG = 'sources/nyora3d/nyora-face.png'
OUT = 'sources/nyora3d'
def garde(chemin, nom):
    if chemin and os.path.exists(chemin):
        shutil.copy(chemin, f'{OUT}/{nom}'); print('OK ->', nom, os.path.getsize(chemin)); return True
    return False
def premier_glb(res):
    vus = res if isinstance(res, (list, tuple)) else [res]
    for r in vus:
        if isinstance(r, dict): r = r.get('value') or r.get('path') or r.get('name')
        if isinstance(r, str) and r.lower().endswith(('.glb', '.gltf')) and os.path.exists(r): return r
    return None
def trellis(espace):
    c = Client(espace); print(c.view_api(return_format='str')[:3000])
    try: c.predict(api_name='/start_session')
    except Exception as e: print('start_session', e)
    img = handle_file(IMG)
    try: img2 = c.predict(img, api_name='/preprocess_image')
    except Exception as e: print('preprocess', e); img2 = img
    if isinstance(img2, str): img2 = handle_file(img2)
    api = c.view_api(return_format='str')
    if '/generate_and_extract_glb' in api:
        g = c.predict(img2, [], 7, 7.5, 12, 3, 12, 'stochastic', 0.7, 2048, api_name='/generate_and_extract_glb'); print('generate_and_extract_glb', g)
        return premier_glb(g)
    r = c.predict(image=img2, multiimages=[], seed=7, ss_guidance_strength=7.5, ss_sampling_steps=12, slat_guidance_strength=3, slat_sampling_steps=12, multiimage_algo='stochastic', api_name='/image_to_3d')
    g = c.predict(mesh_simplify=0.92, texture_size=2048, api_name='/extract_glb'); print('extract_glb', g)
    return premier_glb(g)
def hunyuan(espace):
    c = Client(espace); api = c.view_api(return_format='str'); print(api[:4000])
    for nom in ['/generation_all', '/shape_generation']:
        if nom not in api: continue
        sans_legende = 'predict(image,' in api
        try:
            if sans_legende:
                r = c.predict(handle_file(IMG), None, None, None, None, 30, 5, 7, 256, True, 8000, False, api_name=nom)
            else:
                r = c.predict(caption=None, image=handle_file(IMG), mv_image_front=None, mv_image_back=None, mv_image_left=None, mv_image_right=None,
                              steps=30, guidance_scale=5, seed=7, octree_resolution=256, check_box_rembg=True, num_chunks=8000, randomize_seed=False, api_name=nom)
        except Exception as e:
            print(nom, 'avec mots-clés :', e); r = c.predict(None, handle_file(IMG), None, None, None, None, 30, 5, 7, 256, True, 8000, False, api_name=nom)
        print(nom, r)
        vus = r if isinstance(r, (list, tuple)) else [r]
        glbs = []
        for x in vus:
            if isinstance(x, dict): x = x.get('value') or x.get('path')
            if isinstance(x, str) and x.lower().endswith('.glb') and os.path.exists(x): glbs.append(x)
        if glbs: return glbs[-1]  # la dernière sortie est la version texturée
    return None
essais = [('trellis-community/TRELLIS', trellis), ('JeffreyXiang/TRELLIS', trellis), ('tencent/Hunyuan3D-2.1', hunyuan), ('tencent/Hunyuan3D-2', hunyuan)]
ok = False
for espace, f in essais:
    print('=====', espace, flush=True)
    try:
        g = f(espace)
        if garde(g, 'nyora-' + espace.split('/')[0].lower() + '-hd.glb'): ok = True; break
    except Exception:
        traceback.print_exc()
print('RESULTAT', 'OK' if ok else 'AUCUN')

# Construit galerie/galerie.json : photos libres de droit (Wikimedia Commons) pour chaque lieu de la carte
# et pour chaque thème d'histoire. Lancé par .github/workflows/galerie.yml (Wikimedia n'est pas joignable ailleurs).
# Seules les licences libres sont gardées (CC0, domaine public, CC BY, CC BY-SA) avec auteur + licence pour l'attribution.
import json, math, re, time, urllib.parse, urllib.request
API = 'https://commons.wikimedia.org/w/api.php'
UA = {'User-Agent': 'MayotteToufatech/1.0 (https://mayotte.toufatech.com; carte culturelle)'}
LON0, LAT0, K, CS = 45.005, -12.625, 3000, math.cos(math.radians(12.83))
RAYON = {'village': 900, 'plage': 400, 'ilot': 700, 'lac': 700, 'recif': 600, 'pointe': 500, 'passe': 800, 'mosquee': 200, 'culture': 250}
MAXI = 6
EXCLU = re.compile(r'\b(map|carte|locator|location|logo|flag|drapeau|blason|coat of arms|diagram|graph|chart|signature|stamp|timbre|plan)\b', re.I)
LIBRE = re.compile(r'^(cc0|public domain|pd|cc[ -]by(-sa)?( \d\.\d)?.*|attribution.*)$', re.I)
# Thèmes d'histoires sans lieu précis : recherche par mots-clés dans Commons
THEMES = {
  'volcan': ['Fani Maoré', 'Mayotte volcano', 'Mayotte seismic swarm'],
  'ylang': ['ylang-ylang Mayotte', 'Cananga odorata Mayotte'],
  'barges': ['barge Mayotte', 'Mamoudzou Dzaoudzi ferry'],
  'laka': ['pirogue Mayotte', 'laka Mayotte', 'kwassa kwassa'],
  'chatouilleuses': ['Zéna M\'Déré', 'Chatouilleuses Mayotte'],
  'traditions': ['msindzano Mayotte', 'debaa Mayotte', 'mariage Mayotte'],
  'islam': ['mosquée Mayotte', 'Mayotte mosque'],
  'choungui': ['Mont Choungui'],
  'benara': ['Mont Bénara'],
  'andriantsoly': ['Andriantsoly'],
  'tsingoni': ['Tsingoni mosque', 'Tsingoni Mayotte'],
  'plages': ['plage Mayotte', 'Mayotte beach'],
  'nature': ['Mayotte lagoon', 'lagon Mayotte'],
  'sultans': ['Tsingoni mosque', 'Mayotte sultanate'],
  'montagnes': ['Mont Choungui', 'Mont Bénara', 'Mayotte mountain'],
  'dziani': ['Lac Dziani'],
}
def api(**p):
  p.update(format='json', formatversion='2')
  for essai in range(4):
    try:
      with urllib.request.urlopen(urllib.request.Request(API + '?' + urllib.parse.urlencode(p), headers=UA), timeout=40) as r:
        return json.load(r)
    except Exception as e:
      time.sleep(3 * (essai + 1))
  return {}
def propre(h):  # retire le HTML des métadonnées
  return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', h or '')).strip()[:120]
def infos(titres):
  out = []
  for i in range(0, len(titres), 40):
    d = api(action='query', titles='|'.join(titres[i:i+40]), prop='imageinfo', iiprop='url|mime|size|extmetadata', iiurlwidth=640)
    for pg in (d.get('query') or {}).get('pages', []):
      ii = (pg.get('imageinfo') or [None])[0]
      if not ii or ii.get('mime') not in ('image/jpeg', 'image/png', 'image/webp') or ii.get('width', 0) < 500: continue
      if EXCLU.search(pg['title']): continue
      m = ii.get('extmetadata') or {}
      lic = propre((m.get('LicenseShortName') or {}).get('value'))
      if not LIBRE.match(lic) or re.search(r'\bnd\b|\bnc\b', lic, re.I): continue
      out.append({'f': pg['title'][5:], 't': ii.get('thumburl'), 'u': ii.get('descriptionurl'),
                  'a': propre((m.get('Artist') or {}).get('value')) or 'Wikimedia Commons', 'l': lic,
                  'lu': (m.get('LicenseUrl') or {}).get('value', ''), 'd': propre((m.get('ImageDescription') or {}).get('value'))})
  return out
lieux = json.load(open('galerie/lieux.json'))
res, vus = {'lieux': {}, 'themes': {}}, set()
for x in lieux:
  if not x.get('xy') or x['t'] not in RAYON: continue
  lon = x['xy'][0] / (CS * K) + LON0; lat = LAT0 - x['xy'][1] / K
  d = api(action='query', list='geosearch', gscoord=f'{lat:.6f}|{lon:.6f}', gsradius=RAYON[x['t']], gsnamespace=6, gslimit=30)
  titres = [g['title'] for g in (d.get('query') or {}).get('geosearch', [])]
  photos = [p for p in infos(titres) if p['f'] not in vus][:MAXI]
  if photos:
    res['lieux'][x['slug']] = photos
    if x['t'] in ('mosquee', 'culture'): vus.update(p['f'] for p in photos)  # évite la même photo sur deux monuments voisins
  time.sleep(0.3)
for th, qs in THEMES.items():
  titres = []
  for q in qs:
    d = api(action='query', list='search', srsearch=q + ' filetype:bitmap', srnamespace=6, srlimit=12)
    titres += [s['title'] for s in (d.get('query') or {}).get('search', []) if s['title'] not in titres]
  photos = infos(titres)[:8]
  if photos: res['themes'][th] = photos
json.dump(res, open('galerie/galerie.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('lieux avec photos :', len(res['lieux']), '/', len(lieux), '· thèmes :', {k: len(v) for k, v in res['themes'].items()},
      '· photos :', sum(map(len, res['lieux'].values())))

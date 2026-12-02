# Traduit i18n/fr.json (liste de textes français) en anglais avec Argos Translate (hors ligne, gratuit).
# Écrit i18n/en.json : { "texte français": "English text" }. Les traductions déjà faites sont gardées.
import json,os,time
import argostranslate.package as P, argostranslate.translate as T
P.update_package_index()
pk=[p for p in P.get_available_packages() if p.from_code=='fr' and p.to_code=='en'][0]
P.install_from_path(pk.download())
fr=json.load(open('i18n/fr.json'))
en=json.load(open('i18n/en.json')) if os.path.exists('i18n/en.json') else {}
t0=time.time()
for i,s in enumerate(fr):
    if s in en:continue
    en[s]=T.translate(s,'fr','en')
    if i%50==0:print(i,len(fr),round(time.time()-t0),'s',flush=True)
json.dump(en,open('i18n/en.json','w'),ensure_ascii=False,indent=0)
print('fini',len(en))

# Mayotte Toufatech — carte interactive de Mayotte

Site : https://patrimoine-de-mayotte.com (aussi https://mayotte.toufatech.com)

Carte de Mayotte en plein écran, en une seule page HTML : 17 communes, 72 villages, 60 plages, îlots, passes, récif,
28 mosquées, 25 personnages historiques, 44 lieux culturels, chronologie, traditions, cuisine, quiz (100 questions),
story time, guide automatique avec voix, version anglaise. Les propositions et photos des visiteurs
ne sont publiées qu'après validation par l'administrateur.

## Contenu du dépôt

| Fichier | Rôle |
|---|---|
| `index.html` | Le site complet (HTML, CSS, JavaScript et données dans un seul fichier) |
| `robots.txt` | Autorise l'indexation par les moteurs de recherche |
| `assets/hippo/` | La mascotte (hippocampe mahorais) : coucou de l'accueil, bouton du guide, illustrations. Originaux en 1024 px dans `sources/hippocampe/` (non publiés) |
| `i18n/` | Version anglaise : `fr.json` (textes à traduire), `en.json` (traductions). Une action GitHub traduit automatiquement (Argos) chaque nouveau texte |
| `deploy/docker-compose.yml` | Projet Docker « mayotte » sur le VPS : clone ce dépôt et le sert, mise à jour toutes les 5 min |
| `assets/` | Icônes et manifeste (le site s'installe sur l'écran d'accueil du téléphone, en plein écran) |
| `deploy/sql/001_mayotte.sql` | Fonctions et stockage Supabase des contributions (à rejouer sans risque) |
| `deploy/sql-appliquer.yml` | Projet Docker ponctuel qui applique le SQL au Supabase du VPS |
| `deploy/caddy-ajout.yml` | Projet Docker ponctuel qui range `mayotte.toufatech.com` dans `/config/sites/` du Caddy de toufatech et le recharge sans coupure |

## Mettre à jour le site

Pousser sur `main` : le conteneur `mayotte-web` récupère la nouvelle version en 5 minutes maximum.

## Hébergement

- VPS Hostinger (KVM 8, Docker), Caddy du projet `toufatech` en frontal (ports 80/443, Let's Encrypt).
- DNS : enregistrement A `mayotte.toufatech.com` → IP du VPS (Cloudflare, non proxifié). `patrimoine-de-mayotte.com` : domaine Hostinger, A @ → IP du VPS, www → redirection vers le domaine nu. Bloc Caddy : `/config/sites/patrimoine-de-mayotte.com.caddy`.

## Administration

- Page `https://patrimoine-de-mayotte.com/#admin` (lien « Administration » sous le bandeau d'information).
- Seules les adresses de la table `public.mayotte_admins` peuvent valider. Ajouter une adresse :
  `insert into public.mayotte_admins(email) values ('adresse@exemple.com');`

## À faire

- Google AdSense : demande d'approbation du site, puis `ads.txt` et bandeau de consentement cookies (CMP certifiée Google).

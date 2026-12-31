# Mes prix

Application de courses pour comparer Netto et Carrefour, utilisée surtout sur téléphone (icône sur l'écran d'accueil). Elle ne dépend d'aucun service, sauf GitHub Pages pour l'adresse. **Tout ce qui arrive sur `main` est publié tout seul.**

## Façon de travailler
- Réponds en français, simplement et brièvement. Attends l'accord de l'utilisateur avant toute modification importante.
- Avant de publier : `npm install && npx playwright install chromium`, puis `npm test`. Ajoute un test pour chaque nouvelle règle.

## Interdits
- **Ce dépôt est public.** Jamais de vrais prix, sauvegardes, adresses, codes d'accès ou mots de passe, ni dans le code, ni dans les tests, ni dans les messages de commit. Les tests utilisent `tests/faux-prix.json`.
- Ne change pas les clés `prix-donnees`, `prix-synchro`, `prix-copie` du stockage local, ni le format des fiches, sans migration testée.
- Ne demande jamais à l'utilisateur son code GitHub ou son mot de passe.

## Règles décidées avec l'utilisateur
- Garder toutes les anciennes références et tous les anciens prix. Une promo s'archive, un article hors base se retire de la liste : rien ne s'efface.
- Pas de doublons : même magasin, même prix, même jour = une seule ligne.
- Prix normaux hors promotion et fidélité. Les promos sont à part.
- Les prix du Drive sont à part et ne comptent jamais dans la comparaison.
- Un prix ou un produit incertain est « À vérifier ». Ne jamais inventer un prix.
- Les équivalents entre magasins sont reliés seulement par l'utilisateur.
- La liste accepte un article absent de la base, sans prix ni fiche.

## Fichiers
Pas de framework ni d'étape de construction.
- `index.html` : styles, écrans, règles de calcul.
- `stockage.js` : enregistrement dans l'appareil, sauvegarde, import, fusion entre appareils (la fiche la plus récente gagne, complétée des prix de l'autre).
- `synchro.js` : synchronisation facultative et chiffrée, dans un dépôt GitHub privé.
- `sw.js` : fonctionnement sans internet. **Augmente le numéro de `C` à chaque publication.**

## Données
- `products/<id>` : `name`, `old` anciens noms, `cat` rayon, `note`, `habit` quantité habituelle, `lien` équivalent, `off` plus acheté, `annule` prix annulés, `prices` : `s` magasin (`N` ou `C`), `p` prix, `d` date, `q` et `u` format en kg, L, pièce ou m, `o` origine (`rayon`, `ticket`, `drive`), `v` à vérifier.
- `promos/<id>`, `stock/<id>` (reste à la maison et liste), `libre/<id>` (articles hors base).

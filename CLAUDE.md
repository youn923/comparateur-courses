# Mes prix

Application de courses, surtout à Netto, avec les prix de Carrefour à côté, utilisée sur un seul téléphone (icône sur l'écran d'accueil), sans synchronisation : l'utilisateur n'en veut pas. Elle ne dépend d'aucun service, sauf GitHub Pages pour l'adresse. **Tout ce qui arrive sur `main` est publié tout seul.**

## Façon de travailler
- Réponds en français, simplement et brièvement. Attends l'accord de l'utilisateur avant toute modification importante.
- Avant de publier : `npm install && npx playwright install chromium webkit`, puis `npm test`, et la même chose avec `MOTEUR=webkit`, le plus proche de Safari. Ajoute un test pour chaque nouvelle règle.

## Interdits
- **Ce dépôt est public.** Jamais de vrais prix, sauvegardes, adresses, codes d'accès ou mots de passe, ni dans le code, ni dans les tests, ni dans les messages de commit. Les tests utilisent `tests/faux-prix.json`.
- Ne change pas les clés `prix-donnees`, `prix-copie`, `prix-secours` du stockage local, ni le format des fiches, sans migration testée.
- Ne demande jamais à l'utilisateur son code GitHub ou son mot de passe.

## Règles décidées avec l'utilisateur
- Garder toutes les anciennes références et tous les anciens prix. Une promo s'archive, un article hors base se retire de la liste : rien ne s'efface.
- Pas de doublons : même magasin, même prix, même jour = une seule ligne.
- Prix normaux hors promotion et fidélité. Les promos sont à part.
- Les prix du Drive sont à part et ne comptent jamais dans la comparaison.
- Un prix ou un produit incertain est « À vérifier ». Ne jamais inventer un prix.
- Les équivalents entre magasins sont reliés seulement par l'utilisateur.
- Un prix très loin du dernier connu (plus de 3 fois) demande une confirmation. Ce sont de petites courses : aucun prix ne dépasse 100 €.
- Onglet « Articles » : un bouton « + » met l'article dans la liste, « ✓ » le retire. On ne demande jamais ce qu'il reste à la maison (« Chez moi », « Rien / Peu / Assez » retirés à sa demande).
- Apparence : « Les blocs », gris et vert, choisie par l'utilisateur. Chaque partie est une boîte fermée avec son titre dans une barre, et un vrai espace entre deux boîtes : rien ne doit paraître mélangé. Une seule couleur, le vert, pour le prix le moins cher et ce qu'on touche ; tout le reste est gris ou noir. Pas de grand fond blanc, pas de deuxième couleur, pas de couleur par magasin : le magasin est écrit en toutes lettres. Jamais noir et orange (c'est celle de « Mon budget »).
- Dans la liste, chaque article a un bouton « Retirer », avec « Annuler » juste après. Retirer n'efface ni le produit ni ses prix.
- Pas de barre de menu en bas : un bouton rond « Menu » montre les quatre écrans puis se referme, et un bouton à côté ouvre directement la liste. Dans la liste, le total prend sa place et « + Articles » ramène aux articles. Son chiffre est le nombre d'articles qui restent à prendre. Les deux s'effacent quand on descend et reviennent quand on remonte.
- « Comparer » montre toujours les deux prix côte à côte, le moins cher sur fond plein. Sans format connu, l'appli dit que ce n'est pas comparable.
- L'utilisateur fait presque toutes ses courses à Netto et ne peut pas faire deux magasins. L'appli s'ouvre donc sur Netto. Carrefour reste choisi 3 heures après le dernier geste, pour ne pas changer de magasin en pleines courses. Ne jamais proposer de répartir la liste entre les deux, ni réclamer des prix de Carrefour : « À compléter » et « À revérifier » ne comptent que Netto.
- Dans la liste, en haut : les articles de la liste qui ont augmenté dans le magasin choisi. La comparaison « Netto ou Carrefour ? » est une ligne fermée sous la liste. Ouverte, elle ne doit jamais paraître plus sûre qu'elle ne l'est : elle ne tranche pas si moins de la moitié des articles est comparée, ou si l'écart est de moins de 0,50 € ou de 2 %. Elle dit quels articles ne sont pas comparés et combien ont un prix de plus de 2 mois ou sans date.
- En bas de la liste, un seul gros total : ce qu'il y a à payer dans le magasin choisi.
- Rien ne doit être à moitié caché sous les boutons du bas. « Ajouter un prix » est dans le menu.
- Pour revenir à une ancienne version et récupérer les prix : voir `AIDE.md`.
- Le magasin est toujours visible : « Articles » montre seulement ceux du magasin choisi, avec leur prix. Dans la liste, un article connu seulement dans l'autre magasin est à part et n'entre pas dans le total du magasin choisi.
- La liste accepte un article absent de la base, sans prix ni fiche. À « Terminer », l'appli demande le prix de ceux qui sont dans le chariot : avec un prix, la fiche est créée ; laissé vide, l'article est seulement rangé.

## Fichiers
Pas de framework ni d'étape de construction.
- `index.html` : styles et structure. La règle CSP interdit tout script dans la page : le code va dans `app.js`.
- `app.js` : écrans et règles de calcul.
- `stockage.js` : enregistrement dans l'appareil, copie, import (la fiche la plus récente gagne, complétée des prix de l'autre), copie automatique du jour, données abîmées.
- `sw.js` : fonctionnement sans internet. **Augmente le numéro de `C` à chaque publication.**

## Données
- `products/<id>` : `name`, `old` anciens noms, `cat` rayon, `note`, `habit` quantité habituelle, `lien` équivalent, `off` plus acheté, `annule` prix annulés, `prices` : `s` magasin (`N` ou `C`), `p` prix, `d` date, `q` et `u` format en kg, L, pièce ou m, `o` origine (`rayon`, `ticket`, `drive`), `v` à vérifier.
- `promos/<id>`, `stock/<id>` (liste : `extra` dans la liste, `qty`, `done` ; `left` à `rien` ou `peu` vient d'une ancienne version et compte encore comme « dans la liste »), `libre/<id>` (articles hors base).

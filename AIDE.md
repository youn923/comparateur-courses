# En cas de problème

Tes prix sont seulement dans ton téléphone. Ce site ne les contient pas.

## Chaque mois
Dans l'appli : **Réglages**, puis **Faire une copie**. Range le fichier ailleurs que dans ce téléphone.

## L'appli est vide, ou tu as changé de téléphone
1. Ouvre l'appli à la même adresse.
2. Va dans **Réglages**, puis **Importer une copie**. Si l'appli est vide, touche **Importer mes prix**.
3. Choisis ta dernière copie : un fichier qui commence par « Sauvegarde_prix ».

Importer n'efface rien. Sans copie, les prix d'un téléphone perdu ne peuvent pas être retrouvés.

## La nouvelle version ne marche pas
1. **Ne supprime pas l'appli de ton téléphone : tu perdrais tes prix.**
2. Fais une copie si tu peux.
3. Ouvre ce projet avec Claude et écris : « Reviens à la version précédente de Mes prix, sans toucher à mes données. »
4. Ferme et rouvre l'appli deux fois.

## Pour l'IA qui fait le retour en arrière
- Annule le dernier envoi avec `git revert`. Pas de réécriture de l'historique ni d'envoi forcé.
- Donne à `C`, dans `sw.js`, un numéro plus grand que tous les précédents, même pour revenir en arrière. Sinon, le téléphone garde la mauvaise version.
- Ne touche pas au format des fiches ni aux clés `prix-donnees`, `prix-copie`, `prix-secours`.
- Lance les tests sur les deux moteurs, puis demande l'accord avant de publier.

# Règles générales — Pipeline

Ces règles s'appliquent à toutes les couches, en complément de `INTENT.md` et des règles propres à chaque couche.

## Simplicité

Ajouter seulement ce qui est nécessaire à la demande. Éviter les fonctionnalités, dépendances et abstractions anticipées sans besoin confirmé.

## Confidentialité et protection des données

Ne jamais commiter ni publier de secret, fichier d'environnement sensible, base contenant des données personnelles ou données de contact réelles. Utiliser uniquement des données fictives dans les exemples et les tests. Vérifier les fichiers destinés au dépôt avant tout envoi.

L'absence de compte utilisateur est un choix de la première version ; avant d'utiliser de vrais contacts dans une application accessible à distance, définir et vérifier avec Solife une protection adaptée de l'accès et des données. La visibilité du dépôt GitHub et celle de l'application sont deux sujets distincts.

## Accessibilité et clarté

Associer un libellé aux champs, permettre les interactions au clavier, rendre le focus visible et utiliser des contrastes lisibles. Ne pas transmettre une information uniquement par la couleur. Afficher des messages compréhensibles.

## États et fiabilité

Pour chaque interaction concernée, prévoir les états pertinents : chargement, absence de données, réussite et erreur. Ne jamais annoncer qu'une donnée est sauvegardée avant confirmation de l'enregistrement ; signaler clairement les erreurs et les données non conservées.

## Préserver l'existant

Ne pas supprimer ni modifier des données ou fonctions sans nécessité liée à la demande. Signaler les changements importants et demander l'accord avant les opérations sensibles ou la publication.

## Vérification

Avant d'annoncer un travail terminé, exécuter les vérifications adaptées au changement, notamment les tests, le lint et la compilation lorsqu'ils sont concernés. Signaler tout échec, avertissement ou contrôle non réalisé ; ne pas présenter un test réussi comme preuve d'un comportement qu'il ne couvre pas.

## Comment vérifier

- Relire le périmètre et les fichiers modifiés : ils correspondent à la demande et ne contiennent ni secrets ni données personnelles réelles.
- Contrôler les libellés, le focus, le clavier et les contrastes des interfaces modifiées ; vérifier les états de chargement, vide, réussite et erreur lorsqu'ils s'appliquent.
- Tester les actions de sauvegarde et leurs échecs lorsqu'elles existent ; distinguer explicitement une démonstration temporaire d'un stockage durable.
- Lancer `pnpm test`, `pnpm lint` et `pnpm build` pour les modifications de code concernées, puis rapporter les résultats et les limites des vérifications.
- Avant toute mise en ligne ou utilisation de vrais contacts, faire valider et tester la protection choisie pour l'accès et les données.

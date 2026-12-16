# Règle — Données

La couche données est la seule couche qui communique avec la base de données. La présentation et les services ne doivent pas ouvrir de connexion ni exécuter de requêtes directement.

Les détails du stockage, comme l'ouverture de SQLite et les requêtes SQL, restent dans `data/`. La couche expose aux services les opérations prévues par le contrat convenu ; la présentation ne dépend ni de ce stockage ni de son pilote. L'accès aux données s'exécute côté serveur, pas dans le code envoyé au navigateur.

Toute valeur externe utilisée dans une requête SQL doit être passée comme paramètre, jamais insérée par concaténation ou interpolation. Avec `node:sqlite`, utiliser par exemple `db.prepare("SELECT * FROM contacts WHERE nom = ?").all(nom)`. Si une partie de la requête ne peut pas être paramétrée, comme un nom de colonne pour le tri, la choisir exclusivement dans une liste fixe autorisée ; ne jamais y insérer directement une saisie.

Exemple : `data/sqlite.ts` ouvre aujourd'hui une connexion SQLite ; cela ne signifie pas que les contacts de la démonstration sont persistés. Ne jamais commiter une base locale contenant des données personnelles ni des secrets de connexion.

## Comment vérifier

- Relire les imports et appels liés à la base dans `app/`, `components/`, `services/` et `data/` : les connexions et requêtes doivent rester dans `data/`.
- Lancer `pnpm test` pour vérifier les tests existants, notamment ceux de la couche données.
- Pour toute nouvelle persistance, tester avec une base isolée que les données sont retrouvées après fermeture et réouverture ; ne pas utiliser de données réelles dans les tests.
- Relire chaque requête pour vérifier la liaison des valeurs externes aux paramètres et tester les valeurs contenant des caractères spéciaux. Une recherche de texte ou un test unique ne prouve pas l'absence de toute injection.
- Vérifier par revue les dépendances entre couches : un test réussi ne démontre pas à lui seul qu'aucun accès direct à la base n'existe ailleurs.

# Règle — Service

La couche service porte les règles métier. Pour chaque nouveau comportement métier ou changement de comportement, écrire d'abord un test qui décrit le résultat attendu ; vérifier qu'il échoue pour la bonne raison avant d'écrire le code minimal qui le fait passer.

Les services ne dépendent pas du rendu React et ne communiquent pas directement avec la base : lorsqu'ils ont besoin de données persistantes, ils passent par un contrat de données. Le détail de ce contrat est défini avec la fonctionnalité, sans imposer aujourd'hui une implémentation ou un fournisseur de base.

Pour tester un service qui dépend d'un stockage, lui fournir une implémentation fictive de ce contrat, par exemple un dépôt en mémoire créé pour le test. Tester le résultat métier, y compris les cas limites et erreurs pertinents, sans connexion à une base réelle. Tester séparément l'adaptateur réel avec une base locale isolée. Cette technique s'applique lorsqu'un tel contrat est nécessaire : ne pas inventer un dépôt pour une fonction pure qui n'en utilise pas.

Exemple : une règle qui décide si un contact doit être relancé aujourd'hui appartient au service ; elle est testée sur des dates choisies avant son implémentation. Cet exemple décrit une règle future, pas une fonctionnalité déjà disponible.

## Comment vérifier

- Relire les changements dans `services/` et vérifier qu'ils contiennent les règles métier, plutôt que de les placer dans l'interface ou l'accès aux données.
- Pour un nouveau comportement, exécuter son test avant l'implémentation et constater l'échec attendu, puis le relancer après l'implémentation et constater sa réussite.
- Vérifier que les tests métier n'ont pas besoin d'ouvrir l'interface ni une base réelle. Tester séparément l'adaptateur de données et ses interactions avec la base.
- Si un service utilise un contrat de données, vérifier avec un faux dépôt que le comportement métier répond aux cas attendus ; contrôler aussi la gestion d'une erreur du dépôt lorsque pertinente.
- Lancer `node tests/eslint-boundaries.check.mjs` pour vérifier les cas prévus des restrictions d'imports ; les imports calculés, transitifs et autres pilotes ne sont pas tous couverts.
- Lancer `pnpm test`. Un test qui passe après coup ne prouve pas, à lui seul, qu'il a été écrit avant le code.

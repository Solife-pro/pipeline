# Règle — Présentation

La couche présentation affiche l'interface et transmet les actions à la couche service. Pour les appels entre couches du projet, elle appelle uniquement la couche service : elle n'accède pas directement à la couche données ni à la base.

Elle utilise uniquement les composants du design system du projet. Les couleurs doivent provenir des variables du thème ; aucune couleur ne doit être écrite en dur dans les composants de présentation. La planche autonome `design-options.html` est une archive de comparaison des propositions visuelles, pas une interface de l'application : ses couleurs de démonstration peuvent être définies en dur.

Les composants gèrent l'affichage, les saisies et les interactions visuelles ; ils délèguent les décisions métier aux services. Ils ne construisent ni requêtes SQL ni connexions SQLite. Les bibliothèques nécessaires au rendu, comme React et Next.js, restent utilisables.

Exemple : le formulaire transmet les informations d'un contact au service ; il ne détermine pas lui-même les règles de relance et ne lit pas la base. Pour une couleur, utiliser un token du thème comme `bg-primary`, pas une valeur comme `#175740` dans le composant.

## Comment vérifier

- Relire les imports et les appels dans `app/` et `components/` : aucun accès direct à `data/` ni à un client ou une requête de base de données.
- Examiner les éléments d'interface : ils utilisent les composants du design system ; les couleurs viennent des variables du thème et ne sont pas codées en dur.
- Chercher aussi les couleurs littérales dans les classes et styles des composants ; exclure le fichier de définition du thème `app/globals.css`, où les valeurs des variables sont définies.
- Ouvrir `/design-system` pour examiner les exemples Atelier en clair et sombre, notamment les champs et les boutons. Cette vitrine n'est pas un audit complet d'accessibilité.
- Exécuter `node tests/eslint-boundaries.check.mjs` pour vérifier les cas prévus par les garde-fous d'imports et les appels directs `fetch(...)`, `window.fetch(...)` et `globalThis.fetch(...)` dans `app/lot-1/page.tsx` et `carte-persistante.tsx`. Ce contrôle ne détecte pas les références à `fetch` transmises en argument, les alias, propriétés calculées ou autres moyens réseau et ne couvre pas les autres fichiers de présentation ; les imports calculés, dépendances transitives et pilotes de base ne sont pas tous détectés. Le mécanisme de création existant transmet encore `fetch` à `app/lot-1/client.ts`.
- Lancer `pnpm lint` et `pnpm test`. Ces commandes ne garantissent pas, à elles seules, le respect de cette règle : la revue reste nécessaire.

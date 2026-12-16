---
name: lot-cohorte
description: Traiter un lot Pipeline en suivant la méthode Cohorte : plan validé, TDD et revue.
---

# Lot Cohorte

Méthode adaptée de la ressource `18-lot-SKILL.md` de la leçon « Traiter un lot » (Ultra). Prendre en argument le numéro du lot ; demander s'il manque.

## Préparer

- Vérifier la branche et l'état Git ; travailler sur `dev` sans écraser les changements existants. Vérifier la situation par rapport à `main`, sans pull ni fusion automatique.
- Lire le lot dans `lots.md`, `INTENT.md` et les règles applicables présentes dans le dépôt (`AGENTS.md`, `rules/`, et `.claude/rules/` si disponible).

## Planifier et attendre

- Décrire les tâches par couche : présentation, service, données.
- Associer à chaque critère d'acceptation les tests et couches concernés ; signaler les ambiguïtés.
- Arrêter et attendre la validation du plan avant de coder.

## Exécuter en TDD

- Écrire d'abord les tests des trois couches, lancer `pnpm test`, conserver et montrer la sortie rouge réelle avant le code ; distinguer erreur d'import et assertion rouge.
- Écrire le code du lot, puis lancer les tests jusqu'à réussite. Ne pas ajouter de fonctionnalité hors lot sans accord.
- Vérifier les critères et les règles ; un seul commit pour le lot : `feat(lot-N): <titre du lot>`. Une correction ultérieure utilise `fix(lot-N): <description>`.

## Revoir et proposer

- Présenter les preuves par critère, la sortie rouge, la sortie verte et les limites. Vérifier que les résultats correspondent au commit à proposer.
- Proposer une PR de `dev` vers `main` une fois les conditions remplies, et obtenir l'accord avant publication. Ne pas la fusionner automatiquement : la décision appartient à Solife.

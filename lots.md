# Lots — Pipeline

Chaque lot correspond à un parcours utilisable de l'interface jusqu'aux données. L'aperçu actuel fonctionne en mémoire : les contacts ne sont pas encore sauvegardés durablement.

## Lot 1 · Ajouter un contact et le retrouver

Je saisis le nom d'un contact et je l'ajoute à ma liste. Je peux ensuite fermer ou redémarrer l'application et retrouver ce contact.

- [ ] Étant donné un nom renseigné, quand j'ajoute le contact, alors il apparaît dans la liste.
- [ ] Étant donné un nom vide, quand je tente l'ajout, alors un message m'indique ce qu'il faut compléter.
- [ ] Étant donné un contact ajouté, quand je redémarre l'application, alors je le retrouve.
- [ ] Si l'enregistrement échoue, alors l'application m'en informe au lieu d'annoncer un succès.

## Lot 2 · Compléter et corriger les informations d'un contact

J'ouvre la fiche d'un contact existant pour ajouter ou corriger son entreprise, ses coordonnées et ses notes. Les modifications restent disponibles après redémarrage.

- [ ] Quand j'ouvre la modification d'une fiche, alors ses informations actuelles sont affichées.
- [ ] Quand je modifie et enregistre ses informations, alors la fiche affiche les nouvelles valeurs.
- [ ] Quand j'annule une modification, alors les valeurs précédentes restent inchangées.
- [ ] Après redémarrage, je retrouve les modifications enregistrées.

## Lot 3 · Supprimer une fiche contact

Je choisis de supprimer une fiche dont je n'ai plus besoin. Avant la suppression définitive, l'application me demande une confirmation pour éviter une erreur.

- [ ] Étant donné une fiche existante, quand je demande sa suppression, alors une confirmation s'affiche.
- [ ] Quand j'annule, alors la fiche et ses informations restent inchangées.
- [ ] Quand je confirme, alors la fiche disparaît de la liste.
- [ ] Après redémarrage de l'application, la fiche supprimée ne réapparaît pas.
- [ ] Si la suppression échoue, alors la fiche reste présente et un message m'informe de l'erreur.

## Lot 4 · Donner une priorité à un contact

Je choisis une priorité haute, normale ou basse pour savoir quels contacts traiter en premier. Je peux la modifier directement dans la fiche.

- [ ] Quand j'attribue une priorité à un contact, alors elle apparaît sur sa fiche.
- [ ] Quand je change cette priorité et enregistre, alors la nouvelle valeur remplace l'ancienne.
- [ ] La modification d'un contact ne change pas la priorité d'un autre.
- [ ] Après redémarrage, je retrouve la priorité enregistrée.

## Lot 5 · Faire avancer un contact dans la prospection

J'attribue une étape à un contact, puis je la modifie au fil de nos échanges. Je peux voir les contacts regroupés ou filtrés par étape.

- [ ] Quand j'attribue une étape à un contact, alors elle est visible sur sa fiche.
- [ ] Quand je change son étape et enregistre, alors la nouvelle étape apparaît.
- [ ] Quand je sélectionne une étape dans la vue, alors je vois les contacts correspondants.
- [ ] Après redémarrage, chaque contact conserve son étape.

## Lot 6 · Planifier et voir les relances du jour

Je définis une date de prochaine relance pour un contact. Je retrouve ensuite les contacts à relancer aujourd'hui dans une vue dédiée.

- [ ] Quand j'enregistre une date de relance, alors elle apparaît sur la fiche du contact.
- [ ] Un contact dont la date de relance est aujourd'hui apparaît dans « À relancer aujourd'hui ».
- [ ] Un contact dont la relance est prévue un autre jour n'apparaît pas dans cette vue.
- [ ] Après redémarrage, les dates de relance enregistrées sont conservées.

## Point technique transversal

L'intention prévoit de pouvoir tester le passage à une base hébergée sans modifier la présentation ni la logique métier. La séparation des couches doit être prise en compte dès le premier lot ; le test de remplacement de l'adaptateur reste à concevoir et à vérifier. Aucune base hébergée n'est encore choisie ou provisionnée.

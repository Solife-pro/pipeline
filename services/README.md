# Logique métier

Cette couche accueillera les règles métier. Elle ne communique pas directement avec SQLite ; elle devra dépendre d'une interface de données lorsque les fonctionnalités seront définies.

`fiches-client.ts` et `contacts-client.ts` sont les adaptateurs HTTP côté navigateur pour la carte et la lecture de la liste : ils transmettent les requêtes à l'API, qui appelle les services métier côté serveur. Ils ne communiquent pas directement avec la base. La création utilise encore son mécanisme client existant dans `app/lot-1/client.ts`.

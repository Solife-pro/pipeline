# Intention — Pipeline

## Produit

Je veux une application simple pour suivre ma prospection, que j'utilise seul. Je peux y noter mes contacts, voir où j'en suis avec chacun et savoir qui relancer aujourd'hui.

## Architecture

Je veux une application organisée en trois parties : l'affichage, la logique métier et les données. Seule la partie données communique avec la base.

Les données doivent rester faciles à transférer vers une base hébergée. La logique métier doit pouvoir être vérifiée par des tests.

## Contraintes

- L'application utilise Next.js et les composants shadcn.
- Elle est prévue pour être déployée sur Vercel.
- Elle est destinée à un seul utilisateur.

## Hors périmètre

Pour cette première version, je ne veux pas de connexion par compte, de gestion des droits ni de mode multi-utilisateur.

## Critères d'acceptation

- Je peux ajouter un contact et le retrouver dans la liste.
- Après le redémarrage de l'application, les contacts que j'ai ajoutés sont toujours présents.
- Je peux faire avancer un contact d'une étape à une autre et constater sa nouvelle étape.
- Je peux voir les contacts à relancer aujourd'hui.
- Le passage à une base hébergée peut être testé sans modification des parties affichage et logique métier.

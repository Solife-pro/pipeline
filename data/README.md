# Données

Cette couche contient l'accès SQLite local, côté serveur. `openDatabase` ouvre explicitement le chemin fourni et renvoie une connexion à fermer après usage. Aucun schéma ni contact n'est créé automatiquement. Les tests utilisent une base temporaire.

La base locale n'est pas une solution de persistance sur Vercel : un adaptateur hébergé et son contrat restent à définir et à tester avant le déploiement. Ne pas placer de données personnelles dans le dépôt Git.

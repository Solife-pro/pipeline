This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Essai local et limites de déploiement

Lance le projet avec `pnpm dev` et ouvre l'URL locale affichée par le serveur. L'accueil est une démonstration en mémoire : ses données disparaissent au rechargement. Le parcours persistant d'essai est accessible sur `/lot-1` et utilise un fichier SQLite local.

**Utilise uniquement des données fictives.** L'application et ses routes de données ne disposent pas encore d'une protection d'accès adaptée aux vrais contacts ; ne les expose pas publiquement en l'état. Un dépôt GitHub privé ne protège pas une application déployée.

**La persistance actuelle ne fonctionne pas sur Vercel.** L'adaptateur SQLite local refuse explicitement les opérations dans cet environnement. Un stockage hébergé durable, sa migration et une protection d'accès restent à choisir et à vérifier avant toute mise en ligne ou utilisation réelle. Voir les issues #12 et #13.

import { DatabaseSync } from "node:sqlite";

// La connexion est ouverte explicitement, uniquement côté serveur.
export function openDatabase(path: string): DatabaseSync {
  return new DatabaseSync(path);
}

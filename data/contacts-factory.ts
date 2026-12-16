import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { Contact, ContactsRepository } from "../services/contacts";
import { openDatabase } from "./sqlite";
import { creerDepotContacts } from "./contacts-sqlite";
import { depotsDistants } from "./libsql";

export function creerDepotLocal(path: string): ContactsRepository {
  const distant = depotsDistants();
  if (distant) return distant.contacts;
  const chemin = resolve(path);
  async function operation<T>(action: (depot: ContactsRepository) => Promise<T>): Promise<T> {
    if (process.env.VERCEL) throw Object.assign(new Error("Stockage local non disponible sur Vercel"), { code: "STOCKAGE_LOCAL_REFUSE" });
    mkdirSync(dirname(chemin), { recursive: true });
    const db = openDatabase(chemin);
    try { return await action(creerDepotContacts(db)); } finally { db.close(); }
  }
  return {
    ajouter: (nom, id, details): Promise<Contact> => operation((depot) => details === undefined ? depot.ajouter(nom, id) : depot.ajouter(nom, id, details)),
    lister: (): Promise<Contact[]> => operation((depot) => depot.lister()),
  };
}

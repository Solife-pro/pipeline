import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { Contact, ContactsRepository } from "../services/contacts";

export function creerDepotContacts(db: DatabaseSync): ContactsRepository {
  db.exec("CREATE TABLE IF NOT EXISTS contacts_lot1 (id TEXT PRIMARY KEY, nom TEXT NOT NULL)");
  return {
    async ajouter(nom) {
      const contact = { id: randomUUID(), nom };
      db.prepare("INSERT INTO contacts_lot1 (id, nom) VALUES (?, ?)").run(contact.id, contact.nom);
      return contact;
    },
    async lister() {
      return db.prepare("SELECT id, nom FROM contacts_lot1 ORDER BY rowid").all().map((row): Contact => {
        if (typeof row.id !== "string" || typeof row.nom !== "string") throw new Error("Données de contact invalides");
        return { id: row.id, nom: row.nom };
      });
    },
  };
}

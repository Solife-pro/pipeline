import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { ConflitIdentifiant, type Contact, type ContactsRepository } from "../services/contacts";

export function creerDepotContacts(db: DatabaseSync): ContactsRepository {
  db.exec("CREATE TABLE IF NOT EXISTS contacts_lot1 (id TEXT PRIMARY KEY, nom TEXT NOT NULL)");
  return {
    async ajouter(nom, id = randomUUID()) {
      const contact = { id, nom };
      db.prepare("INSERT INTO contacts_lot1 (id, nom) VALUES (?, ?) ON CONFLICT(id) DO NOTHING").run(contact.id, contact.nom);
      const ligne = db.prepare("SELECT nom FROM contacts_lot1 WHERE id = ?").get(id);
      if (!ligne || ligne.nom !== nom) throw new ConflitIdentifiant();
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

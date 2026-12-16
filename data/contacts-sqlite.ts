import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { ConflitIdentifiant, CreationSupprimee, CreationModifiee, type Contact, type ContactsRepository } from "../services/contacts";

export function creerDepotContacts(db: DatabaseSync): ContactsRepository {
  db.exec("PRAGMA busy_timeout = 5000");
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec("CREATE TABLE IF NOT EXISTS contacts_lot1 (id TEXT PRIMARY KEY, nom TEXT NOT NULL)");
    const existe = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get("contacts_creations");
    if (!existe) {
      db.exec("CREATE TABLE contacts_creations (id TEXT PRIMARY KEY, statut TEXT NOT NULL CHECK(statut IN ('actif', 'modifie', 'supprime')))");
      db.exec("INSERT INTO contacts_creations (id, statut) SELECT id, 'actif' FROM contacts_lot1");
    } else if (db.prepare("PRAGMA table_info(contacts_creations)").all().some(col => col.name === "nom_initial")) {
      db.exec("ALTER TABLE contacts_creations RENAME TO contacts_creations_ancienne");
      db.exec("CREATE TABLE contacts_creations (id TEXT PRIMARY KEY, statut TEXT NOT NULL CHECK(statut IN ('actif', 'modifie', 'supprime')))");
      db.exec("INSERT INTO contacts_creations SELECT c.id, CASE WHEN f.id IS NULL THEN 'supprime' WHEN f.nom <> c.nom_initial THEN 'modifie' ELSE 'actif' END FROM contacts_creations_ancienne c LEFT JOIN contacts_lot1 f ON f.id = c.id");
      db.exec("DROP TABLE contacts_creations_ancienne");
    }
    db.exec("CREATE TRIGGER IF NOT EXISTS contacts_creation_nom_modifie AFTER UPDATE OF nom ON contacts_lot1 WHEN OLD.nom <> NEW.nom BEGIN UPDATE contacts_creations SET statut = 'modifie' WHERE id = NEW.id AND statut = 'actif'; END");
    db.exec("CREATE TRIGGER IF NOT EXISTS contacts_creation_supprime AFTER DELETE ON contacts_lot1 BEGIN UPDATE contacts_creations SET statut = 'supprime' WHERE id = OLD.id; END");
    db.exec("COMMIT");
  } catch (error) { db.exec("ROLLBACK"); throw error; }
  return {
    async ajouter(nom, id = randomUUID()) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const creation = db.prepare("SELECT statut FROM contacts_creations WHERE id = ?").get(id);
        if (creation) {
          if (creation.statut === "supprime") throw new CreationSupprimee();
          if (creation.statut === "modifie") throw new CreationModifiee();
          if (creation.statut !== "actif") throw new Error("État de création invalide");
          const ligne = db.prepare("SELECT nom FROM contacts_lot1 WHERE id = ?").get(id);
          if (!ligne) throw new CreationSupprimee();
          if (ligne.nom !== nom) throw new ConflitIdentifiant();
        } else {
          db.prepare("INSERT INTO contacts_creations (id, statut) VALUES (?, 'actif')").run(id);
          db.prepare("INSERT INTO contacts_lot1 (id, nom) VALUES (?, ?)").run(id, nom);
        }
        db.exec("COMMIT");
        return { id, nom };
      } catch (error) { db.exec("ROLLBACK"); throw error; }
    },
    async lister() {
      return db.prepare("SELECT id, nom FROM contacts_lot1 ORDER BY rowid").all().map((row): Contact => {
        if (typeof row.id !== "string" || typeof row.nom !== "string") throw new Error("Données de contact invalides");
        return { id: row.id, nom: row.nom };
      });
    },
  };
}

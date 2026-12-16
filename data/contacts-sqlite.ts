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
    async ajouter(nom, id = randomUUID(), details) {
      db.exec("BEGIN IMMEDIATE");
      try {
        if (details) {
          if (!db.prepare("PRAGMA table_info(contacts_lot1)").all().some(col => col.name === "version")) db.exec("ALTER TABLE contacts_lot1 ADD COLUMN version INTEGER NOT NULL DEFAULT 0");
          db.exec("CREATE TABLE IF NOT EXISTS contacts_details (id TEXT PRIMARY KEY, entreprise TEXT NOT NULL DEFAULT '', coordonnees TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '')");
          if (!db.prepare("PRAGMA table_info(contacts_details)").all().some(col => col.name === "priorite")) db.exec("ALTER TABLE contacts_details ADD COLUMN priorite TEXT NOT NULL DEFAULT 'Normale'");
          if (!db.prepare("PRAGMA table_info(contacts_details)").all().some(col => col.name === "etape")) db.exec("ALTER TABLE contacts_details ADD COLUMN etape TEXT NOT NULL DEFAULT ''");
          if (!db.prepare("PRAGMA table_info(contacts_details)").all().some(col => col.name === "relance")) db.exec("ALTER TABLE contacts_details ADD COLUMN relance TEXT NOT NULL DEFAULT ''");
          db.exec("CREATE TABLE IF NOT EXISTS contacts_creations_completes (id TEXT PRIMARY KEY)");
        }
        const creation = db.prepare("SELECT statut FROM contacts_creations WHERE id = ?").get(id);
        if (creation) {
          if (creation.statut === "supprime") throw new CreationSupprimee();
          if (creation.statut === "modifie") throw new CreationModifiee();
          if (creation.statut !== "actif") throw new Error("État de création invalide");
          const ligne = db.prepare("SELECT nom FROM contacts_lot1 WHERE id = ?").get(id);
          if (!ligne) throw new CreationSupprimee();
          if (ligne.nom !== nom) throw new ConflitIdentifiant();
          const marqueurExiste = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get("contacts_creations_completes");
          const complete = marqueurExiste && db.prepare("SELECT id FROM contacts_creations_completes WHERE id = ?").get(id);
          if (Boolean(complete) !== Boolean(details)) throw new ConflitIdentifiant();
          if (details) {
            const courant = db.prepare("SELECT c.version, d.entreprise, d.coordonnees, d.notes, d.priorite, d.etape, d.relance FROM contacts_lot1 c JOIN contacts_details d ON d.id = c.id WHERE c.id = ?").get(id);
            if (!courant || courant.version !== 0) throw new CreationModifiee();
            if (Object.entries(details).some(([cle, valeur]) => courant[cle] !== valeur)) throw new ConflitIdentifiant();
          }
        } else {
          db.prepare("INSERT INTO contacts_creations (id, statut) VALUES (?, 'actif')").run(id);
          db.prepare("INSERT INTO contacts_lot1 (id, nom) VALUES (?, ?)").run(id, nom);
          if (details) {
            db.prepare("INSERT INTO contacts_details (id, entreprise, coordonnees, notes, priorite, etape, relance) VALUES (?, ?, ?, ?, ?, ?, ?)").run(id, details.entreprise, details.coordonnees, details.notes, details.priorite, details.etape, details.relance);
            db.prepare("INSERT INTO contacts_creations_completes (id) VALUES (?)").run(id);
          }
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

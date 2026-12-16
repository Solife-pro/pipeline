import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { ConflitFiche, type DepotFiches, type Fiche, type ModificationFiche } from "../services/fiches";
import { openDatabase } from "./sqlite";
import { creerDepotContacts } from "./contacts-sqlite";
import { depotsDistants } from "./libsql";

export function creerDepotFichesLocal(path: string): DepotFiches {
  const distant = depotsDistants();
  if (distant) return distant.fiches;
  const chemin = resolve(path);
  function operation<T>(fn: (db: DatabaseSync) => T): T {
    if (process.env.VERCEL) throw new Error("Stockage local non disponible sur Vercel");
    mkdirSync(dirname(chemin), { recursive: true });
    const db = openDatabase(chemin);
    try {
      creerDepotContacts(db);
      db.exec("BEGIN IMMEDIATE");
      try {
        if (!db.prepare("PRAGMA table_info(contacts_lot1)").all().some(col => col.name === "version")) db.exec("ALTER TABLE contacts_lot1 ADD COLUMN version INTEGER NOT NULL DEFAULT 0");
        db.exec("CREATE TABLE IF NOT EXISTS contacts_details (id TEXT PRIMARY KEY, entreprise TEXT NOT NULL DEFAULT '', coordonnees TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '')");
        if (!db.prepare("PRAGMA table_info(contacts_details)").all().some(col => col.name === "priorite")) db.exec("ALTER TABLE contacts_details ADD COLUMN priorite TEXT NOT NULL DEFAULT 'Normale'");
        if (!db.prepare("PRAGMA table_info(contacts_details)").all().some(col => col.name === "etape")) db.exec("ALTER TABLE contacts_details ADD COLUMN etape TEXT NOT NULL DEFAULT ''");
        if (!db.prepare("PRAGMA table_info(contacts_details)").all().some(col => col.name === "relance")) db.exec("ALTER TABLE contacts_details ADD COLUMN relance TEXT NOT NULL DEFAULT ''");
        db.exec("COMMIT");
      } catch (error) { db.exec("ROLLBACK"); throw error; }
      return fn(db);
    } finally { db.close(); }
  }
  function lire(db: DatabaseSync, id: string): Fiche | null {
    const row = db.prepare("SELECT c.id, c.nom, c.version, COALESCE(d.entreprise, '') entreprise, COALESCE(d.coordonnees, '') coordonnees, COALESCE(d.notes, '') notes, COALESCE(d.priorite, 'Normale') priorite, COALESCE(d.etape, '') etape, COALESCE(d.relance, '') relance FROM contacts_lot1 c LEFT JOIN contacts_details d ON c.id = d.id WHERE c.id = ?").get(id);
    if (!row) return null;
    if (typeof row.id !== "string" || typeof row.nom !== "string" || typeof row.version !== "number" || !Number.isSafeInteger(row.version) || row.version < 0 || typeof row.entreprise !== "string" || typeof row.coordonnees !== "string" || typeof row.notes !== "string" || typeof row.priorite !== "string" || typeof row.etape !== "string" || typeof row.relance !== "string") throw new Error("Fiche invalide");
    return { id: row.id, nom: row.nom, version: row.version, entreprise: row.entreprise, coordonnees: row.coordonnees, notes: row.notes, priorite: row.priorite, etape: row.etape, relance: row.relance };
  }
  return {
    async lire(id) { return operation(db => lire(db, id)); },
    async supprimer(id, ancien) {
      operation(db => {
        db.exec("BEGIN IMMEDIATE");
        try {
          const courant = lire(db, id);
          if (!courant || ancien.id !== id || courant.version !== ancien.version || courant.relance !== (ancien.relance ?? "") || courant.etape !== (ancien.etape ?? "") || courant.priorite !== (ancien.priorite ?? "Normale") || ["nom", "entreprise", "coordonnees", "notes"].some(cle => courant[cle as keyof Fiche] !== ancien[cle as keyof Fiche])) throw new ConflitFiche("Fiche modifiée entre-temps");
          db.prepare("DELETE FROM contacts_details WHERE id = ?").run(id);
          db.prepare("DELETE FROM contacts_lot1 WHERE id = ?").run(id);
          db.exec("COMMIT");
        } catch (error) { db.exec("ROLLBACK"); throw error; }
      });
    },
    async modifier(id: string, champs: ModificationFiche, ancien: Fiche) {
      return operation(db => {
        db.exec("BEGIN IMMEDIATE");
        try {
          const courant = lire(db, id);
          if (!courant || ancien.id !== id || courant.version !== ancien.version || courant.relance !== (ancien.relance ?? "") || courant.etape !== (ancien.etape ?? "") || courant.priorite !== (ancien.priorite ?? "Normale") || ["nom", "entreprise", "coordonnees", "notes"].some(cle => courant[cle as keyof Fiche] !== ancien[cle as keyof Fiche])) throw new ConflitFiche("Fiche modifiée entre-temps");
          if (courant.version === Number.MAX_SAFE_INTEGER) throw new Error("Version maximale atteinte");
          const change = db.prepare("UPDATE contacts_lot1 SET nom = ?, version = version + 1 WHERE id = ? AND version = ?").run(champs.nom, id, courant.version);
          if (change.changes !== 1) throw new Error("Contact introuvable");
          db.prepare("INSERT INTO contacts_details (id, entreprise, coordonnees, notes, priorite, etape, relance) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET entreprise=excluded.entreprise, coordonnees=excluded.coordonnees, notes=excluded.notes, priorite=excluded.priorite, etape=excluded.etape, relance=excluded.relance").run(id, champs.entreprise, champs.coordonnees, champs.notes, champs.priorite ?? courant.priorite ?? "Normale", champs.etape ?? courant.etape ?? "", champs.relance ?? courant.relance ?? "");
          const fiche = lire(db, id);
          if (!fiche) throw new Error("Contact introuvable");
          db.exec("COMMIT");
          return fiche;
        } catch (error) { db.exec("ROLLBACK"); throw error; }
      });
    },
  };
}

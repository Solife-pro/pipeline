import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { openDatabase } from "./sqlite";
import { creerDepotContacts } from "./contacts-sqlite";

const id = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

describe("journal durable des créations", () => {
  it("migre la version provisoire sans garder de noms et conserve les états", async () => {
    const db = openDatabase(":memory:");
    try {
      db.exec("CREATE TABLE contacts_lot1 (id TEXT PRIMARY KEY, nom TEXT NOT NULL); CREATE TABLE contacts_creations (id TEXT PRIMARY KEY, nom_initial TEXT NOT NULL)");
      db.prepare("INSERT INTO contacts_creations VALUES (?, ?)").run(id, "Ancien nom fictif");
      db.prepare("INSERT INTO contacts_lot1 VALUES (?, ?)").run(id, "Nouveau nom fictif");
      const depot = creerDepotContacts(db);
      expect(db.prepare("SELECT * FROM contacts_creations").all()).toEqual([{ id, statut: "modifie" }]);
      await expect(depot.ajouter("Ancien nom fictif", id)).rejects.toMatchObject({ name: "CreationModifiee" });
      expect(await depot.lister()).toEqual([{ id, nom: "Nouveau nom fictif" }]);
    } finally { db.close(); }
  });
  it("annule intégralement une migration qui échoue", () => {
    const db = openDatabase(":memory:");
    try {
      db.exec("CREATE TABLE contacts_lot1 (id TEXT PRIMARY KEY, nom TEXT NOT NULL); CREATE TABLE contacts_creations (id TEXT PRIMARY KEY, nom_initial TEXT NOT NULL); CREATE TABLE contacts_creations_ancienne (id TEXT)");
      db.prepare("INSERT INTO contacts_lot1 VALUES (?, ?)").run(id, "Camille fictive");
      db.prepare("INSERT INTO contacts_creations VALUES (?, ?)").run(id, "Camille fictive");
      expect(() => creerDepotContacts(db)).toThrow();
      expect(db.prepare("SELECT * FROM contacts_lot1").all()).toEqual([{ id, nom: "Camille fictive" }]);
      expect(db.prepare("SELECT * FROM contacts_creations").all()).toEqual([{ id, nom_initial: "Camille fictive" }]);
    } finally { db.close(); }
  });
  it("migre les fiches existantes et ne recrée pas une fiche supprimée", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-journal-"));
    const path = join(dir, "test.sqlite");
    try {
      let db = openDatabase(path);
      db.exec("CREATE TABLE contacts_lot1 (id TEXT PRIMARY KEY, nom TEXT NOT NULL)");
      db.prepare("INSERT INTO contacts_lot1 VALUES (?, ?)").run(id, "Camille fictive");
      creerDepotContacts(db);
      db.close();
      db = openDatabase(path);
      const depot = creerDepotContacts(db);
      db.prepare("DELETE FROM contacts_lot1 WHERE id = ?").run(id);
      expect(JSON.stringify(db.prepare("SELECT * FROM contacts_creations").all())).not.toContain("Camille fictive");
      await expect(depot.ajouter("Camille fictive", id)).rejects.toMatchObject({ name: "CreationSupprimee" });
      expect(await depot.lister()).toEqual([]);
      db.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it("ne confond pas le nom d'origine avec le nom modifié", async () => {
    const db = openDatabase(":memory:");
    try {
      const depot = creerDepotContacts(db);
      await depot.ajouter("Camille fictive", id);
      db.prepare("UPDATE contacts_lot1 SET nom = ? WHERE id = ?").run("Camille corrigée", id);
      await expect(depot.ajouter("Camille fictive", id)).rejects.toMatchObject({ name: "CreationModifiee" });
      expect(await depot.lister()).toEqual([{ id, nom: "Camille corrigée" }]);
      await expect(depot.ajouter("Camille corrigée", id)).rejects.toMatchObject({ name: "CreationModifiee" });
    } finally { db.close(); }
  });
});

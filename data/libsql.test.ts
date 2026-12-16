import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createClient, type TransactionMode } from "@libsql/client";
import { creerDepotsLibsql } from "./libsql";
import { creerDepotLocal } from "./contacts-factory";
import { creerDepotFichesLocal } from "./fiches-sqlite";
import { ConflitFiche } from "../services/fiches";

describe("dépôts libSQL", () => {
  it("refuse une URL distante qui désactive TLS", () => {
    const url = process.env.TURSO_DATABASE_URL, token = process.env.TURSO_AUTH_TOKEN;
    try {
      for (const suffixe of ["?tls=0", "?tls=1&tls=0", "?%74ls=0", "?autre=1"]) {
        process.env.TURSO_DATABASE_URL = `libsql://example.invalid:8080${suffixe}`;
        process.env.TURSO_AUTH_TOKEN = "fictif";
        expect(() => creerDepotLocal("unused")).toThrow("Configuration Turso invalide");
        expect(() => creerDepotFichesLocal("unused")).toThrow("Configuration Turso invalide");
      }
    } finally {
      if (url === undefined) delete process.env.TURSO_DATABASE_URL; else process.env.TURSO_DATABASE_URL = url;
      if (token === undefined) delete process.env.TURSO_AUTH_TOKEN; else process.env.TURSO_AUTH_TOKEN = token;
    }
  });

  it("refuse une configuration distante partielle dans les deux fabriques", () => {
    const url = process.env.TURSO_DATABASE_URL, token = process.env.TURSO_AUTH_TOKEN;
    try {
      process.env.TURSO_DATABASE_URL = "libsql://example.invalid";
      delete process.env.TURSO_AUTH_TOKEN;
      expect(() => creerDepotLocal("unused")).toThrow("Configuration Turso invalide");
      expect(() => creerDepotFichesLocal("unused")).toThrow("Configuration Turso invalide");
    } finally {
      if (url === undefined) delete process.env.TURSO_DATABASE_URL; else process.env.TURSO_DATABASE_URL = url;
      if (token === undefined) delete process.env.TURSO_AUTH_TOKEN; else process.env.TURSO_AUTH_TOKEN = token;
    }
  });
  it("migre une base historique et retrouve ses données après réouverture", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-libsql-migration-"));
    const url = `file:${join(dir, "test.db")}`;
    const premier = createClient({ url });
    try {
      await premier.execute("CREATE TABLE contacts_lot1 (id TEXT PRIMARY KEY, nom TEXT NOT NULL)");
      await premier.execute("INSERT INTO contacts_lot1 VALUES ('ancien', 'Fictif')");
      await premier.execute("CREATE TABLE contacts_creations (id TEXT PRIMARY KEY, nom_initial TEXT NOT NULL)");
      await premier.execute("INSERT INTO contacts_creations VALUES ('ancien', 'Fictif')");
      expect(await creerDepotsLibsql(premier).fiches.lire("ancien")).toMatchObject({ nom: "Fictif", version: 0 });
      premier.close();
      const second = createClient({ url });
      try { expect(await creerDepotsLibsql(second).contacts.lister()).toEqual([{ id: "ancien", nom: "Fictif" }]); }
      finally { second.close(); }
    } finally { premier.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("annule intégralement une création complète en cas d'erreur", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-libsql-rollback-"));
    const client = createClient({ url: `file:${join(dir, "test.db")}` });
    try {
      const { contacts } = creerDepotsLibsql(client);
      await contacts.lister();
      await client.execute("CREATE TRIGGER refus_details BEFORE INSERT ON contacts_details BEGIN SELECT RAISE(ABORT, 'refus'); END");
      await expect(contacts.ajouter("Fictif", "x", { entreprise: "", coordonnees: "", notes: "", priorite: "Normale", etape: "", relance: "" })).rejects.toThrow();
      expect(await contacts.lister()).toEqual([]);
      expect((await client.execute("SELECT id FROM contacts_creations WHERE id = 'x'")).rows).toHaveLength(0);
    } finally { client.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("reprend la migration après un échec sans conserver de schéma partiel", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-libsql-init-"));
    const client = createClient({ url: `file:${join(dir, "test.db")}` });
    try {
      await client.execute("CREATE VIEW contacts_creations AS SELECT 1 AS id");
      const depots = creerDepotsLibsql(client);
      await expect(depots.contacts.lister()).rejects.toThrow();
      expect((await client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='contacts_lot1'")).rows).toHaveLength(0);
      await client.execute("DROP VIEW contacts_creations");
      await expect(depots.contacts.lister()).resolves.toEqual([]);
    } finally { client.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("retente une contention signalée au premier execute avant toute mutation", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-libsql-begin-"));
    const client = createClient({ url: `file:${join(dir, "test.db")}` });
    const transaction = client.transaction.bind(client);
    let essais = 0;
    try {
      client.transaction = async (mode: TransactionMode = "write") => {
        const tx = await transaction(mode);
        const execute = tx.execute.bind(tx);
        const premier = ++essais === 1;
        tx.execute = async stmt => {
          if (premier) throw Object.assign(new Error("verrou occupé"), { code: "SQLITE_BUSY" });
          return execute(stmt);
        };
        return tx;
      };
      await expect(creerDepotsLibsql(client).contacts.lister()).resolves.toEqual([]);
      expect(essais).toBe(2);
    } finally { client.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("ne rejoue pas une mutation ou une erreur de commit", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-libsql-incertain-"));
    const client = createClient({ url: `file:${join(dir, "test.db")}` });
    const { contacts } = creerDepotsLibsql(client);
    try {
      await contacts.lister();
      const transaction = client.transaction.bind(client);
      let essais = 0;
      client.transaction = async (mode: TransactionMode = "write") => {
        essais++;
        const tx = await transaction(mode);
        const commit = tx.commit.bind(tx);
        tx.commit = async () => { await commit(); throw Object.assign(new Error("commit incertain"), { code: "SQLITE_BUSY" }); };
        return tx;
      };
      await expect(contacts.ajouter("Fictif", "x")).rejects.toThrow("commit incertain");
      expect(essais).toBe(1);
      await expect(contacts.lister()).resolves.toEqual([{ id: "x", nom: "Fictif" }]);
    } finally { client.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("ne rejoue pas après une erreur sur une mutation déjà envoyée", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-libsql-mutation-"));
    const client = createClient({ url: `file:${join(dir, "test.db")}` });
    try {
      const { contacts } = creerDepotsLibsql(client);
      await contacts.lister();
      const transaction = client.transaction.bind(client);
      let essais = 0, mutations = 0;
      client.transaction = async (mode: TransactionMode = "write") => {
        essais++;
        const tx = await transaction(mode);
        const execute = tx.execute.bind(tx);
        tx.execute = async stmt => {
          const result = await execute(stmt);
          if (typeof stmt !== "string" && stmt.sql.startsWith("INSERT INTO contacts_creations")) {
            mutations++;
            throw Object.assign(new Error("réponse perdue"), { code: "SQLITE_BUSY" });
          }
          return result;
        };
        return tx;
      };
      await expect(contacts.ajouter("Fictif", "x")).rejects.toThrow("réponse perdue");
      expect(essais).toBe(1);
      expect(mutations).toBe(1);
      expect(await contacts.lister()).toEqual([]);
    } finally { client.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("lit après initialisation pendant une transaction d'écriture ouverte", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-libsql-lecture-"));
    const url = `file:${join(dir, "test.db")}`;
    const c1 = createClient({ url }), c2 = createClient({ url });
    try {
      const depots = creerDepotsLibsql(c1);
      await depots.contacts.ajouter("Fictif", "x");
      const verrou = await c2.transaction("write");
      try {
        expect(await depots.contacts.lister()).toEqual([{ id: "x", nom: "Fictif" }]);
        expect(await depots.fiches.lire("x")).toMatchObject({ id: "x", version: 0 });
      } finally { await verrou.rollback(); verrou.close(); }
    } finally { c1.close(); c2.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("ne perd pas une écriture concurrente de la même version", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-libsql-concurrence-"));
    const url = `file:${join(dir, "test.db")}`;
    const c1 = createClient({ url }), c2 = createClient({ url });
    try {
      const a = creerDepotsLibsql(c1), b = creerDepotsLibsql(c2);
      await a.contacts.ajouter("Fictif", "x");
      const ancien = (await a.fiches.lire("x"))!;
      const resultats = await Promise.allSettled([
        a.fiches.modifier("x", { ...ancien, nom: "Premier" }, ancien),
        b.fiches.modifier("x", { ...ancien, nom: "Second" }, ancien),
      ]);
      expect(resultats.filter(r => r.status === "fulfilled")).toHaveLength(1);
      const refus = resultats.find(r => r.status === "rejected");
      expect(refus?.status).toBe("rejected");
      if (refus?.status === "rejected") expect(refus.reason).toBeInstanceOf(ConflitFiche);
      const courant = await a.fiches.lire("x");
      expect(courant?.version).toBe(1);
      expect(["Premier", "Second"]).toContain(courant?.nom);
    } finally { c1.close(); c2.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("refuse les anciennes versions même après un retour aux valeurs initiales", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-libsql-aba-"));
    const client = createClient({ url: `file:${join(dir, "test.db")}` });
    try {
      const { contacts, fiches } = creerDepotsLibsql(client);
      await contacts.ajouter("A", "aba");
      const a = (await fiches.lire("aba"))!;
      const b = await fiches.modifier("aba", { ...a, nom: "B" }, a);
      const a2 = await fiches.modifier("aba", { ...a, nom: "A" }, b);
      expect(a2.version).toBe(2);
      await expect(fiches.modifier("aba", a, a)).rejects.toThrow();
      await expect(fiches.supprimer("aba", a)).rejects.toThrow();
      expect(await fiches.lire("aba")).toEqual(a2);
    } finally { client.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("annule nom et version si l'écriture des détails échoue", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-libsql-modifier-"));
    const client = createClient({ url: `file:${join(dir, "test.db")}` });
    try {
      const { contacts, fiches } = creerDepotsLibsql(client);
      await contacts.ajouter("Fictif", "x");
      const avant = (await fiches.lire("x"))!;
      await client.execute("CREATE TRIGGER refus_details BEFORE INSERT ON contacts_details BEGIN SELECT RAISE(ABORT, 'refus'); END");
      await expect(fiches.modifier("x", { ...avant, nom: "Autre" }, avant)).rejects.toThrow();
      expect(await fiches.lire("x")).toEqual(avant);
      await expect(contacts.ajouter("Fictif", "x")).resolves.toEqual({ id: "x", nom: "Fictif" });
    } finally { client.close(); rmSync(dir, { recursive: true, force: true }); }
  });

  it("conserve une création complète, détecte les versions périmées et la suppression", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-libsql-"));
    const url = `file:${join(dir, "test.db")}`;
    const client = createClient({ url });
    try {
      const { contacts, fiches } = creerDepotsLibsql(client);
      const details = { entreprise: "L'exemple", coordonnees: "test@example.invalid", notes: "fictif", priorite: "Haute", etape: "Contacté", relance: "" };
      await contacts.ajouter("Camille ' fictive", "id-1", details);
      await contacts.ajouter("Camille ' fictive", "id-1", details);
      expect(await contacts.lister()).toEqual([{ id: "id-1", nom: "Camille ' fictive" }]);
      const ancien = (await fiches.lire("id-1"))!;
      expect(ancien).toMatchObject({ version: 0, ...details });
      const modifie = await fiches.modifier("id-1", { ...ancien, nom: "Autre" }, ancien);
      expect(modifie.version).toBe(1);
      await expect(fiches.supprimer("id-1", ancien)).rejects.toThrow();
      await fiches.supprimer("id-1", modifie);
      await expect(contacts.ajouter("Camille ' fictive", "id-1", details)).rejects.toMatchObject({ name: "CreationSupprimee" });
    } finally { client.close(); rmSync(dir, { recursive: true, force: true }); }
  });
});

import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { openDatabase } from "./sqlite";
import { creerDepotContacts } from "./contacts-sqlite";
import { creerDepotLocal } from "./contacts-factory";
import { creerDepotFichesLocal } from "./fiches-sqlite";
import { creerServiceContacts } from "../services/contacts";
import { creerHandlers } from "../services/contacts-http";
import { creerGestionnaireDemandes, envoyerDemande } from "../app/lot-1/client";

const id = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
const details = { entreprise: "Entreprise fictive", coordonnees: "contact fictif ' ; --", notes: "notes fictives", priorite: "Haute", etape: "Contacté", relance: "2026-12-16" };
const nom = "Camille fictive";

describe("création complète durable", () => {
  it("rejoue une réponse effectivement perdue sans créer de doublon", async () => {
    const dir = mkdtempSync(join(tmpdir(), "creation-perdue-"));
    const path = join(dir, "test.sqlite");
    const donnees = new Map<string, string>();
    const stockage = { getItem: (c: string) => donnees.get(c) ?? null, setItem: (c: string, v: string) => { donnees.set(c, v); }, removeItem: (c: string) => { donnees.delete(c); } };
    const verrous = { request: async (_n: string, _o: unknown, f: () => Promise<unknown>) => f() } as unknown as Pick<LockManager, "request">;
    const poster = (_url: string, init: RequestInit) => creerHandlers(creerServiceContacts(creerDepotLocal(path))).POST(new Request("http://localhost/api/contacts", init));
    try {
      const premier = creerGestionnaireDemandes(() => id, stockage, verrous);
      await expect(envoyerDemande(premier, nom, async (url, init) => { expect((await poster(url, init)).status).toBe(201); throw new Error("réponse perdue"); }, undefined, details)).rejects.toThrow();
      const recharge = creerGestionnaireDemandes(() => { throw new Error("nouvel identifiant interdit"); }, stockage, verrous);
      expect(recharge.lire()?.details).toEqual(details);
      await expect(envoyerDemande(recharge, nom, poster, id)).resolves.toEqual({ id, nom });
      expect(await creerDepotLocal(path).lister()).toEqual([{ id, nom }]);
      expect(await creerDepotFichesLocal(path).lire(id)).toEqual({ id, nom, version: 0, ...details });
      expect(recharge.lire()).toBeNull();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it("reprend la réponse perdue après réouverture, refuse une variation et conserve les champs", async () => {
    const dir = mkdtempSync(join(tmpdir(), "creation-complete-"));
    const path = join(dir, "test.sqlite");
    try {
      const poster = () => creerHandlers(creerServiceContacts(creerDepotLocal(path))).POST(new Request("http://localhost/api/contacts", { method: "POST", body: JSON.stringify({ id, nom, details }) }));
      expect((await poster()).status).toBe(201);
      expect((await poster()).status).toBe(201);
      expect(await creerDepotLocal(path).lister()).toEqual([{ id, nom }]);
      expect(await creerDepotFichesLocal(path).lire(id)).toEqual({ id, nom, version: 0, ...details });
      await expect(creerDepotLocal(path).ajouter(nom, id, { ...details, notes: "autre" })).rejects.toMatchObject({ name: "ConflitIdentifiant" });
      const fiche = await creerDepotFichesLocal(path).lire(id);
      await creerDepotFichesLocal(path).supprimer(id, fiche!);
      await expect(creerDepotLocal(path).ajouter(nom, id, details)).rejects.toMatchObject({ name: "CreationSupprimee" });
      const db = openDatabase(path);
      try {
        expect(db.prepare("SELECT id, statut FROM contacts_creations").all()).toEqual([{ id, statut: "supprime" }]);
        expect(JSON.stringify(db.prepare("SELECT * FROM contacts_creations_completes").all())).not.toContain("fictive");
        expect(db.prepare("SELECT * FROM contacts_details").all()).toEqual([]);
      } finally { db.close(); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it("annule contact et journal si l'insertion des détails échoue", async () => {
    const db = openDatabase(":memory:");
    try {
      const depot = creerDepotContacts(db);
      db.exec("CREATE TABLE contacts_details (id TEXT PRIMARY KEY, entreprise TEXT NOT NULL, coordonnees TEXT NOT NULL, notes TEXT NOT NULL, priorite TEXT NOT NULL, etape TEXT NOT NULL, relance TEXT NOT NULL); CREATE TRIGGER refuser_details BEFORE INSERT ON contacts_details BEGIN SELECT RAISE(ABORT, 'erreur fictive'); END");
      await expect(depot.ajouter(nom, id, details)).rejects.toThrow();
      expect(db.prepare("SELECT * FROM contacts_lot1").all()).toEqual([]);
      expect(db.prepare("SELECT * FROM contacts_creations").all()).toEqual([]);
      expect(db.prepare("PRAGMA table_info(contacts_lot1)").all().some(c => c.name === "version")).toBe(false);
    } finally { db.close(); }
  });
  it("refuse une reprise après modification même si le nom est inchangé", async () => {
    const dir = mkdtempSync(join(tmpdir(), "creation-modifiee-"));
    const path = join(dir, "test.sqlite");
    try {
      await creerDepotLocal(path).ajouter(nom, id, details);
      const depot = creerDepotFichesLocal(path);
      const fiche = (await depot.lire(id))!;
      await depot.modifier(id, { ...fiche, notes: "autre" }, fiche);
      await expect(creerDepotLocal(path).ajouter(nom, id, details)).rejects.toMatchObject({ name: "CreationModifiee" });
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

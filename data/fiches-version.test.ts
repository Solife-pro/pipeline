import { it, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { creerDepotLocal } from "./contacts-factory";
import { creerDepotFichesLocal } from "./fiches-sqlite";
import { DatabaseSync } from "node:sqlite";
import { creerServiceFiches } from "../services/fiches";
import { creerHandlersFiches } from "../services/fiches-http";

it("refuse les modifications et suppressions périmées après A → B → A", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-version-"));
  try {
    const path = join(dir, "db.sqlite");
    const contact = await creerDepotLocal(path).ajouter("Camille fictive");
    const fiches = creerDepotFichesLocal(path);
    const a = (await fiches.lire(contact.id))!;
    const b = await fiches.modifier(contact.id, { ...a, entreprise: "B fictif" }, a);
    const retour = await fiches.modifier(contact.id, { ...a }, b);
    expect([a.version, b.version, retour.version]).toEqual([0, 1, 2]);
    await expect(fiches.modifier(contact.id, { ...a, entreprise: "périmé" }, a)).rejects.toThrow();
    await expect(fiches.supprimer(contact.id, a)).rejects.toThrow();
    expect(await creerDepotFichesLocal(path).lire(contact.id)).toEqual(retour);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

it("migre une ancienne base sans perte et conserve la version après réouverture", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-migration-"));
  try {
    const path = join(dir, "db.sqlite");
    const db = new DatabaseSync(path);
    db.exec("CREATE TABLE contacts_lot1 (id TEXT PRIMARY KEY, nom TEXT NOT NULL); CREATE TABLE contacts_details (id TEXT PRIMARY KEY, entreprise TEXT NOT NULL, coordonnees TEXT NOT NULL, notes TEXT NOT NULL); INSERT INTO contacts_lot1 VALUES ('fictif', 'Camille'); INSERT INTO contacts_details VALUES ('fictif', 'Exemple', 'coordonnées', 'note');");
    db.close();
    const fiches = creerDepotFichesLocal(path);
    const initial = (await fiches.lire("fictif"))!;
    expect(initial).toMatchObject({ version: 0, entreprise: "Exemple", coordonnees: "coordonnées", notes: "note" });
    const modifie = await fiches.modifier("fictif", { ...initial, notes: "autre" }, initial);
    expect(await creerDepotFichesLocal(path).lire("fictif")).toEqual(modifie);
    expect(modifie.version).toBe(1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

it("répond 409 aux deux opérations ABA et 400 sans version", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-api-version-"));
  try {
    const path = join(dir, "db.sqlite");
    const contact = await creerDepotLocal(path).ajouter("Camille fictive");
    const depot = creerDepotFichesLocal(path);
    const handlers = creerHandlersFiches(creerServiceFiches(depot));
    const a = (await depot.lire(contact.id))!;
    const b = await depot.modifier(contact.id, { ...a, notes: "B" }, a);
    await depot.modifier(contact.id, a, b);
    const req = (body: unknown) => new Request("http://localhost", { method: "POST", body: JSON.stringify(body) });
    expect((await handlers.PUT(contact.id, req({ ancien: a, champs: a }))).status).toBe(409);
    expect((await handlers.DELETE(contact.id, req({ ancien: a }))).status).toBe(409);
    expect((await handlers.DELETE(contact.id, req({ ancien: { ...a, version: undefined } }))).status).toBe(400);
    expect((await depot.lire(contact.id))?.version).toBe(2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

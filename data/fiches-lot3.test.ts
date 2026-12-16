import { expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { creerDepotLocal } from "./contacts-factory";
import { creerDepotFichesLocal } from "./fiches-sqlite";
import { openDatabase } from "./sqlite";
it("conserve toutes les données si la suppression échoue", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-suppression-erreur-")); const path = join(dir, "test.sqlite");
  try {
    const contacts = creerDepotLocal(path); const contact = await contacts.ajouter("Camille fictive");
    const fiches = creerDepotFichesLocal(path); const initial = await fiches.lire(contact.id);
    const fiche = await fiches.modifier(contact.id, { nom: contact.nom, entreprise: "Entreprise fictive", coordonnees: "", notes: "note fictive" }, initial!);
    const db = openDatabase(path);
    try { db.exec("CREATE TRIGGER refus_suppression BEFORE DELETE ON contacts_lot1 BEGIN SELECT RAISE(ABORT, 'panne'); END"); } finally { db.close(); }
    await expect(fiches.supprimer(contact.id, fiche)).rejects.toThrow();
    expect(await fiches.lire(contact.id)).toEqual(fiche);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

it("supprime définitivement la fiche et ses détails sans autoriser la reprise de création", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-suppression-")); const path = join(dir, "test.sqlite");
  try {
    const contacts = creerDepotLocal(path); const contact = await contacts.ajouter("Camille fictive");
    const fiches = creerDepotFichesLocal(path); const initial = await fiches.lire(contact.id);
    const fiche = await fiches.modifier(contact.id, { nom: contact.nom, entreprise: "Entreprise fictive", coordonnees: "test@example.invalid", notes: "secret fictif" }, initial!);
    await fiches.supprimer(contact.id, fiche);
    expect(await creerDepotFichesLocal(path).lire(contact.id)).toBeNull();
    await expect(contacts.ajouter(contact.nom, contact.id)).rejects.toMatchObject({ name: "CreationSupprimee" });
    const db = openDatabase(path);
    try { expect(db.prepare("SELECT * FROM contacts_details").all()).toEqual([]); } finally { db.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

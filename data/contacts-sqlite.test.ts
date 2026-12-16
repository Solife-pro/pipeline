import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "./sqlite";
import { creerDepotContacts } from "./contacts-sqlite";

describe("dépôt SQLite de contacts", () => {
  it("ne duplique pas une même demande après réouverture et refuse un autre nom pour son identifiant", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-idempotence-"));
    const path = join(dir, "contacts.sqlite");
    const id = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
    try {
      const first = openDatabase(path);
      try { await creerDepotContacts(first).ajouter("Camille fictive", id); } finally { first.close(); }
      const second = openDatabase(path);
      try {
        const depot = creerDepotContacts(second);
        expect(await depot.ajouter("Camille fictive", id)).toEqual({ id, nom: "Camille fictive" });
        await expect(depot.ajouter("Autre nom", id)).rejects.toThrow("Identifiant déjà utilisé");
        expect(await depot.lister()).toEqual([{ id, nom: "Camille fictive" }]);
      } finally { second.close(); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it("retrouve un contact après fermeture et réouverture", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-lot1-"));
    const path = join(dir, "contacts.sqlite");
    try {
      const first = openDatabase(path);
      let contact;
      try { contact = await creerDepotContacts(first).ajouter("Camille fictive"); } finally { first.close(); }
      const second = openDatabase(path);
      try { expect(await creerDepotContacts(second).lister()).toEqual([contact]); } finally { second.close(); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it("enregistre une valeur spéciale comme donnée", async () => {
    const db = openDatabase(":memory:");
    try {
      const depot = creerDepotContacts(db);
      const nom = "O'Brien'); DROP TABLE contacts_lot1; --";
      await depot.ajouter(nom);
      expect((await depot.lister())[0].nom).toBe(nom);
    } finally { db.close(); }
  });
});

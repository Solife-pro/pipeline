import { describe, expect, it } from "vitest";
import { openDatabase } from "./sqlite";
import { creerDepotContacts } from "./contacts-sqlite";

describe("création complète", () => {
  it("enregistre tous les champs d'une création complète", async () => {
    const db = openDatabase(":memory:");
    try {
      const depot = creerDepotContacts(db);
      const champs = { entreprise: "Entreprise fictive", coordonnees: "contact fictif", notes: "note fictive", priorite: "Haute", etape: "Contacté", relance: "2026-12-16" };
      await Reflect.apply(depot.ajouter, depot, ["Camille fictive", "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", champs]);
      expect(db.prepare("SELECT entreprise, coordonnees, notes, priorite, etape, relance FROM contacts_details WHERE id = ?").get("a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11")).toEqual(champs);
    } finally { db.close(); }
  });
});

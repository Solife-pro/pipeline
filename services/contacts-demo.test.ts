import { describe, expect, it } from "vitest";
import { enregistrerContact, type Contact } from "./contacts-demo";

const initial: Contact = { nom: "Camille", entreprise: "Exemple", coordonnees: "", etape: "À contacter", priorite: "Haute", relance: "", notes: "" };

describe("contacts de démonstration", () => {
  it("ajoute un contact avec sa priorité", () => {
    expect(enregistrerContact([], initial, null)).toEqual([initial]);
  });
  it("modifie uniquement le contact sélectionné", () => {
    const autre = { ...initial, nom: "Alex" };
    const modifie = { ...initial, nom: "Camille modifiée", priorite: "Basse" };
    const existants = [initial, autre];
    expect(enregistrerContact(existants, modifie, 0)).toEqual([modifie, autre]);
    expect(existants[0]).toEqual(initial);
  });
});

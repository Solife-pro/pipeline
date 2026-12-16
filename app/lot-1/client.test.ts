import { describe, expect, it, vi } from "vitest";
import { ajouterDepuisFormulaire, creerGestionnaireDemandes } from "./client";

describe("présentation du lot 1", () => {
  it("conserve la demande incertaine après actualisation et refuse un autre nom", () => {
    const donnees = new Map<string, string>();
    const stockage = { getItem: (cle: string) => donnees.get(cle) ?? null, setItem: (cle: string, valeur: string) => { donnees.set(cle, valeur); }, removeItem: (cle: string) => { donnees.delete(cle); } };
    const id = "123e4567-e89b-42d3-a456-426614174000";
    const premier = creerGestionnaireDemandes(() => id, stockage);
    expect(premier.identifiant("Camille")).toBe(id);
    const recharge = creerGestionnaireDemandes(() => "123e4567-e89b-42d3-a456-426614174001", stockage);
    expect(recharge.identifiant("Camille")).toBe(id);
    expect(() => recharge.identifiant("Alex")).toThrow();
  });
  it("affiche le contact confirmé par le service", async () => {
    const envoyer = vi.fn().mockResolvedValue({ id: "1", nom: "Camille" });
    const result = await ajouterDepuisFormulaire("Camille", [], envoyer);
    expect(result).toEqual({ contacts: [{ id: "1", nom: "Camille" }], erreur: "" });
  });
  it("affiche une erreur pour un nom vide sans envoyer", async () => {
    const envoyer = vi.fn();
    const result = await ajouterDepuisFormulaire("  ", [], envoyer);
    expect(result.erreur).toBe("Indique un nom.");
    expect(envoyer).not.toHaveBeenCalled();
  });
  it("conserve la liste et affiche une erreur si l'envoi échoue", async () => {
    const existants = [{ id: "1", nom: "Alex" }];
    const result = await ajouterDepuisFormulaire("Camille", existants, vi.fn().mockRejectedValue(new Error("erreur privée")));
    expect(result).toEqual({ contacts: existants, erreur: "Impossible d’ajouter le contact. Réessaie." });
  });
});

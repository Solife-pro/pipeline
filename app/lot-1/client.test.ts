import { describe, expect, it, vi } from "vitest";
import { ajouterDepuisFormulaire } from "./client";

describe("présentation du lot 1", () => {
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

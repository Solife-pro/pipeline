import { expect, it, vi } from "vitest";
import { creerServiceFiches, correspondEtape } from "./fiches";
it("filtre par étape et refuse une valeur non prévue", async () => {
  expect(correspondEtape("Contacté", "Contacté")).toBe(true);
  expect(correspondEtape("À contacter", "Contacté")).toBe(false);
  expect(correspondEtape("À contacter", "")).toBe(true);
  const depot = { lire: vi.fn(), modifier: vi.fn(), supprimer: vi.fn() };
  const ancien = { id: "1", version: 0, nom: "Camille fictive", entreprise: "", coordonnees: "", notes: "" };
  await expect(creerServiceFiches(depot).modifier("1", { nom: ancien.nom, entreprise: "", coordonnees: "", notes: "", etape: "invalide" }, ancien)).rejects.toThrow();
  expect(depot.modifier).not.toHaveBeenCalled();
});

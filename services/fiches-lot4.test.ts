import { expect, it, vi } from "vitest";
import { creerServiceFiches } from "./fiches";
it("valide la priorité avant enregistrement", async () => {
  const depot = { lire: vi.fn(), modifier: vi.fn().mockResolvedValue({}), supprimer: vi.fn() };
  const service = creerServiceFiches(depot);
  const ancien = { id: "1", version: 0, nom: "Camille fictive", entreprise: "", coordonnees: "", notes: "", priorite: "Normale" };
  await expect(service.modifier("1", { nom: ancien.nom, entreprise: "", coordonnees: "", notes: "", priorite: "Urgence" }, ancien)).rejects.toThrow();
  expect(depot.modifier).not.toHaveBeenCalled();
});

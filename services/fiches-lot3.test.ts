import { expect, it, vi } from "vitest";
import { creerServiceFiches } from "./fiches";
it("supprime uniquement la fiche confirmée et propage les échecs", async () => {
  const fiche = { id: "1", version: 0, nom: "Camille fictive", entreprise: "", coordonnees: "", notes: "" };
  const depot = { lire: vi.fn(), modifier: vi.fn(), supprimer: vi.fn().mockResolvedValue(undefined) };
  const service = creerServiceFiches(depot);
  await service.supprimer("1", fiche);
  expect(depot.supprimer).toHaveBeenCalledWith("1", fiche);
  depot.supprimer.mockRejectedValueOnce(new Error("panne"));
  await expect(service.supprimer("1", fiche)).rejects.toThrow("panne");
});

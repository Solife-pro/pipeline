import { expect, it, vi } from "vitest";
import { creerServiceFiches } from "./fiches";

it("valide et enregistre les informations sans modifier un autre contact", async () => {
  const depot = { lire: vi.fn(), supprimer: vi.fn(), modifier: vi.fn().mockResolvedValue({ id: "1", nom: "Camille", entreprise: "Exemple", coordonnees: "test", notes: "Note" }) };
  const service = creerServiceFiches(depot);
  const ancien = { id: "1", version: 0, nom: "Camille", entreprise: "", coordonnees: "", notes: "" };
  await expect(service.modifier("1", { nom: " Camille ", entreprise: "Exemple", coordonnees: "test", notes: "Note" }, ancien)).resolves.toMatchObject({ id: "1", nom: "Camille" });
  expect(depot.modifier).toHaveBeenCalledWith("1", { nom: "Camille", entreprise: "Exemple", coordonnees: "test", notes: "Note" }, ancien);
  await expect(service.modifier("1", { nom: "  ", entreprise: "", coordonnees: "", notes: "" }, ancien)).rejects.toThrow();
  expect(depot.modifier).toHaveBeenCalledTimes(1);
});

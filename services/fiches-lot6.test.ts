import { expect, it, vi } from "vitest";
import { creerServiceFiches, estARelancer } from "./fiches";
it("compare la date de relance au jour local choisi", () => {
  expect(estARelancer("2028-02-29", "2028-02-29")).toBe(true);
  expect(estARelancer("2028-03-01", "2028-02-29")).toBe(false);
  expect(estARelancer("", "2028-02-29")).toBe(false);
});
it("refuse une date inexistante", async () => {
  const depot = { lire: vi.fn(), modifier: vi.fn(), supprimer: vi.fn() };
  const ancien = { id: "1", version: 0, nom: "Camille fictive", entreprise: "", coordonnees: "", notes: "" };
  await expect(creerServiceFiches(depot).modifier("1", { nom: ancien.nom, entreprise: "", coordonnees: "", notes: "", relance: "2027-02-29" }, ancien)).rejects.toThrow();
  expect(depot.modifier).not.toHaveBeenCalled();
});

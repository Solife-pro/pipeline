import { describe, expect, it, vi } from "vitest";
import { creerServiceContacts } from "./contacts";

describe("service de contacts", () => {
  it("refuse les noms trop longs sans appeler le dépôt", async () => {
    const depot = { ajouter: vi.fn(), lister: vi.fn() };
    await expect(creerServiceContacts(depot).ajouter("a".repeat(201))).rejects.toThrow("200 caractères maximum");
    expect(depot.ajouter).not.toHaveBeenCalled();
  });
  it("refuse les noms vides sans appeler le dépôt", async () => {
    const depot = { ajouter: vi.fn(), lister: vi.fn() };
    await expect(creerServiceContacts(depot).ajouter("   ")).rejects.toThrow("Nom obligatoire");
    expect(depot.ajouter).not.toHaveBeenCalled();
  });
  it("nettoie le nom et renvoie le contact ajouté", async () => {
    const depot = { ajouter: vi.fn().mockResolvedValue({ id: "1", nom: "Camille" }), lister: vi.fn() };
    await expect(creerServiceContacts(depot).ajouter(" Camille ")).resolves.toEqual({ id: "1", nom: "Camille" });
    expect(depot.ajouter).toHaveBeenCalledWith("Camille");
  });
  it("propage une erreur de stockage sans annoncer de succès", async () => {
    const depot = { ajouter: vi.fn().mockRejectedValue(new Error("indisponible")), lister: vi.fn() };
    await expect(creerServiceContacts(depot).ajouter("Camille")).rejects.toThrow("indisponible");
  });
});

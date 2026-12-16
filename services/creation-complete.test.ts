import { expect, it, vi } from "vitest";
import { creerServiceContacts, validerDetailsCreation } from "./contacts";

it("valide les détails avant toute écriture", async () => {
  const depot = { ajouter: vi.fn(), lister: vi.fn() };
  const service = creerServiceContacts(depot);
  await expect(Reflect.apply(service.ajouter, service, ["Camille", "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", { entreprise: "", coordonnees: "", notes: "", priorite: "Haute", etape: "Contacté", relance: "2026-02-30" }])).rejects.toThrow();
  expect(() => validerDetailsCreation({ entreprise: "", coordonnees: "", notes: "", priorite: "Haute", etape: "Contacté", relance: "2026-12-16" })).not.toThrow();
  expect(() => validerDetailsCreation({ entreprise: "", coordonnees: "", notes: "", priorite: "Haute", etape: "Contacté", relance: "61216-02-02" })).toThrow();
  expect(depot.ajouter).not.toHaveBeenCalled();
});

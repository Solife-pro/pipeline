import { describe, expect, it, vi } from "vitest";
import { creerHandlers } from "./contacts-http";

const requete = (body: string) => new Request("http://localhost/api/contacts", { method: "POST", headers: { "content-type": "application/json" }, body });

describe("transport HTTP du lot 1", () => {
  it("renvoie 201 et la fiche ajoutée", async () => {
    const service = { ajouter: vi.fn().mockResolvedValue({ id: "1", nom: "Camille" }), lister: vi.fn() };
    const response = await creerHandlers(service).POST(requete(JSON.stringify({ nom: "Camille" })));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: "1", nom: "Camille" });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("rejette un JSON invalide sans appeler le service", async () => {
    const service = { ajouter: vi.fn(), lister: vi.fn() };
    expect((await creerHandlers(service).POST(requete("{"))).status).toBe(400);
    expect(service.ajouter).not.toHaveBeenCalled();
  });
  it("masque les détails d'une panne du stockage", async () => {
    const service = { ajouter: vi.fn().mockRejectedValue(new Error("detail-interne")), lister: vi.fn() };
    const response = await creerHandlers(service).POST(requete(JSON.stringify({ nom: "Camille" })));
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("detail-interne");
  });
});

import { expect, it, vi } from "vitest";
import { creerHandlersFiches } from "./fiches-http";
it("ne confirme pas une suppression ayant échoué", async () => {
  const service = { lire: vi.fn(), modifier: vi.fn(), supprimer: vi.fn().mockRejectedValue(new Error("secret")) };
  const res = await creerHandlersFiches(service).DELETE("1", new Request("http://localhost", { method: "DELETE", body: JSON.stringify({ ancien: { id: "1" } }) }));
  expect(res.ok).toBe(false);
  expect(await res.text()).not.toContain("secret");
});

it("renvoie la fiche et ne masque pas un échec comme un succès", async () => {
  const service = { supprimer: vi.fn(), lire: vi.fn().mockResolvedValue({ id: "1", nom: "Camille", entreprise: "", coordonnees: "", notes: "" }), modifier: vi.fn().mockRejectedValue(new Error("secret")) };
  const handlers = creerHandlersFiches(service);
  expect((await handlers.GET("1")).status).toBe(200);
  const res = await handlers.PUT("1", new Request("http://localhost", { method: "PUT", body: JSON.stringify({ champs: {}, ancien: {} }) }));
  expect(res.ok).toBe(false);
  expect(await res.text()).not.toContain("secret");
});

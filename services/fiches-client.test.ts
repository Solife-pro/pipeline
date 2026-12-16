import { afterEach, expect, it, vi } from "vitest";

const fiche = { id: "a/b", nom: "Camille", entreprise: "", coordonnees: "", notes: "", version: 2 };
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("charge la fiche avec l'identifiant encodé et le signal fourni", async () => {
  const { lireFiche } = await import("./fiches-client");
  const fetchMock = vi.fn().mockResolvedValue(Response.json(fiche));
  vi.stubGlobal("fetch", fetchMock);
  const signal = new AbortController().signal;
  await expect(lireFiche(fiche.id, signal)).resolves.toEqual(fiche);
  expect(fetchMock).toHaveBeenCalledWith("/api/contacts/a%2Fb", { cache: "no-store", signal });
});

it("signale une lecture HTTP échouée et propage l'annulation", async () => {
  const { lireFiche } = await import("./fiches-client");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(null, { status: 500 })).mockRejectedValueOnce(new DOMException("Annulé", "AbortError")));
  const controller = new AbortController();
  await expect(lireFiche(fiche.id, controller.signal)).rejects.toThrow();
  controller.abort();
  await expect(lireFiche(fiche.id, controller.signal)).rejects.toMatchObject({ name: "AbortError" });
});

it("transmet les champs et la version lors d'une modification", async () => {
  const { modifierFiche } = await import("./fiches-client");
  const fetchMock = vi.fn().mockResolvedValue(Response.json({ ...fiche, version: 3 }));
  vi.stubGlobal("fetch", fetchMock);
  const signal = new AbortController().signal;
  const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(signal);
  const champs = { nom: "Nouveau", entreprise: "", coordonnees: "", notes: "" };
  await expect(modifierFiche(fiche.id, champs, fiche)).resolves.toEqual({ ...fiche, version: 3 });
  expect(timeout).toHaveBeenCalledWith(30000);
  expect(fetchMock).toHaveBeenCalledWith("/api/contacts/a%2Fb", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ champs, ancien: fiche }), signal });
});

it("transmet la version et exige confirmation de suppression", async () => {
  const { supprimerFiche } = await import("./fiches-client");
  const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ supprime: true })).mockResolvedValueOnce(Response.json({ supprime: false }));
  vi.stubGlobal("fetch", fetchMock);
  const signal = new AbortController().signal;
  const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(signal);
  await expect(supprimerFiche(fiche.id, fiche)).resolves.toBeUndefined();
  expect(timeout).toHaveBeenCalledWith(30000);
  expect(fetchMock).toHaveBeenCalledWith("/api/contacts/a%2Fb", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ ancien: fiche }), signal });
  await expect(supprimerFiche(fiche.id, fiche)).rejects.toThrow("Réponse invalide");
});

it.each(["PUT", "DELETE"] as const)("propage conflit, échec et expiration pour %s", async (method) => {
  const { modifierFiche, supprimerFiche } = await import("./fiches-client");
  const fetchMock = vi.fn().mockResolvedValueOnce(new Response(null, { status: 409 })).mockResolvedValueOnce(new Response(null, { status: 500 })).mockRejectedValueOnce(new DOMException("Délai dépassé", "TimeoutError"));
  vi.stubGlobal("fetch", fetchMock);
  const execute = () => method === "PUT" ? modifierFiche(fiche.id, fiche, fiche) : supprimerFiche(fiche.id, fiche);
  await expect(execute()).rejects.toThrow("CONFLIT");
  await expect(execute()).rejects.toThrow("ECHEC");
  await expect(execute()).rejects.toMatchObject({ name: "TimeoutError" });
});

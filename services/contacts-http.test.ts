import { describe, expect, it, vi } from "vitest";
import { creerHandlers } from "./contacts-http";
import { CreationSupprimee, CreationModifiee } from "./contacts";

const requete = (body: string) => new Request("http://localhost/api/contacts", { method: "POST", headers: { "content-type": "application/json" }, body });

describe("transport HTTP du lot 1", () => {
  it("journalise uniquement le code autorisé lors d'une erreur GET", async () => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const erreur = Object.assign(new Error("secret-message"), { code: "SQLITE_BUSY", secret: "secret-valeur" });
      const response = await creerHandlers({ ajouter: vi.fn(), lister: vi.fn().mockRejectedValue(erreur) }).GET();
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ erreur: "Impossible de charger les contacts." });
      expect(journal.mock.calls).toEqual([["contacts GET: SQLITE_BUSY"]]);
    } finally { journal.mockRestore(); }
  });
  it.each([401, 403, 404, 429, 500, 502, 503])("journalise uniquement le statut HTTP autorisé %i", async status => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const erreur = { code: "SERVER_ERROR", cause: { status, message: "secret" }, message: "secret" };
      const response = await creerHandlers({ ajouter: vi.fn(), lister: vi.fn().mockRejectedValue(erreur) }).GET();
      expect(response.status).toBe(500);
      expect(journal.mock.calls).toEqual([[`contacts GET: SERVER_ERROR HTTP ${status}`]]);
    } finally { journal.mockRestore(); }
  });
  it.each([undefined, null, 418, "401", { toString() { throw new Error("secret"); } }])("masque les statuts inconnus ou mal formés", async status => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await creerHandlers({ ajouter: vi.fn(), lister: vi.fn().mockRejectedValue({ code: "SERVER_ERROR", cause: { status } }) }).GET();
      expect(response.status).toBe(500);
      expect(journal.mock.calls).toEqual([["contacts GET: SERVER_ERROR HTTP AUTRE"]]);
    } finally { journal.mockRestore(); }
  });
  it.each([{ code: "SERVER_ERROR", get cause(): never { throw new Error("secret"); } }, { code: "SERVER_ERROR", cause: { get status(): never { throw new Error("secret"); } } }, { code: "SERVER_ERROR" }])("gère une cause absente ou inaccessible", async erreur => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await creerHandlers({ ajouter: vi.fn(), lister: vi.fn().mockRejectedValue(erreur) }).GET();
      expect(response.status).toBe(500);
      expect(journal.mock.calls).toEqual([["contacts GET: SERVER_ERROR HTTP AUTRE"]]);
    } finally { journal.mockRestore(); }
  });
  it("ne lit pas la cause des autres erreurs", async () => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    const cause = vi.fn(() => { throw new Error("secret"); });
    try {
      await creerHandlers({ ajouter: vi.fn(), lister: vi.fn().mockRejectedValue({ code: "SQLITE_ERROR", get cause() { return cause(); } }) }).GET();
      expect(cause).not.toHaveBeenCalled();
      expect(journal.mock.calls).toEqual([["contacts GET: SQLITE_ERROR"]]);
    } finally { journal.mockRestore(); }
  });
  it.each(["HRANA_PROTO_ERROR", "SQLITE_ERROR", "URL_INVALID"])("reconnaît le code autorisé %s", async code => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await creerHandlers({ ajouter: vi.fn(), lister: vi.fn().mockRejectedValue({ code, message: "secret" }) }).GET();
      expect(journal.mock.calls).toEqual([[`contacts GET: ${code}`]]);
    } finally { journal.mockRestore(); }
  });
  it.each([null, "secret", { code: "SECRET_URL", message: "secret", stack: "secret" }, { get code(): never { throw new Error("secret"); } }])("ne divulgue pas une erreur non reconnue ou inaccessible", async erreur => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await creerHandlers({ ajouter: vi.fn(), lister: vi.fn().mockRejectedValue(erreur) }).GET();
      expect(response.status).toBe(500);
      expect(await response.text()).toBe('{"erreur":"Impossible de charger les contacts."}');
      expect(journal.mock.calls).toEqual([["contacts GET: AUTRE"]]);
    } finally { journal.mockRestore(); }
  });
  it.each([[CreationSupprimee, 410, "creation_supprimee"], [CreationModifiee, 409, "creation_modifiee"]] as const)("signale explicitement une reprise dont la fiche a changé", async (Erreur, status, code) => {
    const service = { ajouter: vi.fn().mockRejectedValue(new Erreur()), lister: vi.fn() };
    const response = await creerHandlers(service).POST(requete(JSON.stringify({ nom: "Camille" })));
    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ code });
  });
  it("transmet l'identifiant de la demande au service", async () => {
    const id = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
    const service = { ajouter: vi.fn().mockResolvedValue({ id, nom: "Camille" }), lister: vi.fn() };
    const response = await creerHandlers(service).POST(requete(JSON.stringify({ nom: "Camille", id })));
    expect(response.status).toBe(201);
    expect(service.ajouter).toHaveBeenCalledWith("Camille", id);
  });
  it("rejette un identifiant mal formé avant le service", async () => {
    const service = { ajouter: vi.fn(), lister: vi.fn() };
    const response = await creerHandlers(service).POST(requete(JSON.stringify({ nom: "Camille", id: "invalide" })));
    expect(response.status).toBe(400);
    expect(service.ajouter).not.toHaveBeenCalled();
  });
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

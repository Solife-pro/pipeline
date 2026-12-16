import { describe, expect, it, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { creerDepotContacts } from "../data/contacts-sqlite";
import { creerServiceContacts } from "../services/contacts";
import { creerHandlers } from "../services/contacts-http";
import { creerGestionnaireDemandes, envoyerDemande } from "../app/lot-1/client";

const id = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
function memoire(initial: string | null = null) {
  let valeur = initial;
  return { getItem: () => valeur, setItem: (_: string, v: string) => { valeur = v; }, removeItem: () => { valeur = null; } };
}

describe("coordination entre onglets", () => {
  it("sérialise deux gestionnaires avec Web Locks et préserve l'identifiant incertain", async () => {
    const stockage = memoire();
    const premier = creerGestionnaireDemandes(() => id, stockage);
    const second = creerGestionnaireDemandes(() => "123e4567-e89b-42d3-a456-426614174001", stockage);
    let liberer!: () => void;
    let demarre!: () => void;
    const bloque = new Promise<void>((resolve) => { liberer = resolve; });
    const poste = new Promise<void>((resolve) => { demarre = resolve; });
    const poster = vi.fn(async () => { demarre(); await bloque; throw new Error("réponse perdue"); });
    const a = envoyerDemande(premier, "Camille fictive", poster);
    await poste;
    const b = envoyerDemande(second, "Alex fictif", poster);
    expect(stockage.getItem()).toContain(id);
    liberer();
    await expect(a).rejects.toThrow("réponse perdue");
    await expect(b).rejects.toThrow("attend sa reprise");
    expect(poster).toHaveBeenCalledTimes(1);
    expect(second.lire()).toEqual({ id, nom: "Camille fictive" });
  });
  it("signale une reprise déjà résolue après une course sans second POST", async () => {
    const stockage = memoire(JSON.stringify({ id, nom: "Camille" }));
    const a = creerGestionnaireDemandes(() => id, stockage);
    const b = creerGestionnaireDemandes(() => id, stockage);
    let liberer!: () => void;
    let demarrer!: () => void;
    const attente = new Promise<void>((resolve) => { liberer = resolve; });
    const demarre = new Promise<void>((resolve) => { demarrer = resolve; });
    const poster = vi.fn(async () => { demarrer(); await attente; return Response.json({ id, nom: "Camille" }); });
    const premier = envoyerDemande(a, "Camille", poster, id);
    await demarre;
    const second = envoyerDemande(b, "Camille", poster, id);
    liberer();
    await premier;
    await expect(second).rejects.toMatchObject({ name: "RepriseDejaResolue" });
    expect(poster).toHaveBeenCalledTimes(1);
    expect(b.lire()).toBeNull();
  });
  it("interrompt un POST bloqué et libère le verrou en conservant la demande", async () => {
    vi.useFakeTimers();
    try {
      const stockage = memoire();
      const a = creerGestionnaireDemandes(() => id, stockage);
      const b = creerGestionnaireDemandes(() => id, stockage);
      let signal: AbortSignal | undefined;
      const poster = vi.fn((_url: string, init: RequestInit) => { signal = init.signal ?? undefined; return new Promise<Response>(() => {}); });
      const premier = envoyerDemande(a, "Camille", poster);
      const resultat = expect(premier).rejects.toThrow("Délai");
      await vi.waitFor(() => expect(poster).toHaveBeenCalled());
      const second = envoyerDemande(b, "Autre", poster);
      const rejetSecond = expect(second).rejects.toThrow("attend sa reprise");
      await vi.advanceTimersByTimeAsync(30000);
      await resultat;
      await rejetSecond;
      expect(signal?.aborted).toBe(true);
      expect(b.lire()).toEqual({ id, nom: "Camille" });
      expect(poster).toHaveBeenCalledTimes(1);
    } finally { vi.useRealTimers(); }
  });
  it("ne poste pas sans coordination inter-onglets disponible", async () => {
    const poster = vi.fn();
    const demandes = creerGestionnaireDemandes(() => id, memoire(), null);
    await expect(envoyerDemande(demandes, "Camille fictive", poster)).rejects.toThrow();
    expect(poster).not.toHaveBeenCalled();
    expect(demandes.lire()).toBeNull();
  });
});

describe("reprise explicite", () => {
  it("reprend la même requête après une réponse perdue et un rechargement, sans doublon SQLite", async () => {
    const db = new DatabaseSync(":memory:");
    try {
      const handlers = creerHandlers(creerServiceContacts(creerDepotContacts(db)));
      const stockage = memoire();
      const premier = creerGestionnaireDemandes(() => id, stockage);
      const perdu = vi.fn(async (_url: string, init: RequestInit) => {
        expect((await handlers.POST(new Request("http://localhost/api/contacts", init))).status).toBe(201);
        throw new Error("réponse perdue");
      });
      await expect(envoyerDemande(premier, "Camille fictive", perdu)).rejects.toThrow();
      const recharge = creerGestionnaireDemandes(() => { throw new Error("nouvel id interdit"); }, stockage);
      expect(recharge.lire()).toEqual({ id, nom: "Camille fictive" });
      const post = vi.fn(async (_url: string, init: RequestInit) => handlers.POST(new Request("http://localhost/api/contacts", init)));
      await expect(envoyerDemande(recharge, "Autre nom", post)).rejects.toThrow();
      expect(post).not.toHaveBeenCalled();
      expect(await envoyerDemande(recharge, "Camille fictive", post, id)).toEqual({ id, nom: "Camille fictive" });
      expect(recharge.lire()).toBeNull();
      expect(await (await handlers.GET()).json()).toEqual([{ id, nom: "Camille fictive" }]);
    } finally { db.close(); }
  });
  it("ne poste pas si le stockage est illisible, corrompu ou refuse l'écriture", async () => {
    const poster = vi.fn();
    const stockages = [memoire("pas du json"), memoire('{"id":"incorrect","nom":"Camille"}'), { ...memoire(), getItem: () => { throw new Error("interdit"); } }, { ...memoire(), setItem: () => { throw new Error("quota"); } }];
    for (const stockage of stockages) {
      const demandes = creerGestionnaireDemandes(() => id, stockage);
      await expect(envoyerDemande(demandes, "Camille", poster)).rejects.toThrow();
    }
    expect(poster).not.toHaveBeenCalled();
  });
  it("ne crée aucune demande si celle à reprendre a disparu", async () => {
    const demandes = creerGestionnaireDemandes(() => id, memoire());
    const poster = vi.fn();
    await expect(envoyerDemande(demandes, "Camille", poster, id)).rejects.toThrow();
    expect(poster).not.toHaveBeenCalled();
    expect(demandes.lire()).toBeNull();
  });
  it.each([400, 409])("conserve et explique durablement le refus %i sans prétendre au succès", async (status) => {
    const stockage = memoire();
    const demandes = creerGestionnaireDemandes(() => id, stockage);
    await expect(envoyerDemande(demandes, "Camille fictive", async () => new Response(null, { status }))).rejects.toThrow(`Refus ${status}`);
    const recharge = creerGestionnaireDemandes(() => id, stockage);
    expect(recharge.lire()).toEqual({ id, nom: "Camille fictive", refus: status });
    const poster = vi.fn();
    await expect(envoyerDemande(recharge, "Camille fictive", poster, id)).rejects.toThrow();
    expect(poster).not.toHaveBeenCalled();
  });
  it("garde la demande en cas de réponse incorrecte ou d'échec serveur", async () => {
    for (const response of [new Response(null, { status: 500 }), Response.json({ id, nom: "Autre" })]) {
      const demandes = creerGestionnaireDemandes(() => id, memoire());
      await expect(envoyerDemande(demandes, "Camille", async () => response)).rejects.toThrow();
      expect(demandes.lire()).toEqual({ id, nom: "Camille" });
    }
  });
});

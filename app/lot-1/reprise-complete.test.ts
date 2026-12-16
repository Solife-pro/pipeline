import { expect, it } from "vitest";
import { creerGestionnaireDemandes, envoyerDemande } from "./client";

it("reprend après perte de réponse avec les champs originaux", async () => {
  const donnees = new Map<string, string>();
  const stockage = { getItem: (c: string) => donnees.get(c) ?? null, setItem: (c: string, v: string) => { donnees.set(c, v); }, removeItem: (c: string) => { donnees.delete(c); } };
  const verrous = { request: async (_n: string, _o: unknown, f: () => Promise<unknown>) => f() } as unknown as Pick<LockManager, "request">;
  const id = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
  const details = { entreprise: "Entreprise fictive", coordonnees: "contact fictif", notes: "notes fictives", priorite: "Haute", etape: "Contacté", relance: "2026-12-16" };
  let corps = "";
  const premiere = creerGestionnaireDemandes(() => id, stockage, verrous);
  await expect(Reflect.apply(envoyerDemande, null, [premiere, "Camille fictive", async (_u: string, init: RequestInit) => { corps = String(init.body); throw new Error("réponse perdue"); }, undefined, details])).rejects.toThrow();
  const reprise = creerGestionnaireDemandes(() => { throw new Error("nouvel id interdit"); }, stockage, verrous);
  await Reflect.apply(envoyerDemande, null, [reprise, "Camille fictive", async (_u: string, init: RequestInit) => { expect(String(init.body)).toBe(corps); return Response.json({ id, nom: "Camille fictive" }); }, id]);
  expect(JSON.parse(corps).details).toEqual(details);
  expect(reprise.lire()).toBeNull();
});

it("efface tous les champs d'une demande dont la fiche a été supprimée", async () => {
  const donnees = new Map<string, string>();
  const stockage = { getItem: (c: string) => donnees.get(c) ?? null, setItem: (c: string, v: string) => { donnees.set(c, v); }, removeItem: (c: string) => { donnees.delete(c); } };
  const verrous = { request: async (_n: string, _o: unknown, f: () => Promise<unknown>) => f() } as unknown as Pick<LockManager, "request">;
  const gestion = creerGestionnaireDemandes(() => "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", stockage, verrous);
  const details = { entreprise: "Entreprise fictive", coordonnees: "contact fictif", notes: "notes fictives", priorite: "Haute", etape: "Contacté", relance: "2026-12-16" };
  await expect(envoyerDemande(gestion, "Camille fictive", async () => new Response(null, { status: 410 }), undefined, details)).rejects.toThrow();
  expect(gestion.lire()).toMatchObject({ nom: "[supprimé]", refus: 410 });
  expect(JSON.stringify([...donnees.values()])).not.toContain("fictif");
  expect(gestion.lire()?.details).toBeUndefined();
});

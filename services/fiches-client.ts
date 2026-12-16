import type { Fiche, ModificationFiche } from "./fiches";

export async function lireFiche(id: string, signal: AbortSignal): Promise<Fiche> {
  const reponse = await fetch(`/api/contacts/${encodeURIComponent(id)}`, { cache: "no-store", signal });
  if (!reponse.ok) throw new Error();
  return reponse.json() as Promise<Fiche>;
}

export async function modifierFiche(id: string, champs: ModificationFiche, ancien: Fiche): Promise<Fiche> {
  const reponse = await fetch(`/api/contacts/${encodeURIComponent(id)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ champs, ancien }), signal: AbortSignal.timeout(30000) });
  if (!reponse.ok) throw new Error(reponse.status === 409 ? "CONFLIT" : "ECHEC");
  return reponse.json() as Promise<Fiche>;
}

export async function supprimerFiche(id: string, ancien: Fiche): Promise<void> {
  const reponse = await fetch(`/api/contacts/${encodeURIComponent(id)}`, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ ancien }), signal: AbortSignal.timeout(30000) });
  if (!reponse.ok) throw new Error(reponse.status === 409 ? "CONFLIT" : "ECHEC");
  const resultat: unknown = await reponse.json();
  if (!resultat || typeof resultat !== "object" || !("supprime" in resultat) || resultat.supprime !== true) throw new Error("Réponse invalide");
}

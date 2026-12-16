import { ConflitFiche, FicheInvalide, type Fiche, type ModificationFiche } from "./fiches";
type Service = { lire(id: string): Promise<Fiche | null>; modifier(id: string, champs: ModificationFiche, ancien: Fiche): Promise<Fiche>; supprimer(id: string, ancien: Fiche): Promise<void> };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export function creerHandlersFiches(service: Service) {
  return {
    async GET(id: string) {
      try { const fiche = await service.lire(id); return fiche ? json(fiche, 200) : json({ erreur: "Contact introuvable." }, 404); }
      catch { return json({ erreur: "Chargement impossible." }, 500); }
    },
    async DELETE(id: string, request: Request) {
      let body: { ancien: Fiche };
      try { body = await request.json(); } catch { return json({ erreur: "Requête invalide." }, 400); }
      if (!body || typeof body !== "object") return json({ erreur: "Requête invalide." }, 400);
      try { await service.supprimer(id, body.ancien); return json({ supprime: true }, 200); }
      catch (error) {
        if (error instanceof FicheInvalide) return json({ erreur: "Informations invalides." }, 400);
        if (error instanceof ConflitFiche) return json({ erreur: "La fiche a changé. Vérifie la version actuelle." }, 409);
        return json({ erreur: "Suppression impossible ou incertaine." }, 500);
      }
    },
    async PUT(id: string, request: Request) {
      let body: { champs: ModificationFiche; ancien: Fiche };
      try { body = await request.json(); } catch { return json({ erreur: "Requête invalide." }, 400); }
      if (!body || typeof body !== "object") return json({ erreur: "Requête invalide." }, 400);
      try { return json(await service.modifier(id, body.champs, body.ancien), 200); }
      catch (error) {
        if (error instanceof FicheInvalide) return json({ erreur: "Informations invalides." }, 400);
        if (error instanceof ConflitFiche) return json({ erreur: "La fiche a changé. Vérifie la version actuelle avant de réessayer." }, 409);
        return json({ erreur: "Enregistrement impossible ou incertain." }, 500);
      }
    },
  };
}

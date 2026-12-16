import { NomInvalide, type Contact } from "./contacts";

type Service = { ajouter(nom: string): Promise<Contact>; lister(): Promise<Contact[]> };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export function creerHandlers(service: Service) {
  return {
    async POST(request: Request) {
      let body: unknown;
      try { body = await request.json(); } catch { return json({ erreur: "Requête invalide." }, 400); }
      if (typeof body !== "object" || body === null || !("nom" in body) || typeof body.nom !== "string") return json({ erreur: "Requête invalide." }, 400);
      try { return json(await service.ajouter(body.nom), 201); }
      catch (error) {
        if (error instanceof NomInvalide) return json({ erreur: "Indique un nom." }, 400);
        return json({ erreur: "Impossible d’ajouter le contact." }, 500);
      }
    },
    async GET() {
      try { return json(await service.lister(), 200); }
      catch { return json({ erreur: "Impossible de charger les contacts." }, 500); }
    },
  };
}

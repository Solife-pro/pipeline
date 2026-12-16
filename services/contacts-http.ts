import { ConflitIdentifiant, CreationSupprimee, CreationModifiee, NomInvalide, type Contact, type DetailsCreation } from "./contacts";

type Service = { ajouter(nom: string, id?: string, details?: DetailsCreation): Promise<Contact>; lister(): Promise<Contact[]> };
const json = (body: unknown, status: number) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export function creerHandlers(service: Service) {
  return {
    async POST(request: Request) {
      let body: unknown;
      try { body = await request.json(); } catch { return json({ erreur: "Requête invalide." }, 400); }
      if (typeof body !== "object" || body === null || !("nom" in body) || typeof body.nom !== "string") return json({ erreur: "Requête invalide." }, 400);
      const id = "id" in body ? body.id : undefined;
      if (id !== undefined && (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) return json({ erreur: "Identifiant invalide." }, 400);
      const details = "details" in body ? body.details : undefined;
      try { return json(await (details !== undefined ? service.ajouter(body.nom, id as string | undefined, details as DetailsCreation) : id === undefined ? service.ajouter(body.nom) : service.ajouter(body.nom, id as string)), 201); }
      catch (error) {
        if (error instanceof NomInvalide) return json({ erreur: error.message }, 400);
        if (error instanceof CreationSupprimee) return json({ code: "creation_supprimee", erreur: error.message }, 410);
        if (error instanceof CreationModifiee) return json({ code: "creation_modifiee", erreur: error.message }, 409);
        if (error instanceof ConflitIdentifiant) return json({ erreur: "Cette demande correspond à un autre contact." }, 409);
        return json({ erreur: "Impossible d’ajouter le contact." }, 500);
      }
    },
    async GET() {
      try { return json(await service.lister(), 200); }
      catch (error) {
        let code: unknown;
        try { if (typeof error === "object" && error !== null && "code" in error) code = error.code; } catch { /* code inaccessible */ }
        switch (code) {
          case "SQLITE_BUSY": console.error("contacts GET: SQLITE_BUSY"); break;
          case "SQLITE_ERROR": console.error("contacts GET: SQLITE_ERROR"); break;
          case "SERVER_ERROR": {
            let status: unknown;
            try {
              const cause = (error as { cause?: unknown }).cause;
              if (typeof cause === "object" && cause !== null) status = (cause as { status?: unknown }).status;
            } catch { /* cause ou statut inaccessible */ }
            switch (status) {
              case 401: case 403: case 404: case 429: case 500: case 502: case 503:
                console.error(`contacts GET: SERVER_ERROR HTTP ${status}`); break;
              default: console.error("contacts GET: SERVER_ERROR HTTP AUTRE");
            }
            break;
          }
          case "HRANA_PROTO_ERROR": console.error("contacts GET: HRANA_PROTO_ERROR"); break;
          case "URL_INVALID": console.error("contacts GET: URL_INVALID"); break;
          case "CONFIGURATION_TURSO_INVALIDE": console.error("contacts GET: CONFIGURATION_TURSO_INVALIDE"); break;
          case "STOCKAGE_LOCAL_REFUSE": console.error("contacts GET: STOCKAGE_LOCAL_REFUSE"); break;
          default: console.error("contacts GET: AUTRE");
        }
        return json({ erreur: "Impossible de charger les contacts." }, 500);
      }
    },
  };
}

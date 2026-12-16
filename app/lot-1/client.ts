import type { Contact, DetailsCreation } from "../../services/contacts";

const CLE_DEMANDE = "pipeline-lot1-demande-en-attente-v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Stockage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function creerGestionnaireDemandes(nouvelIdentifiant: () => string, stockage: Stockage, verrous: Pick<LockManager, "request"> | null | undefined = globalThis.navigator?.locks) {
  function lire(): { nom: string; id: string; details?: DetailsCreation; refus?: 400 | 409 | 410 } | null {
    const brut = stockage.getItem(CLE_DEMANDE);
    if (brut === null) return null;
    const valeur: unknown = JSON.parse(brut);
    if (!valeur || typeof valeur !== "object" || !("id" in valeur) || typeof valeur.id !== "string" || !UUID.test(valeur.id) || !("nom" in valeur) || typeof valeur.nom !== "string" || !valeur.nom.trim() || valeur.nom !== valeur.nom.trim() || valeur.nom.length > 200) throw new Error("Demande stockée invalide");
    if ("refus" in valeur && valeur.refus !== 400 && valeur.refus !== 409 && valeur.refus !== 410) throw new Error("Demande stockée invalide");
    let details: DetailsCreation | undefined;
    if ("details" in valeur) {
      const d = valeur.details;
      if (!d || typeof d !== "object" || Array.isArray(d) || Object.keys(d).sort().join(",") !== "coordonnees,entreprise,etape,notes,priorite,relance" || Object.values(d).some(v => typeof v !== "string")) throw new Error("Demande stockée invalide");
      details = d as DetailsCreation;
    }
    return { id: valeur.id, nom: valeur.nom, ...(details ? { details } : {}), ...("refus" in valeur ? { refus: valeur.refus as 400 | 409 | 410 } : {}) };
  }
  return {
    async executer<T>(action: () => Promise<T>): Promise<T> {
      if (!verrous || typeof verrous.request !== "function") throw new Error("Coordination entre onglets indisponible");
      return verrous.request("pipeline-lot1-demande-v1", { mode: "exclusive" }, action);
    },
    lire,
    identifiant(nom: string, details?: DetailsCreation) {
      const existante = lire();
      if (existante) {
        if (existante.nom !== nom) throw new Error("Une autre demande attend sa reprise");
        return existante.id;
      }
      const demande = { nom, id: nouvelIdentifiant(), ...(details ? { details } : {}) };
      if (!UUID.test(demande.id) || !nom.trim() || nom !== nom.trim() || nom.length > 200) throw new Error("Demande invalide");
      stockage.setItem(CLE_DEMANDE, JSON.stringify(demande));
      const verifiee = lire();
      if (!verifiee || verifiee.id !== demande.id || verifiee.nom !== nom || JSON.stringify(verifiee.details) !== JSON.stringify(details)) throw new Error("Stockage indisponible");
      return demande.id;
    },
    marquerRefus(id: string, nom: string, refus: 400 | 409 | 410) {
      const demande = lire();
      if (!demande || demande.id !== id || demande.nom !== nom) throw new Error("Demande modifiée");
      stockage.setItem(CLE_DEMANDE, JSON.stringify({ id, nom: refus === 410 ? "[supprimé]" : nom, ...(refus !== 410 && demande.details ? { details: demande.details } : {}), refus }));
      if (lire()?.refus !== refus) throw new Error("Stockage indisponible");
    },
    confirmer(id: string, nom: string) {
      const demande = lire();
      if (!demande || demande.id !== id || demande.nom !== nom) throw new Error("Demande modifiée");
      stockage.removeItem(CLE_DEMANDE);
      if (lire() !== null) throw new Error("Stockage indisponible");
    },
  };
}

export async function envoyerDemande(demandes: ReturnType<typeof creerGestionnaireDemandes>, nom: string, poster: (url: string, init: RequestInit) => Promise<Response>, idReprise?: string, details?: DetailsCreation): Promise<Contact> {
  return demandes.executer(async () => {
    const demande = demandes.lire();
    if (idReprise && !demande) throw Object.assign(new Error("Demande déjà résolue ou retirée : vérifie la liste."), { name: "RepriseDejaResolue" });
    if (idReprise && (demande?.id !== idReprise || demande.nom !== nom)) throw new Error("Demande à reprendre introuvable");
    if (demande?.refus) throw new Error(`Refus ${demande.refus}`);
    if (!idReprise && demande) throw new Error("Une autre demande attend sa reprise");
    const id = idReprise ?? demandes.identifiant(nom, details);
    const detailsOriginaux = idReprise ? demande?.details : details;
    const controller = new AbortController();
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    const expiration = new Promise<never>((_, rejeter) => {
      minuteur = setTimeout(() => { controller.abort(); rejeter(new Error("Délai dépassé : résultat incertain")); }, 30000);
    });
    let resultat: { refus: 400 | 409 | 410 } | { contact: unknown };
    try {
      resultat = await Promise.race([expiration, (async () => {
        const response = await poster("/api/contacts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nom, id, ...(detailsOriginaux ? { details: detailsOriginaux } : {}) }), signal: controller.signal });
        if (response.status === 400 || response.status === 409 || response.status === 410) {
          return { refus: response.status as 400 | 409 | 410 };
        }
        if (!response.ok) throw new Error("Enregistrement incertain");
        return { contact: await response.json() as unknown };
      })()]);
    } finally { clearTimeout(minuteur); }
    if ("refus" in resultat) {
      demandes.marquerRefus(id, nom, resultat.refus);
      throw new Error(`Refus ${resultat.refus}`);
    }
    const contact = resultat.contact;
    if (!contact || typeof contact !== "object" || !("id" in contact) || contact.id !== id || !("nom" in contact) || contact.nom !== nom) throw new Error("Réponse invalide");
    demandes.confirmer(id, nom);
    return { id, nom };
  });
}

export async function ajouterDepuisFormulaire(nom: string, contacts: Contact[], envoyer: (nom: string) => Promise<Contact>) {
  const nettoye = nom.trim();
  if (!nettoye) return { contacts, erreur: "Indique un nom." };
  try {
    const contact = await envoyer(nettoye);
    return { contacts: [...contacts, contact], erreur: "" };
  } catch {
    return { contacts, erreur: "Impossible d’ajouter le contact. Réessaie." };
  }
}

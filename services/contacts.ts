export type Contact = { id: string; nom: string };
export type DetailsCreation = { entreprise: string; coordonnees: string; notes: string; priorite: string; etape: string; relance: string };
export interface ContactsRepository {
  ajouter(nom: string, id?: string, details?: DetailsCreation): Promise<Contact>;
  lister(): Promise<Contact[]>;
}

export class NomInvalide extends Error {
  constructor(message = "Nom obligatoire") { super(message); this.name = "NomInvalide"; }
}

export class CreationSupprimee extends Error {
  constructor() { super("La fiche créée a été supprimée"); this.name = "CreationSupprimee"; }
}
export class CreationModifiee extends Error {
  constructor() { super("La fiche créée a été modifiée"); this.name = "CreationModifiee"; }
}

export class ConflitIdentifiant extends Error {
  constructor() { super("Identifiant déjà utilisé"); this.name = "ConflitIdentifiant"; }
}

export function validerDetailsCreation(details: DetailsCreation): void {
  if (!details || typeof details !== "object" || Object.keys(details).sort().join(",") !== "coordonnees,entreprise,etape,notes,priorite,relance" || [details.entreprise, details.coordonnees, details.notes, details.priorite, details.etape, details.relance].some(v => typeof v !== "string") || !["Haute", "Normale", "Basse"].includes(details.priorite) || !["", "À contacter", "Contacté", "Échange en cours"].includes(details.etape) || (details.relance !== "" && (!/^\d{4}-\d{2}-\d{2}$/.test(details.relance) || Number.isNaN(Date.parse(`${details.relance}T00:00:00Z`)) || new Date(`${details.relance}T00:00:00Z`).toISOString().slice(0, 10) !== details.relance))) throw new NomInvalide("Informations invalides : vérifie notamment la date de relance.");
}

export function creerServiceContacts(depot: ContactsRepository) {
  return {
    async ajouter(nom: string, id?: string, details?: DetailsCreation): Promise<Contact> {
      const nettoye = nom.trim();
      if (!nettoye) throw new NomInvalide();
      if (nettoye.length > 200) throw new NomInvalide("200 caractères maximum");
      if (details !== undefined) {
        validerDetailsCreation(details);
        return depot.ajouter(nettoye, id, details);
      }
      return id === undefined ? depot.ajouter(nettoye) : depot.ajouter(nettoye, id);
    },
    lister: () => depot.lister(),
  };
}

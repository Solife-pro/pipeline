export type Contact = { id: string; nom: string };
export interface ContactsRepository {
  ajouter(nom: string, id?: string): Promise<Contact>;
  lister(): Promise<Contact[]>;
}

export class NomInvalide extends Error {
  constructor(message = "Nom obligatoire") { super(message); this.name = "NomInvalide"; }
}

export class ConflitIdentifiant extends Error {
  constructor() { super("Identifiant déjà utilisé"); this.name = "ConflitIdentifiant"; }
}

export function creerServiceContacts(depot: ContactsRepository) {
  return {
    async ajouter(nom: string, id?: string): Promise<Contact> {
      const nettoye = nom.trim();
      if (!nettoye) throw new NomInvalide();
      if (nettoye.length > 200) throw new NomInvalide("200 caractères maximum");
      return id === undefined ? depot.ajouter(nettoye) : depot.ajouter(nettoye, id);
    },
    lister: () => depot.lister(),
  };
}

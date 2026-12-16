export type Contact = { id: string; nom: string };
export interface ContactsRepository {
  ajouter(nom: string): Promise<Contact>;
  lister(): Promise<Contact[]>;
}

export class NomInvalide extends Error {
  constructor() { super("Nom obligatoire"); this.name = "NomInvalide"; }
}

export function creerServiceContacts(depot: ContactsRepository) {
  return {
    async ajouter(nom: string): Promise<Contact> {
      const nettoye = nom.trim();
      if (!nettoye) throw new NomInvalide();
      return depot.ajouter(nettoye);
    },
    lister: () => depot.lister(),
  };
}

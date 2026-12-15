export type Contact = {
  nom: string;
  entreprise: string;
  coordonnees: string;
  etape: string;
  priorite: string;
  relance: string;
  notes: string;
};

export function enregistrerContact(contacts: Contact[], contact: Contact, index: number | null): Contact[] {
  if (index === null) return [...contacts, contact];
  return contacts.map((existant, position) => position === index ? contact : existant);
}

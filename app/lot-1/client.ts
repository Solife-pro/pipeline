import type { Contact } from "../../services/contacts";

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

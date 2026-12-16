export class ConflitFiche extends Error {}
export class FicheInvalide extends Error {}
export type Fiche = { id: string; nom: string; entreprise: string; coordonnees: string; notes: string; priorite?: string; etape?: string };
export type ModificationFiche = Omit<Fiche, "id">;
export interface DepotFiches { lire(id: string): Promise<Fiche | null>; modifier(id: string, champs: ModificationFiche, ancien: Fiche): Promise<Fiche>; supprimer(id: string, ancien: Fiche): Promise<void> }
export function correspondEtape(etape: string, filtre: string): boolean { return !filtre || etape === filtre; }
export function creerServiceFiches(depot: DepotFiches) {
  return {
    lire: (id: string) => depot.lire(id),
    async supprimer(id: string, ancien: Fiche): Promise<void> {
      if (!id || !ancien || ancien.id !== id || [ancien.nom, ancien.entreprise, ancien.coordonnees, ancien.notes].some(valeur => typeof valeur !== "string")) throw new FicheInvalide("Version initiale invalide");
      await depot.supprimer(id, ancien);
    },
    async modifier(id: string, champs: ModificationFiche, ancien: Fiche): Promise<Fiche> {
      if (!id || !champs || typeof champs.nom !== "string" || typeof champs.entreprise !== "string" || typeof champs.coordonnees !== "string" || typeof champs.notes !== "string") throw new FicheInvalide("Informations invalides");
      const nom = champs.nom.trim();
      if (!nom || nom.length > 200) throw new FicheInvalide("Nom invalide");
      if (!ancien || ancien.id !== id || [ancien.nom, ancien.entreprise, ancien.coordonnees, ancien.notes].some(valeur => typeof valeur !== "string")) throw new FicheInvalide("Version initiale invalide");
      if (champs.priorite !== undefined && !["Haute", "Normale", "Basse"].includes(champs.priorite)) throw new FicheInvalide("Priorité invalide");
      if (champs.etape !== undefined && !["", "À contacter", "Contacté", "Échange en cours"].includes(champs.etape)) throw new FicheInvalide("Étape invalide");
      return depot.modifier(id, { nom, entreprise: champs.entreprise, coordonnees: champs.coordonnees, notes: champs.notes, ...(champs.priorite === undefined ? {} : { priorite: champs.priorite }), ...(champs.etape === undefined ? {} : { etape: champs.etape }) }, ancien);
    },
  };
}

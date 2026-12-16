export class ConflitFiche extends Error {}
export class FicheInvalide extends Error {}
export type Fiche = { id: string; nom: string; entreprise: string; coordonnees: string; notes: string; version: number; priorite?: string; etape?: string; relance?: string };
export type ModificationFiche = Omit<Fiche, "id" | "version">;
export interface DepotFiches { lire(id: string): Promise<Fiche | null>; modifier(id: string, champs: ModificationFiche, ancien: Fiche): Promise<Fiche>; supprimer(id: string, ancien: Fiche): Promise<void> }
export function dateLocale(date: Date): string { return `${date.getFullYear().toString().padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
export function estARelancer(relance: string, jour: string): boolean { return Boolean(relance && jour && relance === jour); }
function dateValide(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const instant = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(instant.getTime()) && instant.toISOString().slice(0, 10) === date;
}
export function correspondEtape(etape: string, filtre: string): boolean { return !filtre || etape === filtre; }
export function creerServiceFiches(depot: DepotFiches) {
  return {
    lire: (id: string) => depot.lire(id),
    async supprimer(id: string, ancien: Fiche): Promise<void> {
      if (!id || !ancien || ancien.id !== id || !Number.isSafeInteger(ancien.version) || ancien.version < 0 || [ancien.nom, ancien.entreprise, ancien.coordonnees, ancien.notes].some(valeur => typeof valeur !== "string")) throw new FicheInvalide("Version initiale invalide");
      await depot.supprimer(id, ancien);
    },
    async modifier(id: string, champs: ModificationFiche, ancien: Fiche): Promise<Fiche> {
      if (!id || !champs || typeof champs.nom !== "string" || typeof champs.entreprise !== "string" || typeof champs.coordonnees !== "string" || typeof champs.notes !== "string") throw new FicheInvalide("Informations invalides");
      const nom = champs.nom.trim();
      if (!nom || nom.length > 200) throw new FicheInvalide("Nom invalide");
      if (!ancien || ancien.id !== id || !Number.isSafeInteger(ancien.version) || ancien.version < 0 || [ancien.nom, ancien.entreprise, ancien.coordonnees, ancien.notes].some(valeur => typeof valeur !== "string")) throw new FicheInvalide("Version initiale invalide");
      if (champs.priorite !== undefined && !["Haute", "Normale", "Basse"].includes(champs.priorite)) throw new FicheInvalide("Priorité invalide");
      if (champs.etape !== undefined && !["", "À contacter", "Contacté", "Échange en cours"].includes(champs.etape)) throw new FicheInvalide("Étape invalide");
      if (champs.relance !== undefined && (typeof champs.relance !== "string" || (champs.relance !== "" && !dateValide(champs.relance)))) throw new FicheInvalide("Date invalide");
      return depot.modifier(id, { nom, entreprise: champs.entreprise, coordonnees: champs.coordonnees, notes: champs.notes, ...(champs.priorite === undefined ? {} : { priorite: champs.priorite }), ...(champs.etape === undefined ? {} : { etape: champs.etape }), ...(champs.relance === undefined ? {} : { relance: champs.relance }) }, ancien);
    },
  };
}

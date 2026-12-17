export type FicheTableau = { id: string; nom: string; etape: string; priorite: string; relance: string; entreprise?: string };

export function syntheseTableau(fiches: FicheTableau[], jour: string) {
  return {
    total: fiches.length,
    echanges: fiches.filter(fiche => fiche.etape === "Échange en cours").length,
    relances: jour ? fiches.filter(fiche => fiche.relance && fiche.relance >= jour).sort((a, b) => a.relance.localeCompare(b.relance) || a.nom.localeCompare(b.nom)) : [],
  };
}

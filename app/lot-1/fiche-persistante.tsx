import type { FormEvent } from "react";
import type { Fiche, ModificationFiche } from "../../services/fiches";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Textarea } from "../../components/ui/textarea";
import { Select } from "../../components/ui/select";

function focaliserNom(element: HTMLInputElement | null) {
  element?.focus();
}

export function FichePersistanteEdition({ fiche, brouillon, focaliser = false, onSubmit, onCancel, onChange, disabled = false, sauvegardeBloquee = false }: { fiche: Fiche; brouillon?: ModificationFiche | null; focaliser?: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void; onChange?: (event: FormEvent<HTMLFormElement>) => void; disabled?: boolean; sauvegardeBloquee?: boolean }) {
  const prefix = `fiche-${fiche.id}`;
  const valeurs = brouillon ?? fiche;
  return <form onSubmit={onSubmit} onChange={onChange} className="space-y-3" aria-label={`Modifier ${fiche.nom}`}>
    <div className="grid gap-3 sm:grid-cols-2">
      <label htmlFor={`${prefix}-nom`} className="text-xs font-semibold">Nom<Input ref={focaliser && !disabled ? focaliserNom : undefined} id={`${prefix}-nom`} name="nom" defaultValue={valeurs.nom} required maxLength={200} disabled={disabled} /></label>
      <label htmlFor={`${prefix}-entreprise`} className="text-xs font-semibold">Entreprise<Input id={`${prefix}-entreprise`} name="entreprise" defaultValue={valeurs.entreprise} disabled={disabled} /></label>
      <label htmlFor={`${prefix}-coordonnees`} className="text-xs font-semibold">E-mail ou téléphone<Input id={`${prefix}-coordonnees`} name="coordonnees" defaultValue={valeurs.coordonnees} disabled={disabled} /></label>
      <label htmlFor={`${prefix}-etape`} className="text-xs font-semibold">Étape<Select id={`${prefix}-etape`} name="etape" defaultValue={valeurs.etape ?? ""} disabled={disabled}><option value="">Non définie</option><option>À contacter</option><option>Contacté</option><option>Échange en cours</option></Select></label>
      <label htmlFor={`${prefix}-priorite`} className="text-xs font-semibold">Priorité<Select id={`${prefix}-priorite`} name="priorite" defaultValue={valeurs.priorite ?? "Normale"} disabled={disabled}><option>Haute</option><option>Normale</option><option>Basse</option></Select></label>
      <label htmlFor={`${prefix}-relance`} className="text-xs font-semibold">Prochaine relance<Input id={`${prefix}-relance`} name="relance" type="date" defaultValue={valeurs.relance ?? ""} disabled={disabled} /></label>
      <label htmlFor={`${prefix}-notes`} className="text-xs font-semibold">Notes<Textarea id={`${prefix}-notes`} name="notes" defaultValue={valeurs.notes} rows={2} disabled={disabled} /></label>
    </div>
    <div className="flex flex-wrap gap-3"><Button type="submit" className="h-11" disabled={disabled || sauvegardeBloquee}>Enregistrer</Button><Button type="button" variant="outline" className="h-11" disabled={disabled} onClick={onCancel}>Annuler</Button></div>
  </form>;
}

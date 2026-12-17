import type { FormEvent } from "react";
import type { Fiche } from "../../services/fiches";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Textarea } from "../../components/ui/textarea";
import { Select } from "../../components/ui/select";

export function FichePersistanteEdition({ fiche, onSubmit, onCancel, onChange, disabled = false, sauvegardeBloquee = false }: { fiche: Fiche; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void; onChange?: () => void; disabled?: boolean; sauvegardeBloquee?: boolean }) {
  const prefix = `fiche-${fiche.id}`;
  return <form onSubmit={onSubmit} onChange={onChange} className="space-y-3" aria-label={`Modifier ${fiche.nom}`}>
    <div className="grid grid-cols-2 gap-3">
      <label htmlFor={`${prefix}-nom`} className="text-xs font-semibold">Nom<Input id={`${prefix}-nom`} name="nom" defaultValue={fiche.nom} required maxLength={200} disabled={disabled} /></label>
      <label htmlFor={`${prefix}-entreprise`} className="text-xs font-semibold">Entreprise<Input id={`${prefix}-entreprise`} name="entreprise" defaultValue={fiche.entreprise} disabled={disabled} /></label>
      <label htmlFor={`${prefix}-coordonnees`} className="text-xs font-semibold">E-mail ou téléphone<Input id={`${prefix}-coordonnees`} name="coordonnees" defaultValue={fiche.coordonnees} disabled={disabled} /></label>
      <label htmlFor={`${prefix}-etape`} className="text-xs font-semibold">Étape<Select id={`${prefix}-etape`} name="etape" defaultValue={fiche.etape ?? ""} disabled={disabled}><option value="">Non définie</option><option>À contacter</option><option>Contacté</option><option>Échange en cours</option></Select></label>
      <label htmlFor={`${prefix}-priorite`} className="text-xs font-semibold">Priorité<Select id={`${prefix}-priorite`} name="priorite" defaultValue={fiche.priorite ?? "Normale"} disabled={disabled}><option>Haute</option><option>Normale</option><option>Basse</option></Select></label>
      <label htmlFor={`${prefix}-relance`} className="text-xs font-semibold">Prochaine relance<Input id={`${prefix}-relance`} name="relance" type="date" defaultValue={fiche.relance ?? ""} disabled={disabled} /></label>
      <label htmlFor={`${prefix}-notes`} className="text-xs font-semibold">Notes<Textarea id={`${prefix}-notes`} name="notes" defaultValue={fiche.notes} rows={2} disabled={disabled} /></label>
    </div>
    <div className="flex flex-wrap gap-3"><Button type="submit" disabled={disabled || sauvegardeBloquee}>Enregistrer</Button><Button type="button" variant="outline" disabled={disabled} onClick={onCancel}>Annuler</Button></div>
  </form>;
}

import type { FormEvent } from "react";
import type { Contact } from "../services/contacts-demo";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { Textarea } from "../components/ui/textarea";

const champ = "h-11 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const label = "min-w-0 text-xs font-semibold text-muted-foreground";

export function FicheEdition({ contact, onSubmit, onCancel }: { contact: Contact; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) {
  return (
    <form method="post" onSubmit={onSubmit} className="space-y-1 sm:space-y-3" aria-label={`Modifier ${contact.nom}`}>
      <div className="grid grid-cols-2 gap-x-3 gap-y-0 sm:grid-cols-3 sm:gap-y-1">
        <label htmlFor="edit-nom" className={label}>Nom<Input id="edit-nom" name="nom" required defaultValue={contact.nom} className={champ} /></label>
        <label htmlFor="edit-entreprise" className={label}>Entreprise<Input id="edit-entreprise" name="entreprise" defaultValue={contact.entreprise} className={champ} /></label>
        <label htmlFor="edit-coordonnees" className={label}>E-mail ou téléphone<Input id="edit-coordonnees" name="coordonnees" defaultValue={contact.coordonnees} className={champ} /></label>
        <label htmlFor="edit-etape" className={label}>Étape<Select id="edit-etape" name="etape" defaultValue={contact.etape} className={champ}><option value="">Choisir une étape</option><option>À contacter</option><option>Contacté</option><option>Échange en cours</option></Select></label>
        <label htmlFor="edit-priorite" className={label}>Priorité<Select id="edit-priorite" name="priorite" defaultValue={contact.priorite} className={champ}><option>Haute</option><option>Normale</option><option>Basse</option></Select></label>
        <label htmlFor="edit-relance" className={label}>Prochaine relance<Input id="edit-relance" name="relance" type="date" defaultValue={contact.relance} className={champ} /></label>
        <label htmlFor="edit-notes" className={`${label} col-span-2`}>Notes<Textarea id="edit-notes" name="notes" rows={1} defaultValue={contact.notes} className={`${champ} resize-y py-2`} /></label>
      </div>
      <div className="flex flex-wrap gap-3"><Button type="submit" className="h-11">Enregistrer</Button><Button type="button" variant="outline" className="h-11" onClick={onCancel}>Annuler</Button></div>
    </form>
  );
}

import { Button } from "../../components/ui/button";
export function ConfirmationSuppression({ nom, onConfirm, onCancel, disabled = false }: { nom: string; onConfirm: () => void; onCancel: () => void; disabled?: boolean }) {
  return <section aria-label="Confirmation de suppression" className="mt-4 rounded-lg border border-border p-3">
    <p>Supprimer définitivement la fiche de {nom} ? Cette action est irréversible.</p>
    <div className="mt-3 flex flex-wrap gap-3"><Button type="button" variant="destructive" disabled={disabled} onClick={onConfirm}>Confirmer la suppression</Button><Button type="button" variant="outline" disabled={disabled} onClick={onCancel}>Annuler</Button></div>
  </section>;
}

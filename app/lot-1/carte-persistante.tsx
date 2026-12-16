"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Contact } from "../../services/contacts";
import { correspondEtape, estARelancer, type Fiche } from "../../services/fiches";
import { lireFiche, modifierFiche, supprimerFiche } from "../../services/fiches-client";
import { Button } from "../../components/ui/button";
import { FichePersistanteEdition } from "./fiche-persistante";
import { ConfirmationSuppression } from "./confirmation-suppression";

export function CartePersistante({ contact, onChange, onDelete, filtre, onCharge, jour }: { contact: Contact; onChange: (fiche: Fiche) => void; onDelete: (id: string) => void; filtre: string; onCharge: (id: string, etape: string, relance: string) => void; jour: string | null }) {
  const [fiche, setFiche] = useState<Fiche | null>(null);
  const [edition, setEdition] = useState(false);
  const [confirmationSuppression, setConfirmationSuppression] = useState(false);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const occupe = useRef(false);
  const chargement = useRef<AbortController | null>(null);
  function charger() {
    chargement.current?.abort();
    const controller = new AbortController();
    chargement.current = controller;
    lireFiche(contact.id, controller.signal).then(result => { if (!controller.signal.aborted) { setFiche(result); onCharge(result.id, result.etape ?? "", result.relance ?? ""); } }).catch(() => { if (!controller.signal.aborted) setErreur("Chargement de la fiche impossible. Sa correspondance avec le filtre est inconnue."); });
  }
  useEffect(() => {
    charger();
    return () => chargement.current?.abort();
    // Le chargement dépend uniquement de l'identité de la fiche et du rappel stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contact.id, onCharge]);
  async function enregistrer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fiche || occupe.current) return;
    const values = new FormData(event.currentTarget);
    const champs = { nom: String(values.get("nom") ?? ""), entreprise: String(values.get("entreprise") ?? ""), coordonnees: String(values.get("coordonnees") ?? ""), notes: String(values.get("notes") ?? ""), priorite: String(values.get("priorite") ?? "Normale"), etape: String(values.get("etape") ?? ""), relance: String(values.get("relance") ?? "") };
    if (!champs.nom.trim()) { setErreur("Indique un nom."); return; }
    occupe.current = true; setEnvoi(true); setErreur("");
    try {
      const result = await modifierFiche(contact.id, champs, fiche);
      setFiche(result); onCharge(result.id, result.etape ?? "", result.relance ?? ""); onChange(result); setEdition(false);
    } catch (error) { setErreur(error instanceof Error && error.message === "CONFLIT" ? "La fiche a changé. Copie tes saisies puis recharge la page pour comparer." : "Enregistrement impossible ou incertain. Vérifie la fiche avant de réessayer."); }
    finally { occupe.current = false; setEnvoi(false); }
  }
  async function supprimer() {
    if (!fiche || occupe.current) return;
    occupe.current = true; setEnvoi(true); setErreur("");
    try {
      await supprimerFiche(contact.id, fiche);
      onDelete(contact.id);
    } catch (error) { setErreur(error instanceof Error && error.message === "CONFLIT" ? "La fiche a changé. Elle reste affichée : recharge la page pour comparer avant de réessayer." : "Suppression impossible ou incertaine. La fiche reste affichée : actualise pour vérifier avant de réessayer."); }
    finally { occupe.current = false; setEnvoi(false); }
  }
  if (!fiche) return erreur ? <div className="text-sm"><p role="alert" className="text-destructive">{contact.nom} : {erreur}</p><Button type="button" onClick={() => { setErreur(""); charger(); }} className="mt-2">Réessayer</Button></div> : <p className="text-sm text-muted-foreground">Chargement de la fiche…</p>;
  return <article hidden={Boolean(!correspondEtape(fiche.etape ?? "", filtre) || (jour !== null && !estARelancer(fiche.relance ?? "", jour)))} className="rounded-lg border border-border bg-card p-4 text-card-foreground">
    {erreur && <p role="alert" className="mb-3 text-sm text-destructive">{erreur}</p>}
    {edition ? <FichePersistanteEdition fiche={fiche} onSubmit={enregistrer} onCancel={() => { setEdition(false); setErreur(""); }} disabled={envoi} /> : <>
      <h3 className="font-semibold">{fiche.nom}</h3>
      <dl className="mt-3 space-y-1 text-sm"><div><dt className="inline font-semibold">Prochaine relance : </dt><dd className="inline">{fiche.relance || "Non renseignée"}</dd></div><div><dt className="inline font-semibold">Étape : </dt><dd className="inline">{fiche.etape || "Non définie"}</dd></div><div><dt className="inline font-semibold">Priorité : </dt><dd className="inline">{fiche.priorite ?? "Normale"}</dd></div><div><dt className="inline font-semibold">Entreprise : </dt><dd className="inline">{fiche.entreprise || "Non renseignée"}</dd></div><div><dt className="inline font-semibold">Coordonnées : </dt><dd className="inline break-words">{fiche.coordonnees || "Non renseignées"}</dd></div><div><dt className="inline font-semibold">Notes : </dt><dd className="inline whitespace-pre-wrap break-words">{fiche.notes || "Aucune"}</dd></div></dl>
      <div className="mt-4 flex flex-wrap gap-3"><Button type="button" variant="outline" disabled={envoi || confirmationSuppression} onClick={() => setEdition(true)}>Modifier</Button><Button type="button" variant="outline" disabled={envoi || confirmationSuppression} onClick={() => setConfirmationSuppression(true)}>Supprimer</Button></div>
      {confirmationSuppression && <ConfirmationSuppression nom={fiche.nom} disabled={envoi} onConfirm={() => void supprimer()} onCancel={() => { setConfirmationSuppression(false); setErreur(""); }} />}
    </>}
  </article>;
}

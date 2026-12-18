"use client";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import type { Contact } from "../../services/contacts";
import { correspondEtape, estARelancer, type Fiche, type ModificationFiche } from "../../services/fiches";
import { lireFiche, modifierFiche, supprimerFiche } from "../../services/fiches-client";
import { Button } from "../../components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import { FichePersistanteEdition } from "./fiche-persistante";
import { ConfirmationSuppression } from "./confirmation-suppression";

function lireSaisie(formulaire: HTMLFormElement): ModificationFiche {
  const values = new FormData(formulaire);
  return {
    nom: String(values.get("nom") ?? ""),
    entreprise: String(values.get("entreprise") ?? ""),
    coordonnees: String(values.get("coordonnees") ?? ""),
    notes: String(values.get("notes") ?? ""),
    priorite: String(values.get("priorite") ?? "Normale"),
    etape: String(values.get("etape") ?? ""),
    relance: String(values.get("relance") ?? ""),
  };
}

export function CartePersistante({ dialogue, filtreDialogue = "", prioriteDialogue = "", contact, onChange, onDelete, filtre, onCharge, onIndisponible, jour, prioriteFiltre = "", onEdition, onOperation, absent = false, generation = 0, relecture = 0, onFocusListe, pause = false, compact = false }: { dialogue?: HTMLUListElement | null; filtreDialogue?: string; prioriteDialogue?: string; compact?: boolean; contact: Contact; onChange: (fiche: Fiche) => void; onDelete: (id: string) => void; filtre: string; onCharge: (fiche: Fiche, generation: number) => void; onIndisponible?: (id: string, generation: number) => void; jour: string | null; prioriteFiltre?: string; onEdition?: (id: string, actif: boolean) => void; onOperation?: (id: string, actif: boolean) => void; absent?: boolean; generation?: number; relecture?: number; onFocusListe?: (dansDialogue: boolean) => void; pause?: boolean }) {
  const [fiche, setFiche] = useState<Fiche | null>(null);
  const [edition, setEdition] = useState(false);
  const [generationEdition, setGenerationEdition] = useState(generation);
  const [brouillon, setBrouillon] = useState<ModificationFiche | null>(null);
  const [confirmationSuppression, setConfirmationSuppression] = useState(false);
  const [erreur, setErreur] = useState("");
  const [erreurChargement, setErreurChargement] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const occupe = useRef(false);
  const chargement = useRef<AbortController | null>(null);
  const carteActive = useRef<HTMLElement>(null);
  const modifier = useRef<HTMLButtonElement>(null);
  const boutonSupprimer = useRef<HTMLButtonElement>(null);
  const retourFocus = useRef<"modifier" | "supprimer" | null>(null);

  function preparerRetourFocus() {
    const carte = carteActive.current;
    if (!carte) return () => false;
    const { ownerDocument } = carte;
    const origine = ownerDocument.activeElement;
    return () => carte.isConnected && carte === carteActive.current &&
      (ownerDocument.activeElement === ownerDocument.body ||
        (ownerDocument.activeElement === origine && carte.contains(origine)));
  }

  useLayoutEffect(() => {
    const action = retourFocus.current;
    if (!action) return;
    retourFocus.current = null;
    const bouton = (action === "modifier" ? modifier : boutonSupprimer).current;
    if (bouton && !bouton.disabled && !bouton.closest("[hidden]")) bouton.focus();
    else onFocusListe?.(Boolean(dialogue));
  });

  function fermerEdition(rendreFocus: () => boolean) {
    if (rendreFocus()) {
      if (absent) onFocusListe?.(Boolean(dialogue));
      else retourFocus.current = "modifier";
    }
    setEdition(false);
    setBrouillon(null);
    onEdition?.(contact.id, false);
  }

  function charger() {
    chargement.current?.abort();
    onIndisponible?.(contact.id, generation);
    const controller = new AbortController();
    chargement.current = controller;
    lireFiche(contact.id, controller.signal).then(result => { if (!controller.signal.aborted) { setFiche(result); setErreurChargement(false); onCharge(result, generation); } }).catch(() => { if (!controller.signal.aborted) setErreurChargement(true); });
  }
  useEffect(() => {
    if (!edition && !absent && !pause) charger();
    return () => chargement.current?.abort();
    // Une édition conserve sa version de départ ; elle sera rechargée à sa fermeture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contact.id, onCharge, generation, relecture, edition, absent, pause]);
  async function enregistrer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fiche || occupe.current || absent) return;
    const champs = lireSaisie(event.currentTarget);
    if (!champs.nom.trim()) { setErreur("Indique un nom."); return; }
    const rendreFocus = preparerRetourFocus();
    occupe.current = true; setEnvoi(true); onOperation?.(contact.id, true); setErreur("");
    try {
      const result = await modifierFiche(contact.id, champs, fiche);
      setFiche(result); onCharge(result, generation); onChange(result); fermerEdition(rendreFocus);
    } catch (error) { setErreur(error instanceof Error && error.message === "CONFLIT" ? "La fiche a changé. Copie tes saisies puis recharge la page pour comparer." : "Enregistrement impossible ou incertain. Vérifie la fiche avant de réessayer."); }
    finally { occupe.current = false; setEnvoi(false); onOperation?.(contact.id, false); }
  }
  async function supprimer() {
    if (!fiche || occupe.current) return;
    const rendreFocus = preparerRetourFocus();
    occupe.current = true; setEnvoi(true); onOperation?.(contact.id, true); setErreur("");
    try {
      await supprimerFiche(contact.id, fiche);
      if (rendreFocus()) onFocusListe?.(Boolean(dialogue));
      onDelete(contact.id);
    } catch (error) { setErreur(error instanceof Error && error.message === "CONFLIT" ? "La fiche a changé. Elle reste affichée : recharge la page pour comparer avant de réessayer." : "Suppression impossible ou incertaine. La fiche reste affichée : actualise pour vérifier avant de réessayer."); }
    finally { occupe.current = false; setEnvoi(false); onOperation?.(contact.id, false); }
  }
  function afficher(dansDialogue: boolean, compact: boolean, filtre: string, prioriteFiltre: string, jour: string | null) {
    const active = dansDialogue === Boolean(dialogue);
    const editionVisible = edition && active;
    if (!fiche) return erreurChargement ? <div className="text-sm"><p role="alert" className="text-destructive">{contact.nom} : Chargement de la fiche impossible. Sa correspondance avec le filtre est inconnue.</p><Button type="button" disabled={pause} onClick={charger} className="mt-2">Réessayer</Button></div> : <p className="text-sm text-muted-foreground">Chargement de la fiche…</p>;
    return <article ref={active ? carteActive : undefined} hidden={!editionVisible && !erreurChargement && Boolean(!correspondEtape(fiche.etape ?? "", filtre) || (prioriteFiltre && (fiche.priorite ?? "Normale") !== prioriteFiltre) || (jour !== null && !estARelancer(fiche.relance ?? "", jour)))} className="rounded-lg border border-border bg-card p-4 text-card-foreground">
      {erreurChargement && <div><p role="alert" className="text-sm text-destructive">Chargement de la fiche impossible. Les informations affichées peuvent être périmées.</p><Button type="button" disabled={pause} onClick={charger} className="mt-2">Réessayer</Button></div>}
      {absent && <p role="alert" className="mb-3 text-sm text-destructive">Cette fiche est absente de la liste actualisée. Son état est incertain : copie ton brouillon avant d’annuler. L’enregistrement est bloqué.</p>}
      {editionVisible && !absent && generation !== generationEdition && <p role="alert" className="mb-3 text-sm text-destructive">La fiche a pu changer depuis le début de l’édition. Ton brouillon est conservé ; compare les données avant d’enregistrer.</p>}
      {active && erreur && <p role="alert" className="mb-3 text-sm text-destructive">{erreur}</p>}
      {editionVisible ? <FichePersistanteEdition fiche={fiche} brouillon={brouillon} focaliser={dansDialogue} onSubmit={enregistrer} onChange={event => setBrouillon(lireSaisie(event.currentTarget))} onCancel={() => { if (brouillon && !window.confirm("La modification non enregistrée sera perdue. Annuler ?")) return; fermerEdition(preparerRetourFocus()); setErreur(""); }} disabled={envoi} sauvegardeBloquee={absent} /> : <>
        {compact ? <div className="compact-contact"><div className="contact-identite"><span className="contact-avatar" aria-hidden="true">{fiche.nom.trim().split(/\s+/).slice(0, 2).map(mot => mot[0]).join("").toUpperCase()}</span><div><h3 className="font-semibold">{fiche.nom}</h3><p className="break-words text-sm text-muted-foreground">{fiche.coordonnees || "Coordonnées non renseignées"}</p></div></div><dl><dt className="sr-only">Entreprise</dt><dd className="text-sm">{fiche.entreprise || "Non renseignée"}</dd></dl><dl><dt className="sr-only">Étape</dt><dd className={`dashboard-badge ${fiche.etape === "À contacter" ? "badge-amber" : fiche.etape === "Échange en cours" ? "badge-violet" : "badge-rose"}`}>{fiche.etape || "Non définie"}</dd></dl><dl><dt className="sr-only">Priorité</dt><dd className={`dashboard-badge ${fiche.priorite === "Haute" ? "badge-rose" : fiche.priorite === "Basse" ? "badge-green" : "badge-amber"}`}>{fiche.priorite ?? "Normale"}</dd></dl><dl><dt className="sr-only">Prochaine relance</dt><dd className="text-sm">{fiche.relance || "Non renseignée"}</dd></dl></div> : <h3 className="font-semibold">{fiche.nom}</h3>}
        {compact ? <details className="dashboard-notes mt-2 text-sm"><summary className="cursor-pointer font-semibold">Notes</summary><p className="whitespace-pre-wrap break-words">{fiche.notes || "Aucune"}</p></details> : <dl className="mt-3 space-y-1 text-sm"><div><dt className="inline font-semibold">Prochaine relance : </dt><dd className="inline">{fiche.relance || "Non renseignée"}</dd></div><div><dt className="inline font-semibold">Étape : </dt><dd className="inline">{fiche.etape || "Non définie"}</dd></div><div><dt className="inline font-semibold">Priorité : </dt><dd className="inline">{fiche.priorite ?? "Normale"}</dd></div><div><dt className="inline font-semibold">Entreprise : </dt><dd className="inline">{fiche.entreprise || "Non renseignée"}</dd></div><div><dt className="inline font-semibold">Coordonnées : </dt><dd className="inline break-words">{fiche.coordonnees || "Non renseignées"}</dd></div><div><dt className="inline font-semibold">Notes : </dt><dd className="inline whitespace-pre-wrap break-words">{fiche.notes || "Aucune"}</dd></div></dl>}
        <div className={`${compact ? "dashboard-actions" : ""} mt-2 flex flex-wrap gap-3`}><Button ref={active ? modifier : undefined} type="button" title="Modifier" variant="outline" disabled={!active || envoi || confirmationSuppression || erreurChargement} onClick={() => { setGenerationEdition(generation); setEdition(true); onEdition?.(contact.id, true); }}>{compact ? <><Pencil aria-hidden="true" /><span className="sr-only">Modifier</span></> : "Modifier"}</Button><Button ref={active ? boutonSupprimer : undefined} type="button" title="Supprimer" variant="outline" disabled={!active || envoi || confirmationSuppression || erreurChargement} onClick={() => setConfirmationSuppression(true)}>{compact ? <><Trash2 aria-hidden="true" /><span className="sr-only">Supprimer</span></> : "Supprimer"}</Button></div>
        {active && confirmationSuppression && <ConfirmationSuppression nom={fiche.nom} disabled={envoi} onConfirm={() => void supprimer()} onCancel={() => { if (preparerRetourFocus()()) retourFocus.current = "supprimer"; setConfirmationSuppression(false); setErreur(""); }} />}
      </>}
    </article>;
  }

  // Les deux vues partagent la lecture, les mutations et le brouillon de cette fiche.
  return <>
    {afficher(false, compact, filtre, prioriteFiltre, jour)}
    {dialogue && createPortal(
      <li>{afficher(true, false, filtreDialogue, prioriteDialogue, null)}</li>,
      dialogue,
    )}
  </>;
}

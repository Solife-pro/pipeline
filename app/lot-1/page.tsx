"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Textarea } from "../../components/ui/textarea";
import { Select } from "../../components/ui/select";
import { validerDetailsCreation, type Contact, type DetailsCreation } from "../../services/contacts";
import { listerContacts } from "../../services/contacts-client";
import { dateLocale, estARelancer, correspondEtape } from "../../services/fiches";
import { creerGestionnaireDemandes, envoyerDemande } from "./client";
import { CartePersistante } from "./carte-persistante";

export default function Lot1() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [filtre, setFiltre] = useState("");
  const [aujourdhui, setAujourdhui] = useState(false);
  const [jour, setJour] = useState("");
  const [etapes, setEtapes] = useState<Record<string, { etape: string; relance: string }>>({});
  const signalerEtape = useCallback((id: string, etape: string, relance: string) => setEtapes(precedentes => ({ ...precedentes, [id]: { etape, relance } })), []);
  useEffect(() => {
    const actualiserJour = () => setJour(dateLocale(new Date()));
    const initial = setTimeout(actualiserJour, 0);
    const intervalle = setInterval(actualiserJour, 60000);
    return () => { clearTimeout(initial); clearInterval(intervalle); };
  }, []);
  const [nom, setNom] = useState("");
  const [erreur, setErreur] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [statut, setStatut] = useState<"chargement" | "pret" | "echec">("chargement");
  const [envoi, setEnvoi] = useState(false);
  const demandes = useRef<ReturnType<typeof creerGestionnaireDemandes> | null>(null);
  const formulaire = useRef<HTMLFormElement>(null);
  const enCours = useRef(false);
  const versionListe = useRef(0);
  const [stockagePret, setStockagePret] = useState(false);
  const [stockageErreur, setStockageErreur] = useState(false);
  const [attente, setAttente] = useState<{ id: string; nom: string; refus?: 400 | 409 | 410 } | null>(null);

  async function rafraichir() {
    const version = ++versionListe.current;
    try {
      const result = await listerContacts();
      if (version === versionListe.current) { setContacts(result); setStatut("pret"); }
    } catch { if (version === versionListe.current) setStatut("echec"); }
  }

  useEffect(() => {
    function synchroniser() {
      try {
        if (!navigator.locks || typeof navigator.locks.request !== "function") throw new Error("Coordination indisponible");
        if (!demandes.current) demandes.current = creerGestionnaireDemandes(() => crypto.randomUUID(), window.localStorage);
        setAttente(demandes.current.lire());
        setStockageErreur(false);
      } catch { setStockageErreur(true); }
      setStockagePret(true);
    }
    synchroniser();
    function changement() { synchroniser(); void rafraichir(); }
    window.addEventListener("storage", changement);
    return () => window.removeEventListener("storage", changement);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const version = ++versionListe.current;
    async function charger() {
      try {
        const result = await listerContacts(controller.signal);
        if (version === versionListe.current) { setContacts(result); setStatut("pret"); }
      } catch {
        if (!controller.signal.aborted && version === versionListe.current) setStatut("echec");
      }
    }
    void charger();
    return () => controller.abort();
  }, []);

  async function envoyer(nomDemande: string, idReprise?: string, details?: DetailsCreation) {
    if (enCours.current || statut !== "pret" || !stockagePret || stockageErreur || !demandes.current) return;
    enCours.current = true;
    setEnvoi(true);
    setConfirmation("");
    try {
      const existante = demandes.current.lire();
      if (idReprise ? !existante || existante.nom !== nomDemande || existante.id !== idReprise : Boolean(existante)) {
        setAttente(existante);
        setErreur(!existante && idReprise ? "La demande n’est plus en attente. Elle a pu être résolue dans un autre onglet ou retirée : vérifie la liste actualisée." : "Une autre demande attend sa reprise explicite.");
        return;
      }
      if (!nomDemande.trim()) { setErreur("Indique un nom."); return; }
      const contact = await envoyerDemande(demandes.current, nomDemande.trim(), fetch, idReprise, details);
      setContacts((courants) => [...courants.filter((element) => element.id !== contact.id), contact]);
      setAttente(null); setErreur("");
      if (!idReprise) { setNom(""); formulaire.current?.reset(); }
      setConfirmation(`Contact « ${contact.nom} » enregistré. ${idReprise ? "La saisie affichée est conservée : annule-la avant un nouvel ajout si elle correspond à ce contact. " : ""}La liste peut nécessiter une actualisation.`);
    } catch (cause) {
      try {
        const incertaine = demandes.current.lire();
        setAttente(incertaine);
        if (incertaine?.refus) setErreur(`La demande a été refusée (${incertaine.refus}). Elle reste conservée pour examen.`);
        else if (incertaine) setErreur("Résultat incertain. Reprends la demande d’origine avant tout nouvel ajout.");
        else if (cause instanceof Error && cause.name === "RepriseDejaResolue") {
          setStockageErreur(false);
          setErreur("La demande n’est plus en attente. Elle a pu être résolue dans un autre onglet ou retirée : vérifie la liste actualisée.");
        } else setStockageErreur(true);
      } catch { setStockageErreur(true); }
    } finally { await rafraichir(); enCours.current = false; setEnvoi(false); }
  }

  function ajouter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const donnees = new FormData(event.currentTarget);
    const details: DetailsCreation = { entreprise: String(donnees.get("entreprise") ?? ""), coordonnees: String(donnees.get("coordonnees") ?? ""), etape: String(donnees.get("etape") ?? ""), priorite: String(donnees.get("priorite") ?? "Normale"), relance: String(donnees.get("relance") ?? ""), notes: String(donnees.get("notes") ?? "") };
    try { validerDetailsCreation(details); } catch { setErreur("Informations invalides : vérifie notamment la date de relance."); return; }
    void envoyer(nom, undefined, details);
  }

  return (
    <main className="min-h-screen bg-background px-5 py-12 text-foreground sm:px-8">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Pipeline · Lot 1</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Ajouter un contact</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Essai avec SQLite local. Une demande en attente peut conserver tous les champs dans le stockage du navigateur jusqu’à sa résolution. Utilise uniquement des données fictives ; la protection des données réelles n’est pas encore définie.</p>
        {confirmation && <p role="status" className="mt-4 text-sm">{confirmation}</p>}
        {stockageErreur && <p role="alert" className="mt-4 text-sm text-destructive">Stockage navigateur ou coordination entre onglets indisponible, ou demande corrompue : les ajouts sont bloqués. Ne l’efface pas : vérifie d’abord la liste et fais examiner la demande avant toute nouvelle saisie.</p>}
        {attente && !stockageErreur && <section aria-label="Demande à reprendre" className="mt-6 rounded-lg border border-border p-4">{attente.refus ? <><p role="alert">{attente.refus === 410 ? "La fiche associée à cette demande a été supprimée ; elle ne sera pas recréée. " : attente.refus === 409 ? "La fiche peut avoir été modifiée ou l’identifiant peut être en conflit. " : ""}La demande pour « {attente.nom} » (identifiant {attente.id}) a reçu un refus HTTP {attente.refus}. Ce refus ne prouve pas qu’une tentative antérieure a échoué. La demande reste conservée et les ajouts bloqués.</p><p>Diagnostic : actualise la liste, puis fais examiner le nom, l’identifiant et le code {attente.refus} avec les journaux côté serveur. Ne supprime pas la demande avant examen ; aucune résolution automatique n’est disponible.</p><Button type="button" disabled={envoi} onClick={() => void rafraichir()} className="mt-3">Actualiser la liste</Button></> : <><p>Une demande pour « {attente.nom} » a un résultat incertain. Reprends cette demande avec son identifiant d’origine avant tout nouvel ajout.</p><Button type="button" disabled={statut !== "pret" || envoi} onClick={() => void envoyer(attente.nom, attente.id)} className="mt-3">Reprendre la demande</Button></>}</section>}
        <form ref={formulaire} onSubmit={ajouter} noValidate className="mt-8 rounded-lg border border-border bg-card p-6 text-card-foreground">
          <label htmlFor="nom-contact" className="text-sm font-semibold">Nom du contact</label>
          <Input id="nom-contact" name="nom" disabled={envoi} maxLength={200} aria-required="true" aria-invalid={Boolean(erreur)} aria-describedby={erreur ? "nom-erreur" : undefined} value={nom} onChange={(event) => setNom(event.target.value)} placeholder="Ex. Camille fictive" className="mt-2" />
          {erreur && <p id="nom-erreur" role="alert" className="mt-2 text-sm text-destructive">{erreur}</p>}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label htmlFor="creation-entreprise" className="text-sm font-semibold">Entreprise<Input id="creation-entreprise" name="entreprise" disabled={envoi} /></label>
            <label htmlFor="creation-coordonnees" className="text-sm font-semibold">E-mail ou téléphone<Input id="creation-coordonnees" name="coordonnees" disabled={envoi} /></label>
            <label htmlFor="creation-etape" className="text-sm font-semibold">Étape<Select id="creation-etape" name="etape" defaultValue="" disabled={envoi}><option value="">Non définie</option><option>À contacter</option><option>Contacté</option><option>Échange en cours</option></Select></label>
            <label htmlFor="creation-priorite" className="text-sm font-semibold">Priorité<Select id="creation-priorite" name="priorite" defaultValue="Normale" disabled={envoi}><option>Haute</option><option>Normale</option><option>Basse</option></Select></label>
            <label htmlFor="creation-relance" className="text-sm font-semibold">Prochaine relance<Input id="creation-relance" name="relance" type="date" disabled={envoi} /></label>
            <label htmlFor="creation-notes" className="text-sm font-semibold">Notes<Textarea id="creation-notes" name="notes" rows={2} disabled={envoi} /></label>
          </div>
          <Button type="submit" disabled={statut !== "pret" || envoi || !stockagePret || stockageErreur || Boolean(attente)} className="mt-4 h-11">{envoi ? "Ajout en cours…" : "Ajouter un contact"}</Button>
          <Button type="button" variant="outline" disabled={envoi} className="ml-3 mt-4 h-11" onClick={() => { formulaire.current?.reset(); setNom(""); setErreur(""); }}>Annuler la saisie</Button>
        </form>
        <section aria-labelledby="liste-titre" className="mt-10"><h2 id="liste-titre" className="text-xl font-semibold">{aujourdhui ? "À relancer aujourd’hui" : "Contacts"}</h2>
          <div className="mt-4 flex flex-wrap gap-3"><Button type="button" variant={aujourdhui ? "outline" : "default"} aria-pressed={!aujourdhui} onClick={() => setAujourdhui(false)}>Tous les contacts</Button><Button type="button" variant={aujourdhui ? "default" : "outline"} aria-pressed={aujourdhui} onClick={() => { setAujourdhui(true); setFiltre(""); }}>À relancer aujourd’hui</Button></div>
          <label htmlFor="filtre-etape" className="mt-4 block text-sm font-semibold">Filtrer par étape</label><Select id="filtre-etape" value={filtre} onChange={(event) => setFiltre(event.target.value)} className="mt-2"><option value="">Toutes les étapes</option><option>À contacter</option><option>Contacté</option><option>Échange en cours</option></Select>
          {statut === "chargement" && <p className="mt-4 text-sm text-muted-foreground">Chargement…</p>}
          {statut === "echec" && <p role="alert" className="mt-4 text-sm text-destructive">Impossible de charger les contacts. Actualise la page pour réessayer.</p>}
          {statut === "pret" && (filtre || aujourdhui) && (!aujourdhui || jour) && contacts.length > 0 && contacts.every(c => c.id in etapes) && !contacts.some(c => correspondEtape(etapes[c.id].etape, filtre) && (!aujourdhui || estARelancer(etapes[c.id].relance, jour))) && <p className="mt-4 text-sm text-muted-foreground">{aujourdhui ? "Aucun contact à relancer aujourd’hui pour ce filtre." : "Aucun contact à cette étape."}</p>}
          {statut === "pret" && (contacts.length ? <ul className="mt-4 space-y-3">{contacts.map((contact) => <li key={contact.id}><CartePersistante contact={contact} filtre={filtre} jour={aujourdhui ? jour : null} onCharge={signalerEtape} onDelete={(id) => { versionListe.current++; setConfirmation(""); setContacts(courants => courants.filter(courant => courant.id !== id)); }} onChange={(fiche) => setContacts(courants => courants.map(courant => courant.id === fiche.id ? { id: fiche.id, nom: fiche.nom } : courant))} /></li>)}</ul> : <p className="mt-4 text-sm text-muted-foreground">Aucun contact pour le moment.</p>)}
        </section>
      </div>
    </main>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Textarea } from "../../components/ui/textarea";
import { Select } from "../../components/ui/select";
import { validerDetailsCreation, type Contact, type DetailsCreation } from "../../services/contacts";
import { listerContacts } from "../../services/contacts-client";
import { dateLocale, estARelancer, correspondEtape, type Fiche } from "../../services/fiches";
import { syntheseTableau, type FicheTableau } from "../../services/tableau";
import { Users, Target, CalendarDays, Plus, House, ChartNoAxesColumnIncreasing } from "lucide-react";
import { creerGestionnaireDemandes, envoyerDemande } from "./client";
import { CartePersistante } from "./carte-persistante";
import { DialogueTableau } from "./dialogue-tableau";
import { ListeRelances } from "./liste-relances";

function EnveloppeFormulaire({ modal, ouvert, fermer, enfants }: { modal: boolean; ouvert: boolean; fermer: () => void; enfants: ReactNode }) {
  if (!modal) return enfants;
  return <Dialog.Root open={ouvert} onOpenChange={v => { if (!v) fermer(); }}><Dialog.Portal><Dialog.Overlay className="pipeline-tableau fixed inset-0 z-40 bg-foreground/50" /><Dialog.Content onCloseAutoFocus={event => { event.preventDefault(); document.getElementById("ouvrir-ajout")?.focus(); }} className="pipeline-tableau fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(94vw,48rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-border bg-background p-6 text-foreground shadow-lg"><Dialog.Title className="text-xl font-semibold">Ajouter un contact</Dialog.Title><Dialog.Description className="mt-2 text-sm text-muted-foreground">Seul le nom est obligatoire. Utilise des données fictives.</Dialog.Description>{enfants}</Dialog.Content></Dialog.Portal></Dialog.Root>;
}

export default function Lot1({ vue = "ancienne" }: { vue?: "ancienne" | "ajouter" | "contacts" | "suivi" | "tableau" }) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [filtre, setFiltre] = useState("");
  const [prioriteFiltre, setPrioriteFiltre] = useState("");
  const [aujourdhui, setAujourdhui] = useState(false);
  const [jour, setJour] = useState("");
  const [fichesChargees, setFichesChargees] = useState<Record<string, FicheTableau>>({});
  const [generation, setGeneration] = useState(0);

  const generationRef = useRef(0);
  const signalerFiche = useCallback((fiche: Fiche, version: number) => {
    if (version !== generationRef.current) return;
    const { id, nom, entreprise, etape = "", priorite = "Normale", relance = "" } = fiche;
    setFichesChargees(precedentes => ({ ...precedentes, [id]: { id, nom, entreprise, etape, priorite, relance } }));
  }, []);
  const signalerIndisponible = useCallback((id: string, version: number) => {
    if (version !== generationRef.current) return;
    setFichesChargees(precedentes => {
      if (!(id in precedentes)) return precedentes;
      const nouvelles = { ...precedentes };
      delete nouvelles[id];
      return nouvelles;
    });
  }, []);
  useEffect(() => {
    const actualiserJour = () => setJour(dateLocale(new Date()));
    const initial = setTimeout(actualiserJour, 0);
    const intervalle = setInterval(actualiserJour, 60000);
    return () => { clearTimeout(initial); clearInterval(intervalle); };
  }, []);
  const [nom, setNom] = useState("");
  const [erreur, setErreur] = useState("");
  const [erreurFormulaire, setErreurFormulaire] = useState("");
  const [erreurNom, setErreurNom] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [statut, setStatut] = useState<"chargement" | "pret" | "echec">("chargement");
  const [actualisation, setActualisation] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [brouillon, setBrouillon] = useState(false);
  const [dialogue, setDialogue] = useState(false);
  const [vueDialogue, setVueDialogue] = useState<"contacts" | "relances" | null>(null);
  const ouverture = useRef<HTMLButtonElement>(null);
  const filtreListe = useRef<HTMLSelectElement>(null);
  const filtreContactsDialogue = useRef<HTMLSelectElement>(null);
  function focaliserFiltre(dansDialogue: boolean) {
    (dansDialogue ? filtreContactsDialogue : filtreListe).current?.focus();
  }
  const [listeDialogue, setListeDialogue] = useState<HTMLUListElement | null>(null);
  const [etapeDialogue, setEtapeDialogue] = useState("");
  const [prioriteDialogue, setPrioriteDialogue] = useState("");

  function ouvrirDialogue(vue: "contacts" | "relances", bouton: HTMLButtonElement) {
    ouverture.current = bouton;
    setVueDialogue(vue);
  }
  function fermerDialogue() { setVueDialogue(null); }
  function rendreFocus() {
    const bouton = ouverture.current;
    if (bouton?.isConnected) bouton.focus();
    else document.getElementById("ouvrir-relances")?.focus();
  }
  const [editions, setEditions] = useState<Record<string, boolean>>({});
  const editionsRef = useRef<Record<string, boolean>>({});
  const contactsRef = useRef<Contact[]>([]);
  const absentsRef = useRef<Set<string>>(new Set());
  const [absents, setAbsents] = useState<Set<string>>(new Set());
  useEffect(() => { contactsRef.current = contacts; }, [contacts]);
  function signalerEdition(id: string, actif: boolean) {
    editionsRef.current = { ...editionsRef.current, [id]: actif };
    setEditions(etat => ({ ...etat, [id]: actif }));
    if (!actif && absentsRef.current.has(id)) {
      absentsRef.current = new Set([...absentsRef.current].filter(element => element !== id));
      setAbsents(absentsRef.current);
      setContacts(courants => courants.filter(contact => contact.id !== id));
    }
  }
  const [operations, setOperations] = useState<Record<string, boolean>>({});
  const departConfirme = useRef(false);
  const editionActive = Object.values(editions).some(Boolean);
  const operationActive = envoi || Object.values(operations).some(Boolean);
  useEffect(() => {
    if (!brouillon && !editionActive && !operationActive) return;
    function avertir(event: BeforeUnloadEvent) {
      if (departConfirme.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    function retourPage() { departConfirme.current = false; }
    window.addEventListener("beforeunload", avertir);
    window.addEventListener("pageshow", retourPage);
    return () => { window.removeEventListener("beforeunload", avertir); window.removeEventListener("pageshow", retourPage); };
  }, [brouillon, editionActive, operationActive]);
  function naviguer(event: MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    if (operationActive) { event.preventDefault(); return; }
    if ((brouillon || editionActive) && !window.confirm("Des modifications ne sont pas enregistrées. Quitter et perdre la saisie ?")) { event.preventDefault(); return; }
    departConfirme.current = true;
  }
  const demandes = useRef<ReturnType<typeof creerGestionnaireDemandes> | null>(null);
  const formulaire = useRef<HTMLFormElement>(null);
  const enCours = useRef(false);
  const versionListe = useRef(0);
  const [stockagePret, setStockagePret] = useState(false);
  const [stockageErreur, setStockageErreur] = useState(false);
  const [attente, setAttente] = useState<{ id: string; nom: string; refus?: 400 | 409 | 410 } | null>(null);

  function fermerFormulaire() {
    if (enCours.current) return;
    if (brouillon && !window.confirm("La saisie non enregistrée sera perdue. Fermer ?")) return;
    formulaire.current?.reset(); setNom(""); setErreurFormulaire(""); setErreurNom(""); setBrouillon(false); setDialogue(false);
  }

  async function rafraichir() {
    const version = ++versionListe.current;
    setActualisation(true);
    setFichesChargees({});
    generationRef.current++;
    setGeneration(generationRef.current);

    try {
      const result = await listerContacts();
      if (version === versionListe.current) {
        const ids = new Set(result.map(contact => contact.id));
        const conserves = contactsRef.current.filter(contact => editionsRef.current[contact.id] && !ids.has(contact.id));
        absentsRef.current = new Set(conserves.map(contact => contact.id));
        setAbsents(absentsRef.current);
        setContacts([...result, ...conserves]);
        setStatut("pret");
      }
    } catch { if (version === versionListe.current) setStatut("echec"); }
    finally { if (version === versionListe.current) setActualisation(false); }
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
      if (!nomDemande.trim()) { setErreurNom("Indique un nom."); return; }
      const contact = await envoyerDemande(demandes.current, nomDemande.trim(), fetch, idReprise, details);
      setContacts((courants) => [...courants.filter((element) => element.id !== contact.id), contact]);
      setAttente(null); setErreur(""); setErreurFormulaire(""); setErreurNom("");
      if (!idReprise) { setNom(""); formulaire.current?.reset(); setBrouillon(false); setDialogue(false); }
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
    try { validerDetailsCreation(details); setErreurFormulaire(""); } catch { setErreurFormulaire("Informations invalides : vérifie notamment la date de relance."); return; }
    void envoyer(nom, undefined, details);
  }

  const repartitionPrete = statut === "pret" && !actualisation && absents.size === 0 && contacts.every(c => c.id in fichesChargees);
  const parEtape = new Map<string, number>();
  if (repartitionPrete) for (const contact of contacts) {
    const fiche = fichesChargees[contact.id];
    const etape = fiche.etape || "Non définie";
    parEtape.set(etape, (parEtape.get(etape) ?? 0) + 1);
  }
  const synthese = syntheseTableau(repartitionPrete ? contacts.map(contact => fichesChargees[contact.id]) : [], jour);

  return (
    <main id="tableau" className={`min-h-screen bg-background px-5 py-12 text-foreground sm:px-8 ${vue === "tableau" ? "pipeline-tableau" : ""}`}>
      {vue === "tableau" && <nav aria-label="Navigation du tableau de bord" className="dashboard-sidebar"><a className="dashboard-brand" href="#tableau"><ChartNoAxesColumnIncreasing aria-hidden="true" /> Pipeline</a><div className="dashboard-nav"><a href="#tableau"><House aria-hidden="true" /> Tableau de bord</a><Button type="button" variant="ghost" aria-haspopup="dialog" onClick={event => ouvrirDialogue("contacts", event.currentTarget)}><Users aria-hidden="true" /> Contacts</Button><Button id="ouvrir-relances" type="button" variant="ghost" aria-haspopup="dialog" onClick={event => ouvrirDialogue("relances", event.currentTarget)}><CalendarDays aria-hidden="true" /> Relances</Button></div></nav>}
      <div className={`mx-auto ${vue === "tableau" ? "dashboard-shell" : "max-w-3xl"}`}>
        {vue !== "tableau" && <p className="text-xs font-bold uppercase tracking-widest text-primary">Pipeline · Atelier</p>}
        {vue !== "tableau" && <nav aria-label="Navigation principale" className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
          <a href="/ajouter" onClick={naviguer} aria-current={vue === "ajouter" ? "page" : undefined}>Ajouter un contact</a>
          <a href="/contacts" onClick={naviguer} aria-current={vue === "contacts" ? "page" : undefined}>Voir et modifier</a>
          <a href="/suivi" onClick={naviguer} aria-current={vue === "suivi" ? "page" : undefined}>Suivi</a>
        </nav>}
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">{vue === "tableau" ? <>Bonjour ! <span className="sr-only">Tableau de bord</span></> : vue === "contacts" ? "Voir et modifier les contacts" : vue === "suivi" ? "Suivi des étapes et relances" : "Ajouter un contact"}</h1>
        {vue === "tableau" && <p className="mt-2 text-muted-foreground">Voici l’état de votre prospection.</p>}
        <p className="dashboard-warning mt-3 text-sm leading-6 text-muted-foreground">Essai avec SQLite local. Une demande en attente peut conserver tous les champs dans le stockage du navigateur jusqu’à sa résolution. Utilise uniquement des données fictives ; la protection des données réelles n’est pas encore définie.</p>
        {confirmation && <p role="status" className="mt-4 text-sm">{confirmation}</p>}
        {erreur && !(vue === "tableau" && dialogue) && <p role="alert" className="mt-4 text-sm text-destructive">{erreur}</p>}
        {stockageErreur && <p role="alert" className="mt-4 text-sm text-destructive">Stockage navigateur ou coordination entre onglets indisponible, ou demande corrompue : les ajouts sont bloqués. Ne l’efface pas : vérifie d’abord la liste et fais examiner la demande avant toute nouvelle saisie.</p>}
        {attente && !stockageErreur && <section aria-label="Demande à reprendre" className="mt-6 rounded-lg border border-border p-4">{attente.refus ? <><p role="alert">{attente.refus === 410 ? "La fiche associée à cette demande a été supprimée ; elle ne sera pas recréée. " : attente.refus === 409 ? "La fiche peut avoir été modifiée ou l’identifiant peut être en conflit. " : ""}La demande pour « {attente.nom} » (identifiant {attente.id}) a reçu un refus HTTP {attente.refus}. Ce refus ne prouve pas qu’une tentative antérieure a échoué. La demande reste conservée et les ajouts bloqués.</p><p>Diagnostic : actualise la liste, puis fais examiner le nom, l’identifiant et le code {attente.refus} avec les journaux côté serveur. Ne supprime pas la demande avant examen ; aucune résolution automatique n’est disponible.</p><Button type="button" disabled={envoi} onClick={() => void rafraichir()} className="mt-3">Actualiser la liste</Button></> : <><p>Une demande pour « {attente.nom} » a un résultat incertain. Reprends cette demande avec son identifiant d’origine avant tout nouvel ajout.</p><Button type="button" disabled={statut !== "pret" || envoi} onClick={() => void envoyer(attente.nom, attente.id)} className="mt-3">Reprendre la demande</Button></>}</section>}
        {vue === "ajouter" && statut === "chargement" && <p role="status" className="mt-4 text-sm">Chargement des contacts…</p>}
        {vue === "ajouter" && statut === "echec" && <div className="mt-4"><p role="alert" className="text-sm text-destructive">Impossible de charger les contacts. L’ajout est indisponible.</p><Button type="button" className="mt-2" onClick={() => { setStatut("chargement"); void rafraichir(); }}>Réessayer</Button></div>}
        {vue === "tableau" && <Button type="button" variant="outline" className="dashboard-refresh ml-3 mt-6 h-11" disabled={actualisation} onClick={() => void rafraichir()}>Actualiser les contacts</Button>}
        {vue === "tableau" && !repartitionPrete && contacts.length > 0 && <p role="status" className="mt-6 text-sm text-muted-foreground">Statistiques indisponibles : une fiche est en chargement, en édition pendant une actualisation, absente ou inaccessible. Les fiches affichées peuvent ne pas être à jour.</p>}
        {vue === "tableau" && <div className="dashboard-overview">{repartitionPrete && <section aria-label="Répartition des contacts" className="grid gap-4 sm:grid-cols-3">{[["Contacts totaux", synthese.total, Users], ["Échanges en cours", synthese.echanges, Target], ["Relances à venir", jour ? synthese.relances.length : "—", CalendarDays]].map(([label, nombre, Icon]) => { const Icone = Icon as typeof Users; return <div key={label as string} className="flex items-center gap-4 rounded-xl bg-secondary p-5"><span className="rounded-full bg-background p-3 text-primary"><Icone aria-hidden="true" /></span><div><h2 className="font-semibold">{label as string}</h2><p className="mt-1 text-3xl font-bold">{nombre as number | string}</p></div></div>; })}</section>}<Button id="ouvrir-ajout" type="button" className="h-11" onClick={() => setDialogue(true)}><Plus aria-hidden="true" /> Ajouter un contact</Button></div>}
        {(vue === "ajouter" || vue === "ancienne" || vue === "tableau") && <EnveloppeFormulaire modal={vue === "tableau"} ouvert={dialogue} fermer={fermerFormulaire} enfants={<form ref={formulaire} onChange={() => setBrouillon(true)} onSubmit={ajouter} noValidate className="mt-8 rounded-lg border border-border bg-card p-6 text-card-foreground">
          {vue === "tableau" && statut === "chargement" && <p role="status" className="text-sm">Chargement des contacts…</p>}
          {vue === "tableau" && statut === "echec" && <div><p role="alert" className="text-sm text-destructive">Impossible de charger les contacts. L’ajout est indisponible.</p><Button type="button" className="mt-2" onClick={() => { setStatut("chargement"); void rafraichir(); }}>Réessayer</Button></div>}
          {vue === "tableau" && stockageErreur && <p role="alert" className="text-sm text-destructive">Stockage ou coordination indisponible : l’ajout est bloqué. Ferme le formulaire pour consulter le diagnostic.</p>}
          {vue === "tableau" && attente && <p role="alert" className="text-sm text-destructive">Une demande attend sa résolution. Ferme le formulaire pour la consulter ou la reprendre.</p>}
          {vue === "tableau" && erreur && <p role="alert" className="text-sm text-destructive">{erreur}</p>}
          {erreurFormulaire && <p role="alert" className="text-sm text-destructive">{erreurFormulaire}</p>}
          <label htmlFor="nom-contact" className="text-sm font-semibold">Nom du contact</label>
          <Input id="nom-contact" name="nom" disabled={envoi} maxLength={200} aria-required="true" aria-invalid={Boolean(erreurNom)} aria-describedby={erreurNom ? "nom-erreur" : undefined} value={nom} onChange={(event) => { setNom(event.target.value); setErreurNom(""); }} placeholder="Ex. Camille fictive" className="mt-2" />
          {erreurNom && <p id="nom-erreur" role="alert" className="mt-2 text-sm text-destructive">{erreurNom}</p>}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label htmlFor="creation-entreprise" className="text-sm font-semibold">Entreprise<Input id="creation-entreprise" name="entreprise" disabled={envoi} /></label>
            <label htmlFor="creation-coordonnees" className="text-sm font-semibold">E-mail ou téléphone<Input id="creation-coordonnees" name="coordonnees" disabled={envoi} /></label>
            <label htmlFor="creation-etape" className="text-sm font-semibold">Étape<Select className="block h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" id="creation-etape" name="etape" defaultValue="" disabled={envoi}><option value="">Non définie</option><option>À contacter</option><option>Contacté</option><option>Échange en cours</option></Select></label>
            <label htmlFor="creation-priorite" className="text-sm font-semibold">Priorité<Select className="block h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" id="creation-priorite" name="priorite" defaultValue="Normale" disabled={envoi}><option>Haute</option><option>Normale</option><option>Basse</option></Select></label>
            <label htmlFor="creation-relance" className="text-sm font-semibold">Prochaine relance<Input id="creation-relance" name="relance" type="date" disabled={envoi} /></label>
            <label htmlFor="creation-notes" className="text-sm font-semibold">Notes<Textarea className="block h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" id="creation-notes" name="notes" rows={2} disabled={envoi} /></label>
          </div>
          <Button type="submit" disabled={statut !== "pret" || envoi || !stockagePret || stockageErreur || Boolean(attente)} className="mt-4 h-11">{envoi ? "Ajout en cours…" : "Ajouter un contact"}</Button>
          <Button type="button" variant="outline" disabled={envoi} className="ml-3 mt-4 h-11" onClick={fermerFormulaire}>Annuler la saisie</Button>
        </form>} />}
        <div className={vue === "tableau" ? "dashboard-content" : ""}>
        {vue !== "ajouter" && <section aria-labelledby="liste-titre" className="mt-10 min-w-0"><h2 id="liste-titre" className="text-xl font-semibold">{aujourdhui ? "À relancer aujourd’hui" : vue === "tableau" ? "Mes contacts" : "Contacts"}</h2>
          <div className="dashboard-today mt-4 flex flex-wrap gap-3"><Button type="button" variant={vue === "tableau" ? "outline" : aujourdhui ? "outline" : "default"} aria-pressed={vue === "tableau" ? undefined : !aujourdhui} onClick={() => { setAujourdhui(false); setFiltre(""); setPrioriteFiltre(""); }}>Tous les contacts</Button>{vue !== "tableau" && <Button type="button" variant={aujourdhui ? "default" : "outline"} aria-pressed={aujourdhui} onClick={() => { setAujourdhui(true); setFiltre(""); }}>À relancer aujourd’hui</Button>}</div>
          {vue === "tableau" && <div className="dashboard-filter-row"><div className="dashboard-pills" aria-label="Filtres rapides par étape">{["", "À contacter", "Contacté", "Échange en cours"].map(etape => <Button key={etape} type="button" variant={!aujourdhui && filtre === etape ? "default" : "outline"} aria-label={`Filtrer : ${etape || "Toutes les étapes"}`} aria-pressed={!aujourdhui && filtre === etape} onClick={() => { setFiltre(etape); setAujourdhui(false); }}>{etape || "Toutes les étapes"}{repartitionPrete && <span aria-hidden="true"> ({etape ? parEtape.get(etape) ?? 0 : contacts.length})</span>}</Button>)}<Button type="button" variant={aujourdhui ? "default" : "outline"} aria-pressed={aujourdhui} onClick={() => { setAujourdhui(true); setFiltre(""); }}>À relancer aujourd’hui</Button></div></div>}
          <div className={vue === "tableau" ? "dashboard-selects" : ""}><label htmlFor="filtre-etape" className="mt-4 block text-sm font-semibold">Filtrer par étape</label><Select ref={filtreListe} id="filtre-etape" value={filtre} onChange={(event) => { setFiltre(event.target.value); if (vue === "tableau") setAujourdhui(false); }} className="mt-2"><option value="">Toutes les étapes</option><option>À contacter</option><option>Contacté</option><option>Échange en cours</option></Select>
          {vue === "tableau" && <><label htmlFor="filtre-priorite" className="mt-4 block text-sm font-semibold">Filtrer par priorité</label><Select id="filtre-priorite" value={prioriteFiltre} onChange={event => setPrioriteFiltre(event.target.value)} className="mt-2"><option value="">Toutes les priorités</option><option>Haute</option><option>Normale</option><option>Basse</option></Select></>}</div>
          {statut === "chargement" && <p className="mt-4 text-sm text-muted-foreground">Chargement…</p>}
          {statut === "echec" && <div className="mt-4"><p role="alert" className="text-sm text-destructive">Impossible de charger les contacts. Les fiches affichées peuvent ne pas être à jour.</p><Button type="button" className="mt-2" onClick={() => void rafraichir()}>Réessayer</Button></div>}
          {repartitionPrete && (filtre || prioriteFiltre || aujourdhui) && (!aujourdhui || jour) && contacts.length > 0 && !contacts.some(c => correspondEtape(fichesChargees[c.id].etape, filtre) && (!prioriteFiltre || fichesChargees[c.id].priorite === prioriteFiltre) && (!aujourdhui || estARelancer(fichesChargees[c.id].relance, jour))) && <p className="mt-4 text-sm text-muted-foreground">{aujourdhui ? "Aucun contact à relancer aujourd’hui pour ce filtre." : prioriteFiltre ? "Aucun contact pour ces filtres." : "Aucun contact à cette étape."}</p>}
          {vue === "tableau" && contacts.length > 0 && <div className="dashboard-columns" aria-hidden="true"><span>Contact</span><span>Entreprise</span><span>Étape</span><span>Priorité</span><span>Date de relance</span><span>Notes</span><span>Actions</span></div>}
          {(statut === "pret" || contacts.length > 0) && (contacts.length ? <ul className={vue === "tableau" ? "dashboard-list" : "mt-4 space-y-3"}>{contacts.map((contact) => <li key={contact.id}><CartePersistante compact={vue === "tableau"} dialogue={listeDialogue} filtreDialogue={etapeDialogue} prioriteDialogue={prioriteDialogue} contact={contact} onEdition={signalerEdition} absent={absents.has(contact.id)} generation={generation} onFocusListe={focaliserFiltre} pause={actualisation || statut === "echec"} onOperation={(id, actif) => setOperations(etat => ({ ...etat, [id]: actif }))} filtre={filtre} prioriteFiltre={prioriteFiltre} jour={aujourdhui ? jour : null} onCharge={signalerFiche} onIndisponible={signalerIndisponible} onDelete={(id) => { versionListe.current++; setActualisation(false); setConfirmation(""); setContacts(courants => courants.filter(courant => courant.id !== id)); }} onChange={(fiche) => setContacts(courants => courants.map(courant => courant.id === fiche.id ? { id: fiche.id, nom: fiche.nom } : courant))} /></li>)}</ul> : <p className="mt-4 text-sm text-muted-foreground">Aucun contact pour le moment.</p>)}
        </section>}
        {vue === "tableau" && (
          <aside id="prochaines-relances" aria-label="Prochaines relances" className="dashboard-reminders mt-10 rounded-xl border border-border bg-card">
            <h2 className="reminders-heading"><CalendarDays aria-hidden="true" /> Prochaines relances</h2>
            <div className="reminders-body">
              <p className="text-xs text-muted-foreground">Aujourd’hui et à venir ; les relances passées sont exclues.</p>
              <ListeRelances relances={synthese.relances.slice(0, 6)} disponible={repartitionPrete && Boolean(jour)} />
              {synthese.relances.length > 6 && <>
                <p className="mt-3 text-sm text-muted-foreground">{synthese.relances.length - 6} {synthese.relances.length === 7 ? "relance non affichée" : "relances non affichées"}.</p>
                <Button type="button" variant="outline" aria-haspopup="dialog" className="reminders-toggle h-11" onClick={event => ouvrirDialogue("relances", event.currentTarget)}>Voir toutes les relances</Button>
              </>}
            </div>
          </aside>
        )}
        </div>
        {vue === "tableau" && <>
          <DialogueTableau titre="Contacts" description="Filtre les fiches par étape ou priorité et modifie les informations de tes contacts." ouvert={vueDialogue === "contacts"} fermer={fermerDialogue} rendreFocus={rendreFocus}>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label htmlFor="dialogue-etape" className="text-sm font-semibold">Filtrer par étape
                <Select ref={filtreContactsDialogue} id="dialogue-etape" className="mt-1 h-11 w-full" value={etapeDialogue} onChange={event => setEtapeDialogue(event.target.value)}><option value="">Toutes les étapes</option><option>À contacter</option><option>Contacté</option><option>Échange en cours</option></Select>
              </label>
              <label htmlFor="dialogue-priorite" className="text-sm font-semibold">Filtrer par priorité
                <Select id="dialogue-priorite" className="mt-1 h-11 w-full" value={prioriteDialogue} onChange={event => setPrioriteDialogue(event.target.value)}><option value="">Toutes les priorités</option><option>Haute</option><option>Normale</option><option>Basse</option></Select>
              </label>
            </div>
            {(statut === "chargement" || actualisation) && <p role="status" className="mt-4 text-sm text-muted-foreground">Chargement des contacts…</p>}
            {statut === "echec" && <>
              <p role="alert" className="mt-4 text-sm text-destructive">Impossible de charger les contacts. Les fiches affichées peuvent ne pas être à jour.</p>
              <Button type="button" className="mt-2 h-11" disabled={actualisation} onClick={() => void rafraichir()}>Réessayer</Button>
            </>}
            {repartitionPrete && !editionActive && !contacts.some(({ id }) => correspondEtape(fichesChargees[id].etape, etapeDialogue) && (!prioriteDialogue || fichesChargees[id].priorite === prioriteDialogue)) &&
              <p role="status" className="mt-4 text-sm text-muted-foreground">{contacts.length ? "Aucun contact pour ces filtres." : "Aucun contact pour le moment."}</p>}
            <ul ref={setListeDialogue} className="liste-dialogue-contacts mt-4 space-y-3" />
          </DialogueTableau>
          <DialogueTableau titre="Relances" description="Aujourd’hui et à venir, par date de relance. La liste et les fiches sont lues séparément : des modifications concurrentes peuvent ne pas être reflétées ; relis en cas de doute." ouvert={vueDialogue === "relances"} fermer={fermerDialogue} rendreFocus={rendreFocus}>
            <ListeRelances relances={synthese.relances} disponible={repartitionPrete && Boolean(jour)} />
            <Button type="button" variant="outline" className="mt-2 h-11" aria-disabled={actualisation || statut === "chargement"} onClick={() => {
              if (actualisation || statut === "chargement") return;
              void rafraichir();
            }}>Relire les relances</Button>
          </DialogueTableau>
        </>}
      </div>
    </main>
  );
}

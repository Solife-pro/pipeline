"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import type { Contact } from "../../services/contacts";
import { ajouterDepuisFormulaire } from "./client";

export default function Lot1() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [nom, setNom] = useState("");
  const [erreur, setErreur] = useState("");
  const [statut, setStatut] = useState<"chargement" | "pret" | "echec">("chargement");
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function charger() {
      try {
        const response = await fetch("/api/contacts", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("chargement impossible");
        const result: Contact[] = await response.json();
        setContacts(result); setStatut("pret");
      } catch {
        if (!controller.signal.aborted) setStatut("echec");
      }
    }
    void charger();
    return () => controller.abort();
  }, []);

  async function ajouter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (envoi || statut !== "pret") return;
    setEnvoi(true);
    try {
      const resultat = await ajouterDepuisFormulaire(nom, contacts, async (value) => {
        const response = await fetch("/api/contacts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nom: value }) });
        if (!response.ok) throw new Error("enregistrement impossible");
        return response.json() as Promise<Contact>;
      });
      setContacts(resultat.contacts); setErreur(resultat.erreur);
      if (!resultat.erreur) setNom("");
    } finally { setEnvoi(false); }
  }

  return (
    <main className="min-h-screen bg-background px-5 py-12 text-foreground sm:px-8">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Pipeline · Lot 1</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Ajouter un contact</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Essai avec SQLite local : seul le nom est enregistré. Utilise uniquement des données fictives ; la protection des données réelles n’est pas encore définie.</p>
        <form onSubmit={ajouter} noValidate className="mt-8 rounded-lg border border-border bg-card p-6 text-card-foreground">
          <label htmlFor="nom-contact" className="text-sm font-semibold">Nom du contact</label>
          <Input id="nom-contact" name="nom" aria-required="true" aria-invalid={Boolean(erreur)} aria-describedby={erreur ? "nom-erreur" : undefined} value={nom} onChange={(event) => setNom(event.target.value)} placeholder="Ex. Camille fictive" className="mt-2" />
          {erreur && <p id="nom-erreur" role="alert" className="mt-2 text-sm text-destructive">{erreur}</p>}
          <Button type="submit" disabled={statut !== "pret" || envoi} className="mt-4 h-11">{envoi ? "Ajout en cours…" : "Ajouter un contact"}</Button>
        </form>
        <section aria-labelledby="liste-titre" className="mt-10"><h2 id="liste-titre" className="text-xl font-semibold">Contacts</h2>
          {statut === "chargement" && <p className="mt-4 text-sm text-muted-foreground">Chargement…</p>}
          {statut === "echec" && <p role="alert" className="mt-4 text-sm text-destructive">Impossible de charger les contacts. Actualise la page pour réessayer.</p>}
          {statut === "pret" && (contacts.length ? <ul className="mt-4 space-y-3">{contacts.map((contact) => <li key={contact.id} className="rounded-lg border border-border bg-card p-4 text-card-foreground">{contact.nom}</li>)}</ul> : <p className="mt-4 text-sm text-muted-foreground">Aucun contact pour le moment.</p>)}
        </section>
      </div>
    </main>
  );
}

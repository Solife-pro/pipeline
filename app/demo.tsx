"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Input } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { Textarea } from "../components/ui/textarea";
import { Button } from "../components/ui/button";
import { enregistrerContact, type Contact } from "../services/contacts-demo";
import { FicheEdition } from "./fiche-edition";

const champ = "mt-2 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export default function Home() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [edition, setEdition] = useState<number | null>(null);


  function enregistrer(event: FormEvent<HTMLFormElement>, index: number | null) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const lire = (name: string) => String(values.get(name) ?? "").trim();
    const nom = lire("nom");
    if (!nom) return;
    setContacts((previous) => enregistrerContact(previous, { nom, entreprise: lire("entreprise"), coordonnees: lire("coordonnees"), etape: lire("etape"), priorite: lire("priorite"), relance: lire("relance"), notes: lire("notes") }, index));
    form.reset();
    setEdition(null);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card"><div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8"><div className="flex items-center gap-3"><span aria-hidden="true" className="flex size-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">P</span><span className="text-lg font-bold tracking-tight">Pipeline</span></div><span className="rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground">Aperçu interactif</span></div></header>
      <main className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pt-16">
        <div className="border-b border-border pb-8"><p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-primary">Espace de prospection</p><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Tes contacts, au même endroit.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Mode démonstration : les informations sont effacées si tu actualises ou fermes la page. Utilise des données fictives.</p><Button asChild variant="link" className="mt-4 h-auto whitespace-normal p-0 text-left font-semibold underline"><Link href="/lot-1">Essayer le lot 1 avec sauvegarde locale</Link></Button></div>
        <div className="grid gap-8 pt-9 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
          <section aria-labelledby="contacts-title"><div className="mb-5"><h2 id="contacts-title" className="text-xl font-semibold">Contacts de démonstration</h2><p className="mt-1 text-sm text-muted-foreground">Ajoute un contact fictif pour voir sa fiche apparaître.</p></div>
            <div className="space-y-4" aria-live="polite">{contacts.length === 0 ? <p className="rounded-lg border border-dashed border-input bg-card p-6 text-sm text-muted-foreground">Aucun contact pour le moment.</p> : contacts.map((contact, index) => <article key={index} className="rounded-lg border border-border bg-card p-6 text-card-foreground shadow-sm">{edition === index ? <FicheEdition contact={contact} onSubmit={(event) => enregistrer(event, index)} onCancel={() => setEdition(null)} /> : <><div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="font-semibold">{contact.nom}</h3><p className="mt-1 text-sm text-muted-foreground">{contact.entreprise || "Entreprise non renseignée"}</p></div><span className="rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold">{contact.etape || "Étape non définie"}</span></div><dl className="mt-5 space-y-2 border-t border-border pt-4 text-sm"><div><dt className="inline font-semibold">Priorité : </dt><dd className="inline text-muted-foreground">{contact.priorite || "Non définie"}</dd></div><div><dt className="inline font-semibold">Coordonnées : </dt><dd className="inline break-words text-muted-foreground">{contact.coordonnees || "Non renseignées"}</dd></div><div><dt className="inline font-semibold">Prochaine relance : </dt><dd className="inline text-muted-foreground">{contact.relance || "Non renseignée"}</dd></div><div><dt className="inline font-semibold">Notes : </dt><dd className="inline whitespace-pre-wrap break-words text-muted-foreground">{contact.notes || "Aucune"}</dd></div></dl><Button type="button" variant="outline" className="mt-5 h-11" aria-label={`Modifier ${contact.nom}`} onClick={() => setEdition(index)}>Modifier</Button></>}</article>)}</div>
          </section>
          <aside aria-labelledby="form-title" className="rounded-lg border border-border bg-card p-6 text-card-foreground"><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Aperçu · Atelier</p><h2 id="form-title" className="mt-3 text-xl font-semibold">Informations du contact</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Seul le nom est obligatoire. Rien n’est enregistré en base.</p>
            <form method="post" onSubmit={(event) => enregistrer(event, null)} className="mt-6 space-y-4 border-t border-border pt-5">
              <div><label htmlFor="nom" className="text-sm font-semibold">Nom (obligatoire)</label><Input id="nom" name="nom" required placeholder="Ex. Camille Martin" className={champ} /></div>
              <div><label htmlFor="entreprise" className="text-sm font-semibold">Entreprise</label><Input id="entreprise" name="entreprise" placeholder="Ex. Entreprise exemple" className={champ} /></div>
              <div><label htmlFor="coordonnees" className="text-sm font-semibold">E-mail ou téléphone</label><Input id="coordonnees" name="coordonnees" placeholder="Coordonnées du contact" className={champ} /></div>
              <div><label htmlFor="etape" className="text-sm font-semibold">Étape</label><Select id="etape" name="etape" defaultValue="" className={champ}><option value="">Choisir une étape</option><option>À contacter</option><option>Contacté</option><option>Échange en cours</option></Select></div>
              <div><label htmlFor="priorite" className="text-sm font-semibold">Priorité</label><Select id="priorite" name="priorite" defaultValue="Normale" className={champ}><option>Haute</option><option>Normale</option><option>Basse</option></Select></div>
              <div><label htmlFor="relance" className="text-sm font-semibold">Date de prochaine relance</label><Input id="relance" name="relance" type="date" className={champ} /></div>
              <div><label htmlFor="notes" className="text-sm font-semibold">Notes</label><Textarea id="notes" name="notes" rows={3} placeholder="Contexte du dernier échange" className="mt-2 w-full rounded-lg border border-input bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" /></div>
              <Button type="submit" className="h-11 w-full">Ajouter à l’aperçu</Button>
            </form>
          </aside>
        </div>
      </main>
    </div>
  );
}

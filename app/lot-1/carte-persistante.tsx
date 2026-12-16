"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Contact } from "../../services/contacts";
import type { Fiche } from "../../services/fiches";
import { Button } from "../../components/ui/button";
import { FichePersistanteEdition } from "./fiche-persistante";

export function CartePersistante({ contact, onChange }: { contact: Contact; onChange: (fiche: Fiche) => void }) {
  const [fiche, setFiche] = useState<Fiche | null>(null);
  const [edition, setEdition] = useState(false);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const occupe = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/contacts/${encodeURIComponent(contact.id)}`, { cache: "no-store", signal: controller.signal }).then(async r => { if (!r.ok) throw new Error(); return r.json() as Promise<Fiche>; }).then(setFiche).catch(() => { if (!controller.signal.aborted) setErreur("Chargement de la fiche impossible."); });
    return () => controller.abort();
  }, [contact.id]);
  async function enregistrer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!fiche || occupe.current) return;
    const values = new FormData(event.currentTarget);
    const champs = { nom: String(values.get("nom") ?? ""), entreprise: String(values.get("entreprise") ?? ""), coordonnees: String(values.get("coordonnees") ?? ""), notes: String(values.get("notes") ?? "") };
    if (!champs.nom.trim()) { setErreur("Indique un nom."); return; }
    occupe.current = true; setEnvoi(true); setErreur("");
    try {
      const reponse = await fetch(`/api/contacts/${encodeURIComponent(contact.id)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ champs, ancien: fiche }), signal: AbortSignal.timeout(30000) });
      if (!reponse.ok) throw new Error(reponse.status === 409 ? "CONFLIT" : "ECHEC");
      const result: Fiche = await reponse.json();
      setFiche(result); onChange(result); setEdition(false);
    } catch (error) { setErreur(error instanceof Error && error.message === "CONFLIT" ? "La fiche a changé. Copie tes saisies puis recharge la page pour comparer." : "Enregistrement impossible ou incertain. Vérifie la fiche avant de réessayer."); }
    finally { occupe.current = false; setEnvoi(false); }
  }
  return <article className="rounded-lg border border-border bg-card p-4 text-card-foreground">
    {erreur && <p role="alert" className="mb-3 text-sm text-destructive">{erreur}</p>}
    {!fiche ? <p>{contact.nom} · Chargement de la fiche…</p> : edition ? <FichePersistanteEdition fiche={fiche} onSubmit={enregistrer} onCancel={() => { setEdition(false); setErreur(""); }} disabled={envoi} /> : <>
      <h3 className="font-semibold">{fiche.nom}</h3>
      <dl className="mt-3 space-y-1 text-sm"><div><dt className="inline font-semibold">Entreprise : </dt><dd className="inline">{fiche.entreprise || "Non renseignée"}</dd></div><div><dt className="inline font-semibold">Coordonnées : </dt><dd className="inline break-words">{fiche.coordonnees || "Non renseignées"}</dd></div><div><dt className="inline font-semibold">Notes : </dt><dd className="inline whitespace-pre-wrap break-words">{fiche.notes || "Aucune"}</dd></div></dl>
      <Button type="button" variant="outline" className="mt-4" onClick={() => setEdition(true)}>Modifier</Button>
    </>}
  </article>;
}

import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Select } from "../../components/ui/select";

const field = "mt-2 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function Palette({ dark }: { dark?: boolean }) {
  const prefix = dark ? "sombre" : "clair";
  return (
    <section aria-labelledby={`${prefix}-title`} className={dark ? "dark" : undefined}>
      <div className="h-full rounded-xl border border-border bg-background p-5 text-foreground sm:p-7">
        <div className="flex items-center justify-between gap-4 border-b border-border pb-5">
          <div><p className="text-xs font-bold uppercase tracking-widest text-primary">Atelier · Pipeline</p><h2 id={`${prefix}-title`} className="mt-2 text-2xl font-semibold">{dark ? "Sombre" : "Clair"}</h2></div>
          <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold">Aperçu</span>
        </div>
        <div className="mt-6 space-y-6">
          <div><h3 className="font-semibold">Typographie</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">Un espace clair pour suivre sa prospection, une étape à la fois.</p></div>
          <div><h3 className="font-semibold">Boutons</h3><div className="mt-3 flex flex-wrap gap-2"><Button type="button">Action principale</Button><Button type="button" variant="secondary">Secondaire</Button><Button type="button" variant="outline">Contour</Button><Button type="button" variant="ghost">Discret</Button><Button type="button" disabled>Indisponible</Button></div></div>
          <div><h3 className="font-semibold">Champs</h3><div className="mt-3 grid gap-4 sm:grid-cols-2"><div><label htmlFor={`${prefix}-nom`} className="text-sm font-semibold">Nom fictif</label><Input id={`${prefix}-nom`} className={field} placeholder="Ex. Alex Exemple" /></div><div><label htmlFor={`${prefix}-etape`} className="text-sm font-semibold">Étape</label><Select id={`${prefix}-etape`} className={field} defaultValue="À contacter"><option>À contacter</option><option>Contacté</option><option>Échange en cours</option></Select></div></div></div>
          <div><h3 className="font-semibold">Carte et statut</h3><article className="mt-3 rounded-lg border border-border bg-card p-5 text-card-foreground shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="font-semibold">Contact fictif</h4><p className="mt-1 text-sm text-muted-foreground">Entreprise exemple</p></div><span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">À contacter</span></div><p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground">Prochaine étape : préparer un premier échange.</p></article></div>
          <div><h3 className="font-semibold">État vide</h3><p className="mt-3 rounded-lg border border-dashed border-input bg-card p-5 text-sm text-muted-foreground">Aucun contact pour le moment.</p></div>
        </div>
      </div>
    </section>
  );
}

export default function DesignSystemPage() {
  return (
    <main className="min-h-screen bg-background px-5 py-10 text-foreground sm:px-8 sm:py-14">
      <div className="mx-auto max-w-7xl"><header className="mb-8 max-w-3xl"><p className="text-xs font-bold uppercase tracking-widest text-primary">Pipeline / Atelier</p><h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Design system</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Vitrine de démonstration : composants et couleurs du thème en clair et en sombre. Les exemples sont fictifs, les actions ne sont pas enregistrées et aucune donnée n’est envoyée.</p></header><div className="grid items-stretch gap-6 lg:grid-cols-2"><Palette /><Palette dark /></div></div>
    </main>
  );
}

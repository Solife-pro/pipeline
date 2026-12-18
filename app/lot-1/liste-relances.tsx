import type { FicheTableau } from "../../services/tableau";

const formatDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeZone: "UTC" });
const formatJour = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" });
const formatNumero = new Intl.DateTimeFormat("fr-FR", { day: "numeric", timeZone: "UTC" });
const formatMois = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" });

export function ListeRelances({ relances, disponible }: { relances: FicheTableau[]; disponible: boolean }) {
  if (!disponible) return <p role="status" className="mt-4 text-sm text-muted-foreground">Relances indisponibles : chargement en cours ou données inaccessibles (échec de chargement, fiche absente ou en cours d’édition).</p>;
  if (!relances.length) return <p className="mt-4 text-sm text-muted-foreground">Aucune relance à venir.</p>;

  return (
    <ul className="mt-3 divide-y divide-border">
      {relances.map(fiche => {
        const date = new Date(`${fiche.relance}T12:00:00Z`);
        return (
          <li key={fiche.id} className="reminder-row">
            <time dateTime={fiche.relance} className="reminder-date" aria-label={formatDate.format(date)}>
              <span>{formatJour.format(date)}</span><strong>{formatNumero.format(date)}</strong><span>{formatMois.format(date)}</span>
            </time>
            <span className="reminder-person"><strong>{fiche.nom}</strong><span>{fiche.entreprise || "Entreprise non renseignée"}</span></span>
          </li>
        );
      })}
    </ul>
  );
}

import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Espace from "../app/lot-1/espace";
import { FicheEdition } from "../app/fiche-edition";
import DesignSystemPage from "../app/design-system/page";

it("utilise les contrôles du design system dans le formulaire d'ajout", () => {
  const html = renderToStaticMarkup(<Espace vue="ajouter" />);
  for (const [tag, slot, count] of [["input", "input", 4], ["select", "select", 2], ["textarea", "textarea", 1]] as const) {
    expect(html.match(new RegExp(`<${tag}\\b[^>]*data-slot="${slot}"`, "g"))?.length ?? 0).toBe(count);
  }
});

it("utilise les contrôles du design system dans la fiche d'édition", () => {
  const html = renderToStaticMarkup(<FicheEdition contact={{ nom: "Camille", entreprise: "Alpha", coordonnees: "contact", etape: "Contacté", priorite: "Haute", relance: "2027-01-20", notes: "À rappeler" }} onSubmit={() => {}} onCancel={() => {}} />);
  for (const [tag, slot, count] of [["input", "input", 4], ["select", "select", 2], ["textarea", "textarea", 1]] as const) {
    expect(html.match(new RegExp(`<${tag}\\b[^>]*data-slot="${slot}"`, "g"))?.length ?? 0).toBe(count);
  }
});

it("utilise les contrôles du design system dans les deux palettes", () => {
  const html = renderToStaticMarkup(<DesignSystemPage />);
  expect(html.match(/<input\b[^>]*data-slot="input"/g)?.length ?? 0).toBe(2);
  expect(html.match(/<select\b[^>]*data-slot="select"/g)?.length ?? 0).toBe(2);
});

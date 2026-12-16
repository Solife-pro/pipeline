import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FicheEdition } from "./fiche-edition";

it("affiche les champs préremplis dans un formulaire de fiche", () => {
  const html = renderToStaticMarkup(<FicheEdition contact={{ nom: "Camille", entreprise: "Alpha", coordonnees: "contact", etape: "Contacté", priorite: "Haute", relance: "2027-01-20", notes: "À rappeler" }} onSubmit={() => {}} onCancel={() => {}} />);
  expect(html).toContain('value="Camille"');
  expect(html).toContain('value="Alpha"');
  expect(html).toContain('value="2027-01-20"');
  expect(html).toContain("À rappeler");
  expect(html).toContain("Enregistrer");
  expect(html).toContain("Annuler");
  expect(html).toContain("grid-cols-2");
  expect(html).not.toContain("Modifier la fiche");
});

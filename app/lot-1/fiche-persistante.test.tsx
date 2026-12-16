import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FichePersistanteEdition } from "./fiche-persistante";

it("préremplit les informations et propose l'enregistrement ou l'annulation dans la fiche", () => {
  const html = renderToStaticMarkup(<FichePersistanteEdition fiche={{ id: "1", nom: "Camille fictive", entreprise: "Exemple", coordonnees: "contact", notes: "Note", version: 1 }} onSubmit={() => {}} onCancel={() => {}} />);
  expect(html).toContain('value="Camille fictive"');
  expect(html).toContain('value="Exemple"');
  expect(html).toContain("Note");
  expect(html).toContain("Enregistrer");
  expect(html).toContain("Annuler");
  expect(html).toContain("Priorité");
  expect(html).toContain("Haute");
  expect(html).toContain("Basse");
});

import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Lot1 from "./page";

it("présente un formulaire accessible et précise le stockage local", () => {
  const html = renderToStaticMarkup(<Lot1 />);
  expect(html).toContain('for="nom-contact"');
  expect(html).toContain("Ajouter un contact");
  expect(html).toContain("SQLite local");
  expect(html).toContain("données fictives");
  expect(html).not.toContain("seul le nom est enregistré");
  expect(html).toContain("Filtrer par étape");
  expect(html).toContain("À relancer aujourd’hui");
});

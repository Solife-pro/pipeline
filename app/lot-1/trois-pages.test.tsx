import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Lot1 from "./espace";

it("sépare ajout, contacts et suivi tout en conservant la navigation", () => {
  const ajout = renderToStaticMarkup(<Lot1 vue="ajouter" />);
  const contacts = renderToStaticMarkup(<Lot1 vue="contacts" />);
  const suivi = renderToStaticMarkup(<Lot1 vue="suivi" />);
  for (const html of [ajout, contacts, suivi]) {
    expect(html).toContain('href="/ajouter"');
    expect(html).toContain('href="/contacts"');
    expect(html).toContain('href="/suivi"');
    expect(html).toContain('données fictives');
  }
  expect(ajout).toContain('id="nom-contact"');
  expect(ajout).not.toContain('id="liste-titre"');
  expect(contacts).not.toContain('id="nom-contact"');
  expect(contacts).toContain('id="liste-titre"');
  expect(suivi).toContain('Filtrer par étape');
  expect(suivi).toContain('À relancer aujourd’hui');
});

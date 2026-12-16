import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Input } from "./input";

it("associe l'identifiant et les attributs au champ", () => {
  const html = renderToStaticMarkup(<Input id="nom-contact" name="nom" />);
  expect(html).toContain('id="nom-contact"');
  expect(html).toContain('name="nom"');
});

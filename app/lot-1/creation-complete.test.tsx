import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Lot1 from "./page";

it("propose tous les champs et avertit du stockage navigateur", () => {
  const html = renderToStaticMarkup(<Lot1 />);
  for (const nom of ["entreprise", "coordonnees", "etape", "priorite", "relance", "notes"]) expect(html).toContain(`name="${nom}"`);
  expect(html).toContain("navigateur");
});

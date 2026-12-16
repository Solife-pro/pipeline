import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ConfirmationSuppression } from "./confirmation-suppression";
it("demande une confirmation et propose d'annuler", () => {
  const html = renderToStaticMarkup(<ConfirmationSuppression nom="Camille fictive" onConfirm={() => {}} onCancel={() => {}} />);
  expect(html).toContain("Camille fictive");
  expect(html).toContain("Confirmer la suppression");
  expect(html).toContain("Annuler");
});

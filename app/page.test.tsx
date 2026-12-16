import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Home from "./page";

describe("aperçu interactif Atelier", () => {
  it("propose des champs actifs et signale l'absence de sauvegarde", () => {
    const html = renderToStaticMarkup(<Home />);
    expect(html).toContain("Aperçu interactif");
    expect(html).toContain("effacées si tu actualises");
    const lien = html.match(/<a\b[^>]*href="\/lot-1"[^>]*>/)?.[0];
    expect(lien).toBeDefined();
    expect(lien).toContain('data-slot="button"');
    expect(lien).toContain('data-variant="link"');
    expect(lien).toContain("whitespace-normal");
    for (const id of ["nom", "entreprise", "coordonnees", "etape", "relance", "notes"]) {
      expect(html).toContain(`for="${id}"`);
      const field = html.match(new RegExp(`<(?:input|select|textarea)\\b[^>]*id="${id}"[^>]*>`));
      expect(field).not.toBeNull();
      expect(field?.[0]).not.toContain("disabled");
    }
  });
});

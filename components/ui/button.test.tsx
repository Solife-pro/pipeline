import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "./button";

describe("bouton shadcn", () => {
  it("produit un bouton avec son texte", () => {
    const html = renderToStaticMarkup(<Button>Vérification</Button>);
    expect(html).toContain("<button");
    expect(html).toContain("Vérification</button>");
  });
});

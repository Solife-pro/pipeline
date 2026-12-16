import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

describe("vitrine Atelier", () => {
  it("présente les composants en clair et en sombre sans formulaire réseau", async () => {
    expect(existsSync(new URL("./page.tsx", import.meta.url))).toBe(true);
    const { default: Page } = await import("./page");
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain("Design system");
    expect(html).toContain("Clair");
    expect(html).toContain("Sombre");
    expect(html).toContain("démonstration");
    expect(html).toContain('data-variant="default"');
    expect(html).toContain('data-variant="outline"');
    expect(html).not.toContain("<form");
  });
});

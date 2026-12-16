import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const path = join(process.cwd(), "design-options.html");

describe("comparaison des directions visuelles", () => {
  it("contient trois options et leurs éléments de comparaison", () => {
    const html = readFileSync(path, "utf8");
    for (const id of ["atelier", "jardin", "encre"]) {
      expect(html).toContain(`id="${id}"`);
    }
    expect((html.match(/class="option /g) ?? []).length).toBe(3);
    expect((html.match(/class="contact"/g) ?? []).length).toBe(3);
    expect((html.match(/<input /g) ?? []).length).toBe(3);
  });
});

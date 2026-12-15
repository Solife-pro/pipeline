import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");

describe("thème Atelier", () => {
  it("définit la palette claire choisie", () => {
    const root = css.match(/:root\s*\{([^}]*)\}/)?.[1];
    expect(root).toBeDefined();
    for (const [name, value] of Object.entries({
      background: "#f4f6f5", foreground: "#192522", card: "#ffffff",
      "card-foreground": "#192522", primary: "#175740", "primary-foreground": "#ffffff",
      secondary: "#e4ece8", "secondary-foreground": "#192522", muted: "#e4ece8",
      "muted-foreground": "#4e625b", accent: "#e4ece8", "accent-foreground": "#192522",
      border: "#cad6d0", input: "#738b7f", ring: "#175740", radius: "0.5rem",
    })) {
      expect(root).toContain(`--${name}: ${value};`);
    }
  });

  it("définit des couleurs distinctes pour le mode sombre", () => {
    const dark = css.match(/\.dark\s*\{([^}]*)\}/)?.[1];
    expect(dark).toContain("--background: #182520;");
    expect(dark).toContain("--primary: #a4d8bc;");
    expect(dark).toContain("--primary-foreground: #10251b;");
  });
});

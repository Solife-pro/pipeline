import { expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { creerDepotLocal } from "./contacts-factory";
import { creerDepotFichesLocal } from "./fiches-sqlite";
it("conserve la date et les autres champs après réouverture", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-relance-")); const path = join(dir, "test.sqlite");
  try {
    const contact = await creerDepotLocal(path).ajouter("Camille fictive"), fiches = creerDepotFichesLocal(path);
    const initial = await fiches.lire(contact.id);
    await fiches.modifier(contact.id, { nom: contact.nom, entreprise: "Exemple", coordonnees: "", notes: "", priorite: "Haute", etape: "Contacté", relance: "2028-02-29" }, initial!);
    expect(await creerDepotFichesLocal(path).lire(contact.id)).toMatchObject({ relance: "2028-02-29", etape: "Contacté", priorite: "Haute", entreprise: "Exemple" });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

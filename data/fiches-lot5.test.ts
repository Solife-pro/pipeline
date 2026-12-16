import { expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { creerDepotLocal } from "./contacts-factory";
import { creerDepotFichesLocal } from "./fiches-sqlite";
it("retrouve l'étape et les autres champs après réouverture", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-etape-")); const path = join(dir, "test.sqlite");
  try {
    const contact = await creerDepotLocal(path).ajouter("Camille fictive"), fiches = creerDepotFichesLocal(path);
    const initial = await fiches.lire(contact.id);
    await fiches.modifier(contact.id, { nom: contact.nom, entreprise: "Exemple", coordonnees: "", notes: "", priorite: "Haute", etape: "Contacté" }, initial!);
    const modifie = await creerDepotFichesLocal(path).lire(contact.id);
    expect(modifie).toMatchObject({ etape: "Contacté", priorite: "Haute", entreprise: "Exemple" });
    await fiches.modifier(contact.id, { nom: contact.nom, entreprise: "Exemple", coordonnees: "", notes: "", etape: "Échange en cours" }, modifie!);
    expect(await creerDepotFichesLocal(path).lire(contact.id)).toMatchObject({ etape: "Échange en cours", priorite: "Haute" });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

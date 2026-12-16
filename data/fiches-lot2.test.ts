import { expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { creerDepotLocal } from "./contacts-factory";
import { creerDepotFichesLocal } from "./fiches-sqlite";

it("retrouve les champs modifiés après fermeture et réouverture sans altérer un autre contact", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-fiches-"));
  const path = join(dir, "test.sqlite");
  try {
    const depot = creerDepotLocal(path);
    const a = await depot.ajouter("Camille fictive");
    const b = await depot.ajouter("Alex fictif");
    const fiches = creerDepotFichesLocal(path);
    const ancien = await fiches.lire(a.id);
    expect(ancien).not.toBeNull();
    await fiches.modifier(a.id, { nom: "Camille fictive", entreprise: "Exemple", coordonnees: "test@example.invalid", notes: "Échange fictif" }, ancien!);
    await expect(fiches.modifier(a.id, { nom: "Camille fictive", entreprise: "Autre", coordonnees: "", notes: "" }, ancien!)).rejects.toThrow();
    expect(await creerDepotFichesLocal(path).lire(a.id)).toMatchObject({ entreprise: "Exemple", notes: "Échange fictif" });
    expect(await creerDepotFichesLocal(path).lire(b.id)).toMatchObject({ nom: "Alex fictif", entreprise: "" });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

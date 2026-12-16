import { expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { creerDepotLocal } from "./contacts-factory";
import { creerDepotFichesLocal } from "./fiches-sqlite";
it("conserve la priorité après réouverture sans affecter une autre fiche", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-priorite-")); const path = join(dir, "test.sqlite");
  try {
    const contacts = creerDepotLocal(path), fiches = creerDepotFichesLocal(path);
    const a = await contacts.ajouter("Camille fictive"), b = await contacts.ajouter("Alex fictif");
    const initial = await fiches.lire(a.id);
    await fiches.modifier(a.id, { nom: a.nom, entreprise: "", coordonnees: "", notes: "", priorite: "Haute" }, initial!);
    const nouveau = await creerDepotFichesLocal(path).lire(a.id);
    expect(nouveau?.priorite).toBe("Haute");
    expect((await fiches.lire(b.id))?.priorite).toBe("Normale");
    await fiches.modifier(a.id, { nom: a.nom, entreprise: "", coordonnees: "", notes: "", priorite: "Basse" }, nouveau!);
    expect((await creerDepotFichesLocal(path).lire(a.id))?.priorite).toBe("Basse");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

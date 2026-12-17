import { expect, it } from "vitest";
import { syntheseTableau } from "./tableau";

it("compte les fiches chargées et trie les prochaines relances à partir du jour courant", () => {
  const resultat = syntheseTableau([
    { id: "1", nom: "Alice", etape: "Échange en cours", priorite: "Haute", relance: "2026-12-19" },
    { id: "2", nom: "Basile", etape: "Contacté", priorite: "Normale", relance: "2026-12-17" },
    { id: "3", nom: "Camille", etape: "", priorite: "Basse", relance: "2026-12-16" },
    { id: "4", nom: "Dan", etape: "Échange en cours", priorite: "Normale", relance: "" },
  ], "2026-12-17");
  expect(resultat.total).toBe(4);
  expect(resultat.echanges).toBe(2);
  expect(resultat.relances.map(x => x.nom)).toEqual(["Basile", "Alice"]);
});

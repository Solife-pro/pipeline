import { describe, expect, it } from "vitest";
import { exempleService } from "./exemple";

describe("exemple de service vide", () => {
  it("ne renvoie aucune donnée", () => {
    expect(exempleService()).toBeUndefined();
  });
});

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { createClient } from "@libsql/client";

afterEach(() => { vi.doUnmock("@libsql/client"); vi.resetModules(); vi.unstubAllEnvs(); });

it("préserve le client précédent si la création du nouveau échoue", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-cache-"));
  const client = createClient({ url: `file:${join(dir, "db")}` });
  const creer = vi.fn().mockReturnValueOnce(client).mockImplementationOnce(() => { throw new Error("configuration rejetée"); });
  vi.doMock("@libsql/client", async original => ({ ...await original<typeof import("@libsql/client")>(), createClient: creer }));
  try {
    const { depotsDistants } = await import("./libsql");
    vi.stubEnv("TURSO_DATABASE_URL", "libsql://premiere.invalid");
    vi.stubEnv("TURSO_AUTH_TOKEN", "fictif");
    await depotsDistants()!.contacts.ajouter("Fictif", "x");
    vi.stubEnv("TURSO_DATABASE_URL", "libsql://seconde.invalid");
    expect(() => depotsDistants()).toThrow("configuration rejetée");
    expect(client.closed).toBe(false);
    vi.stubEnv("TURSO_DATABASE_URL", "libsql://premiere.invalid");
    await expect(depotsDistants()!.contacts.lister()).resolves.toEqual([{ id: "x", nom: "Fictif" }]);
    expect(creer).toHaveBeenCalledTimes(2);
  } finally { client.close(); rmSync(dir, { recursive: true, force: true }); }
});

import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./route";

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

it("distingue la configuration distante invalide sans divulguer sa valeur", async () => {
  vi.stubEnv("TURSO_DATABASE_URL", "secret-fictif-invalide");
  vi.stubEnv("TURSO_AUTH_TOKEN", "secret-fictif-token");
  vi.stubEnv("VERCEL", "1");
  const journal = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await GET();
  expect(response.status).toBe(500);
  expect(await response.text()).toBe('{"erreur":"Impossible de charger les contacts."}');
  expect(journal.mock.calls).toEqual([["contacts GET: CONFIGURATION_TURSO_INVALIDE"]]);
});

it("distingue le stockage local interdit sur Vercel", async () => {
  vi.stubEnv("TURSO_DATABASE_URL", "");
  vi.stubEnv("TURSO_AUTH_TOKEN", "");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("PIPELINE_SQLITE_PATH", "secret-chemin-fictif");
  const journal = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await GET();
  expect(response.status).toBe(500);
  expect(await response.text()).toBe('{"erreur":"Impossible de charger les contacts."}');
  expect(journal.mock.calls).toEqual([["contacts GET: STOCKAGE_LOCAL_REFUSE"]]);
});

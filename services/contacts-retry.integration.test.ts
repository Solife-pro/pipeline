import { afterEach, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { creerDepotLocal } from "../data/contacts-factory";
import { creerServiceContacts } from "./contacts";
import { creerHandlers } from "./contacts-http";

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

it("retrouve la même fiche après réponse perdue et réouverture, sans créer de doublon", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-retry-")); dirs.push(dir);
  const path = join(dir, "contacts.sqlite");
  const id = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";
  const request = (nom: string) => new Request("http://localhost/api/contacts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nom, id }) });
  const premier = creerHandlers(creerServiceContacts(creerDepotLocal(path)));
  expect((await premier.POST(request("Camille fictive"))).status).toBe(201);
  const second = creerHandlers(creerServiceContacts(creerDepotLocal(path)));
  const retry = await second.POST(request("Camille fictive"));
  expect(retry.status).toBe(201);
  expect(await retry.json()).toEqual({ id, nom: "Camille fictive" });
  const all = await second.GET();
  expect(await all.json()).toEqual([{ id, nom: "Camille fictive" }]);
  expect((await second.POST(request("Nom différent"))).status).toBe(409);
});

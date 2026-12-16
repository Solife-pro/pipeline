import { createServer } from "node:http";
import { once } from "node:events";
import { createClient } from "@libsql/client";
import { expect, it, vi } from "vitest";
import { creerHandlers } from "../services/contacts-http";

it("journalise le statut d'une erreur HTTP du vrai client libSQL sans révéler le corps", async () => {
  const serveur = createServer((_req, res) => {
    res.writeHead(503, { "content-type": "text/plain" });
    res.end("secret-fictif-serveur");
  });
  serveur.listen(0, "127.0.0.1");
  await once(serveur, "listening");
  const adresse = serveur.address();
  if (!adresse || typeof adresse === "string") throw new Error("Adresse locale indisponible");
  const client = createClient({ url: `http://127.0.0.1:${adresse.port}` });
  const journal = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const response = await creerHandlers({ ajouter: vi.fn(), lister: async () => { await client.execute("SELECT 1"); return []; } }).GET();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ erreur: "Impossible de charger les contacts." });
    expect(journal.mock.calls).toEqual([["contacts GET: SERVER_ERROR HTTP 503"]]);
  } finally {
    journal.mockRestore();
    client.close();
    serveur.close();
    await once(serveur, "close");
  }
});

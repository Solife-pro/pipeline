import { expect, it } from "vitest";
import { createClient } from "@libsql/client";
import { creerDepotsLibsql } from "./libsql";

it("retente le BEGIN différé du vrai client HTTP sans envoyer de mutation", async () => {
  const corps: string[] = [];
  const fetchFictif: typeof fetch = async input => {
    const request = input as Request;
    if (request.method === "GET") return new Response("", { status: 404 });
    const body = await request.text();
    corps.push(body);
    const pipeline = JSON.parse(body) as { requests: { type: string }[] };
    return Response.json({ baton: null, results: pipeline.requests.map(req => req.type === "batch"
      ? { type: "ok", response: { type: "batch", result: { step_results: [null, null], step_errors: [{ message: "database is locked", code: "SQLITE_BUSY" }, null] } } }
      : { type: "ok", response: { type: req.type } }) });
  };
  const client = createClient({ url: "http://example.invalid", fetch: fetchFictif });
  try {
    await expect(creerDepotsLibsql(client).contacts.lister()).rejects.toMatchObject({ code: "SQLITE_BUSY" });
    expect(corps).toHaveLength(21);
    for (const body of corps) {
      expect(body).toContain("BEGIN IMMEDIATE");
      expect(body).toContain("SELECT 1");
      expect(body).not.toContain("CREATE TABLE");
    }
  } finally { client.close(); }
});

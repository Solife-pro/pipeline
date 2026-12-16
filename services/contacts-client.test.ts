import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllGlobals());

it("charge la liste sans cache avec le signal fourni", async () => {
  const { listerContacts } = await import("./contacts-client");
  const contacts = [{ id: "1", nom: "Camille" }];
  const fetchMock = vi.fn().mockResolvedValue(Response.json(contacts));
  vi.stubGlobal("fetch", fetchMock);
  const signal = new AbortController().signal;
  await expect(listerContacts(signal)).resolves.toEqual(contacts);
  expect(fetchMock).toHaveBeenCalledWith("/api/contacts", { cache: "no-store", signal });
});

it("charge sans signal pour un rafraîchissement", async () => {
  const { listerContacts } = await import("./contacts-client");
  const fetchMock = vi.fn().mockResolvedValue(Response.json([]));
  vi.stubGlobal("fetch", fetchMock);
  await expect(listerContacts()).resolves.toEqual([]);
  expect(fetchMock).toHaveBeenCalledWith("/api/contacts", { cache: "no-store" });
});

it("rejette les erreurs HTTP et réseau", async () => {
  const { listerContacts } = await import("./contacts-client");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 })).mockRejectedValueOnce(new TypeError("réseau")));
  await expect(listerContacts()).rejects.toThrow("chargement impossible");
  await expect(listerContacts()).rejects.toThrow("réseau");
});

it("transmet l'annulation d'une lecture en cours", async () => {
  const { listerContacts } = await import("./contacts-client");
  vi.stubGlobal("fetch", vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal!.addEventListener("abort", () => reject(new DOMException("Annulé", "AbortError")));
  })));
  const controller = new AbortController();
  const lecture = listerContacts(controller.signal);
  controller.abort();
  await expect(lecture).rejects.toMatchObject({ name: "AbortError" });
});

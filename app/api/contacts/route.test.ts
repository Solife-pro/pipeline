import { expect, it, vi } from "vitest";
import { GET } from "./route";
import { serviceContactsLocal } from "../../../services/contacts-server";

vi.mock("../../../services/contacts-server", () => ({ serviceContactsLocal: vi.fn() }));

it("GET renvoie les contacts lorsque le service réussit", async () => {
  const journal = vi.spyOn(console, "error").mockImplementation(() => {});
  const contacts = [{ id: "fictif", nom: "Camille fictive" }];
  const lister = vi.fn().mockResolvedValue(contacts);
  vi.mocked(serviceContactsLocal).mockReturnValue({ ajouter: vi.fn(), lister });
  try {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(contacts);
    expect(lister).toHaveBeenCalledOnce();
    expect(journal).not.toHaveBeenCalled();
  } finally { journal.mockRestore(); vi.resetAllMocks(); }
});

it("masque et catégorise aussi les erreurs de création du service GET", async () => {
  const journal = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(serviceContactsLocal).mockImplementation(() => { throw Object.assign(new Error("secret"), { code: "URL_INVALID" }); });
  try {
    const response = await GET();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ erreur: "Impossible de charger les contacts." });
    expect(journal.mock.calls).toEqual([["contacts GET: URL_INVALID"]]);
  } finally { journal.mockRestore(); vi.resetAllMocks(); }
});

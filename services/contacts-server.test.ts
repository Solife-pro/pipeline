import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { creerDepotLocal } from "../data/contacts-factory";
import { creerServiceContacts } from "./contacts";
import { serviceContactsLocal } from "./contacts-server";

vi.mock("../data/contacts-factory", () => ({ creerDepotLocal: vi.fn() }));
vi.mock("./contacts", () => ({ creerServiceContacts: vi.fn() }));

describe("serviceContactsLocal", () => {
  const cheminInitial = process.env.PIPELINE_SQLITE_PATH;
  const depot = {} as ReturnType<typeof creerDepotLocal>;
  const service = {} as ReturnType<typeof creerServiceContacts>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(creerDepotLocal).mockReturnValue(depot);
    vi.mocked(creerServiceContacts).mockReturnValue(service);
  });

  afterEach(() => {
    if (cheminInitial === undefined) delete process.env.PIPELINE_SQLITE_PATH;
    else process.env.PIPELINE_SQLITE_PATH = cheminInitial;
  });

  it("utilise le chemin configuré et retourne le service construit avec le dépôt", () => {
    process.env.PIPELINE_SQLITE_PATH = "/chemin/personnalise.sqlite";

    expect(serviceContactsLocal()).toBe(service);
    expect(creerDepotLocal).toHaveBeenCalledExactlyOnceWith("/chemin/personnalise.sqlite");
    expect(creerServiceContacts).toHaveBeenCalledExactlyOnceWith(depot);
  });

  it("utilise le chemin par défaut lorsque la variable est absente", () => {
    delete process.env.PIPELINE_SQLITE_PATH;

    expect(serviceContactsLocal()).toBe(service);
    expect(creerDepotLocal).toHaveBeenCalledExactlyOnceWith(".local/pipeline-lot1.sqlite");
    expect(creerServiceContacts).toHaveBeenCalledExactlyOnceWith(depot);
  });
});

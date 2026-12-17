// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Espace from "./espace";
const mocks = vi.hoisted(() => ({ lister: vi.fn(), lire: vi.fn() }));
vi.mock("../../services/contacts-client", () => ({ listerContacts: mocks.lister }));
vi.mock("../../services/fiches-client", () => ({ lireFiche: mocks.lire, modifierFiche: vi.fn(), supprimerFiche: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it("relie la navigation aux sections existantes et montre les entreprises et toutes les relances sur demande", async () => {
  Object.defineProperty(navigator, "locks", { configurable: true, value: { request: vi.fn() } });
  const contacts = Array.from({ length: 8 }, (_, i) => ({ id: String(i), nom: `Fictif ${i}` }));
  mocks.lister.mockResolvedValue(contacts);
  mocks.lire.mockImplementation(async (id: string) => ({ ...contacts[Number(id)], entreprise: `Société ${id}`, coordonnees: "", notes: "", version: 0, priorite: "Normale", etape: "Contacté", relance: "2099-12-31" }));
  render(<Espace vue="tableau" />);
  const nav = screen.getByRole("navigation", { name: "Navigation du tableau de bord" });
  for (const lien of within(nav).getAllByRole("link")) expect(document.querySelector(lien.getAttribute("href")!)).toBeTruthy();
  const panneau = screen.getByRole("complementary", { name: "Prochaines relances" });
  await waitFor(() => expect(within(panneau).getAllByRole("listitem")).toHaveLength(6));
  expect(panneau.textContent).toContain("Société 0");
  expect(panneau.textContent).toContain("2 relances non affichées");
  fireEvent.click(within(panneau).getByRole("button", { name: "Voir toutes les relances" }));
  expect(within(panneau).getAllByRole("listitem")).toHaveLength(8);
});

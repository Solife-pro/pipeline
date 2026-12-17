// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import Home from "../page";
import Espace from "./espace";

const mocks = vi.hoisted(() => ({ lister: vi.fn(), lire: vi.fn(), modifier: vi.fn() }));
vi.mock("../../services/fiches-client", () => ({ lireFiche: mocks.lire, modifierFiche: mocks.modifier, supprimerFiche: vi.fn() }));
vi.mock("../../services/contacts-client", () => ({ listerContacts: mocks.lister }));
vi.mock("next/link", () => ({ default: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a> }));
beforeEach(() => {
  Object.defineProperty(navigator, "locks", { configurable: true, value: { request: (_name: string, _options: unknown, action: () => Promise<unknown>) => action() } });
  localStorage.clear();
});
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals(); });

it("sur la page d’ajout montre l’échec de chargement et permet de réessayer", async () => {
  mocks.lister.mockRejectedValueOnce(new Error("indisponible")).mockResolvedValueOnce([]);
  render(<Espace vue="ajouter" />);
  expect(screen.getByText(/Chargement/)).toBeTruthy();
  expect(await screen.findByText(/Impossible de charger les contacts/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  await waitFor(() => expect(mocks.lister).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.queryByText(/Impossible de charger les contacts/)).toBeNull());
});

it("protège une saisie et le rechargement sans bloquer l’annulation", async () => {
  mocks.lister.mockResolvedValue([]);
  const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
  render(<Espace vue="ajouter" />);
  await waitFor(() => expect((screen.getByRole("button", { name: "Ajouter un contact" }) as HTMLButtonElement).disabled).toBe(false));
  fireEvent.change(screen.getByLabelText("Entreprise"), { target: { value: "Brouillon fictif" } });
  const lien = screen.getByRole("link", { name: "Voir et modifier" });
  expect(fireEvent.click(lien)).toBe(false);
  expect(confirmer).toHaveBeenCalled();
  expect((screen.getByLabelText("Entreprise") as HTMLInputElement).value).toBe("Brouillon fictif");
  const unload = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(true);
  confirmer.mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Annuler la saisie" }));
  confirmer.mockClear();
  expect(fireEvent.click(lien)).toBe(true);
  expect(confirmer).not.toHaveBeenCalled();
});

it.each(["ajouter", "ancienne"] as const)("sur %s, annuler protège le brouillon jusqu’à confirmation", async vue => {
  mocks.lister.mockResolvedValue([]);
  const confirmer = vi.spyOn(window, "confirm").mockReturnValue(false);
  render(<Espace vue={vue} />);
  await waitFor(() => expect(mocks.lister).toHaveBeenCalled());
  const annuler = screen.getByRole("button", { name: "Annuler la saisie" });
  fireEvent.click(annuler);
  expect(confirmer).not.toHaveBeenCalled();
  const nom = screen.getByLabelText("Nom du contact") as HTMLInputElement;
  const entreprise = screen.getByLabelText("Entreprise") as HTMLInputElement;
  fireEvent.change(nom, { target: { value: "Camille fictive" } });
  fireEvent.change(entreprise, { target: { value: "Brouillon fictif" } });
  fireEvent.click(annuler);
  expect(confirmer).toHaveBeenCalledTimes(1);
  expect(nom.value).toBe("Camille fictive");
  expect(entreprise.value).toBe("Brouillon fictif");
  const unload = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(true);
  confirmer.mockReturnValue(true);
  fireEvent.click(annuler);
  expect(nom.value).toBe("");
  expect(entreprise.value).toBe("");
  const apres = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(apres);
  expect(apres.defaultPrevented).toBe(false);
});

it("présente les champs du dialogue comme des cases et place le filtre du jour avec les pastilles", () => {
  mocks.lister.mockResolvedValue([]);
  render(<Home />);
  const pastilles = screen.getByLabelText("Filtres rapides par étape");
  expect(pastilles.parentElement?.classList.contains("dashboard-filter-row")).toBe(true);
  expect(pastilles.parentElement?.contains(screen.getByRole("button", { name: "À relancer aujourd’hui" }))).toBe(true);
  expect(pastilles.contains(screen.getByRole("button", { name: "À relancer aujourd’hui" }))).toBe(true);
  expect(screen.queryByText("Étapes et priorités")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Ajouter un contact" }));
  for (const nom of ["Étape", "Priorité", "Notes"]) {
    const champ = screen.getByLabelText(nom);
    expect(champ.className).toContain("border-input");
    expect(champ.className).toContain("focus-visible:outline-ring");
    expect(champ.className).toContain("w-full");
  }
});

it("affiche le tableau de bord dès l’accueil", () => {
  mocks.lister.mockResolvedValue([]);
  render(<Home />);
  expect(screen.getByRole("heading", { name: /tableau de bord/i })).toBeTruthy();
});

it("présente les colonnes et filtre les contacts avec les pastilles d’étape", async () => {
  mocks.lister.mockResolvedValue([{ id: "1", nom: "Camille fictive" }, { id: "2", nom: "Alex fictif" }]);
  mocks.lire.mockImplementation(async (id: string) => ({ id, nom: id === "1" ? "Camille fictive" : "Alex fictif", entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Normale", etape: id === "1" ? "À contacter" : "Contacté", relance: "" }));
  render(<Home />);
  await screen.findByText("Camille fictive");
  expect(screen.getByText("Date de relance")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Filtrer : Contacté" }));
  expect(screen.getByText("Camille fictive").closest("article")?.hidden).toBe(true);
  expect(screen.getByText("Alex fictif").closest("article")?.hidden).toBe(false);
  expect(screen.getByRole("button", { name: "Filtrer : Contacté" }).getAttribute("aria-pressed")).toBe("true");
});

it("affiche les catégories calculées sur les fiches chargées", async () => {
  mocks.lister.mockResolvedValue([{ id: "1", nom: "Camille fictive" }, { id: "2", nom: "Alex fictif" }]);
  mocks.lire.mockImplementation(async (id: string) => ({ id, nom: id === "1" ? "Camille fictive" : "Alex fictif", entreprise: "", coordonnees: "", notes: "", version: 0, priorite: id === "1" ? "Haute" : "Basse", etape: id === "1" ? "À contacter" : "Contacté", relance: "" }));
  render(<Home />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  expect(screen.getByText("Haute", { selector: "dd" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Filtrer : À contacter" }).textContent).toContain("(1)");
});

it("filtre les fiches par priorité réelle", async () => {
  mocks.lister.mockResolvedValue([{ id: "1", nom: "Camille fictive" }, { id: "2", nom: "Alex fictif" }]);
  mocks.lire.mockImplementation(async (id: string) => ({ id, nom: id === "1" ? "Camille fictive" : "Alex fictif", entreprise: "", coordonnees: "", notes: "", version: 0, priorite: id === "1" ? "Haute" : "Basse", etape: "Contacté", relance: "" }));
  render(<Home />);
  await screen.findByText("Camille fictive");
  await screen.findByText("Alex fictif");
  fireEvent.change(screen.getByLabelText("Filtrer par priorité"), { target: { value: "Haute" } });
  expect(screen.getByText("Camille fictive").closest("article")?.hidden).toBe(false);
  expect(screen.getByText("Alex fictif").closest("article")?.hidden).toBe(true);
});

it("les pastilles et le sélecteur d’étape remplacent la relance sans perdre la priorité", async () => {
  const jour = new Date();
  const date = `${jour.getFullYear()}-${String(jour.getMonth() + 1).padStart(2, "0")}-${String(jour.getDate()).padStart(2, "0")}`;
  mocks.lister.mockResolvedValue([{ id: "1", nom: "Camille fictive" }, { id: "2", nom: "Alex fictif" }, { id: "3", nom: "Lou fictive" }]);
  mocks.lire.mockImplementation(async (id: string) => ({ id, nom: id === "1" ? "Camille fictive" : id === "2" ? "Alex fictif" : "Lou fictive", entreprise: "", coordonnees: "", notes: "", version: 0, priorite: id === "3" ? "Basse" : "Haute", etape: id === "1" ? "Contacté" : "À contacter", relance: id === "2" || id === "3" ? date : "" }));
  render(<Home />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  const toutes = screen.getByRole("button", { name: "Filtrer : Toutes les étapes" });
  const contacte = screen.getByRole("button", { name: "Filtrer : Contacté" });
  const relance = screen.getByRole("button", { name: "À relancer aujourd’hui" });
  const priorite = screen.getByLabelText("Filtrer par priorité") as HTMLSelectElement;
  const etape = screen.getByLabelText("Filtrer par étape") as HTMLSelectElement;
  const visible = (nom: string) => !screen.getByText(nom, { selector: "h3" }).closest("article")?.hidden;
  fireEvent.change(priorite, { target: { value: "Haute" } });
  fireEvent.click(contacte);
  fireEvent.click(relance);
  expect(etape.value).toBe("");
  expect(priorite.value).toBe("Haute");
  expect(relance.getAttribute("aria-pressed")).toBe("true");
  expect(toutes.getAttribute("aria-pressed")).toBe("false");
  expect(contacte.getAttribute("aria-pressed")).toBe("false");
  await waitFor(() => expect(visible("Alex fictif")).toBe(true));
  expect(visible("Camille fictive")).toBe(false);
  expect(visible("Lou fictive")).toBe(false);
  fireEvent.click(contacte);
  expect(relance.getAttribute("aria-pressed")).toBe("false");
  expect(contacte.getAttribute("aria-pressed")).toBe("true");
  expect(visible("Camille fictive")).toBe(true);
  expect(visible("Alex fictif")).toBe(false);
  fireEvent.click(relance);
  fireEvent.click(toutes);
  expect(toutes.getAttribute("aria-pressed")).toBe("true");
  expect(relance.getAttribute("aria-pressed")).toBe("false");
  expect(visible("Camille fictive")).toBe(true);
  expect(visible("Alex fictif")).toBe(true);
  fireEvent.click(relance);
  fireEvent.change(etape, { target: { value: "Contacté" } });
  expect(relance.getAttribute("aria-pressed")).toBe("false");
  expect(contacte.getAttribute("aria-pressed")).toBe("true");
  expect(priorite.value).toBe("Haute");
  expect(visible("Camille fictive")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Tous les contacts" }));
  expect(priorite.value).toBe("");
  expect(etape.value).toBe("");
  expect(toutes.getAttribute("aria-pressed")).toBe("true");
  expect(visible("Lou fictive")).toBe(true);
});

it("Tous les contacts réinitialise tous les filtres", async () => {
  mocks.lister.mockResolvedValue([{ id: "1", nom: "Camille fictive" }, { id: "2", nom: "Alex fictif" }]);
  mocks.lire.mockImplementation(async (id: string) => ({ id, nom: id === "1" ? "Camille fictive" : "Alex fictif", entreprise: "", coordonnees: "", notes: "", version: 0, priorite: id === "1" ? "Haute" : "Basse", etape: id === "1" ? "Contacté" : "À contacter", relance: "" }));
  render(<Home />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  fireEvent.click(screen.getByRole("button", { name: "À relancer aujourd’hui" }));
  fireEvent.change(screen.getByLabelText("Filtrer par étape"), { target: { value: "Contacté" } });
  fireEvent.change(screen.getByLabelText("Filtrer par priorité"), { target: { value: "Haute" } });
  fireEvent.click(screen.getByRole("button", { name: "Tous les contacts" }));
  expect((screen.getByLabelText("Filtrer par étape") as HTMLSelectElement).value).toBe("");
  expect((screen.getByLabelText("Filtrer par priorité") as HTMLSelectElement).value).toBe("");
  expect(screen.getByText("Alex fictif").closest("article")?.hidden).toBe(false);
});

it("indique combien de relances dépassent les six affichées", async () => {
  const contacts = Array.from({ length: 8 }, (_, i) => ({ id: String(i), nom: `Contact fictif ${i}` }));
  mocks.lister.mockResolvedValue(contacts);
  mocks.lire.mockImplementation(async (id: string) => ({ ...contacts[Number(id)], entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Normale", etape: "Contacté", relance: "2099-12-31" }));
  render(<Home />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  const panneau = screen.getByRole("complementary", { name: "Prochaines relances" });
  await waitFor(() => expect(panneau.querySelectorAll("li")).toHaveLength(6));
  expect(panneau.textContent).toContain("2 relances non affichées");
});

it("décrit l’indisponibilité des relances même en cas d’échec", async () => {
  mocks.lister.mockRejectedValue(new Error("réseau"));
  render(<Home />);
  await screen.findByText(/Impossible de charger les contacts/);
  const panneau = screen.getByRole("complementary", { name: "Prochaines relances" });
  expect(panneau.textContent).toMatch(/échec/i);
});

it("propose d’actualiser les contacts sans dépendre des événements inter-onglets", async () => {
  const contact = { id: "1", nom: "Camille fictive" };
  mocks.lister.mockResolvedValue([contact]);
  mocks.lire.mockResolvedValue({ ...contact, entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Haute", etape: "Contacté", relance: "" });
  render(<Home />);
  await screen.findByText("Camille fictive");
  fireEvent.click(screen.getByRole("button", { name: "Actualiser les contacts" }));
  await waitFor(() => expect(mocks.lister).toHaveBeenCalledTimes(2));
});

it("ne montre pas de totaux pendant la lecture de la liste actualisée", async () => {
  const contact = { id: "1", nom: "Camille fictive" };
  const fiche = { ...contact, entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Haute", etape: "Contacté", relance: "" };
  let finir!: (contacts: typeof contact[]) => void;
  mocks.lister.mockResolvedValueOnce([contact]).mockImplementationOnce(() => new Promise(resolve => { finir = resolve; }));
  mocks.lire.mockResolvedValue(fiche);
  render(<Home />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  window.dispatchEvent(new Event("storage"));
  await screen.findByText(/statistiques indisponibles/i);
  expect(mocks.lire).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("region", { name: "Répartition des contacts" })).toBeNull();
  finir([contact]);
  await waitFor(() => expect(mocks.lire).toHaveBeenCalledTimes(2));
  await screen.findByRole("region", { name: "Répartition des contacts" });
});

it("ne permet pas de relire une fiche avant la fin du rafraîchissement de la liste", async () => {
  const contact = { id: "1", nom: "Camille fictive" };
  let finir!: (contacts: typeof contact[]) => void;
  mocks.lister.mockResolvedValueOnce([contact]).mockImplementationOnce(() => new Promise(resolve => { finir = resolve; }));
  mocks.lire.mockRejectedValue(new Error("réseau"));
  render(<Home />);
  const reessayer = await screen.findByRole("button", { name: "Réessayer" });
  fireEvent.click(screen.getByRole("button", { name: "Actualiser les contacts" }));
  expect((reessayer as HTMLButtonElement).disabled).toBe(true);
  finir([contact]);
  await waitFor(() => expect(mocks.lire).toHaveBeenCalledTimes(2));
});

it("ignore une ancienne lecture de fiche terminée après une nouvelle génération", async () => {
  const contact = { id: "1", nom: "Camille fictive" };
  const fiche = { ...contact, entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Haute", etape: "Contacté", relance: "" };
  let finirAncienne!: (value: typeof fiche) => void;
  mocks.lister.mockResolvedValue([contact]);
  mocks.lire.mockResolvedValueOnce(fiche).mockImplementationOnce(() => new Promise(resolve => { finirAncienne = resolve; })).mockResolvedValue({ ...fiche, priorite: "Basse" });
  render(<Home />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  window.dispatchEvent(new Event("storage"));
  await waitFor(() => expect(mocks.lire).toHaveBeenCalledTimes(2));
  window.dispatchEvent(new Event("storage"));
  await waitFor(() => expect(screen.getByText("Basse", { selector: "dd" })).toBeTruthy());
  finirAncienne(fiche);
  await waitFor(() => expect(screen.getByText("Basse", { selector: "dd" })).toBeTruthy());
  expect(screen.getByText("Basse", { selector: "dd" })).toBeTruthy();
});

it("actualise les fiches et les statistiques après une notification inter-onglets", async () => {
  const contact = { id: "1", nom: "Camille fictive" };
  const fiche = { ...contact, entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Haute", etape: "Contacté", relance: "" };
  mocks.lister.mockResolvedValue([contact]);
  mocks.lire.mockResolvedValueOnce(fiche).mockResolvedValue({ ...fiche, version: 1, priorite: "Basse", etape: "À contacter" });
  render(<Home />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  expect(screen.getByText("Haute", { selector: "dd" })).toBeTruthy();
  window.dispatchEvent(new Event("storage"));
  await waitFor(() => expect(mocks.lire).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.getByText("Basse", { selector: "dd" })).toBeTruthy());
  expect(screen.getByText("Basse", { selector: "dd" })).toBeTruthy();
});

it("affiche l’indisponibilité des statistiques en cas d’échec puis les rétablit après reprise", async () => {
  const contact = { id: "1", nom: "Camille fictive" };
  const fiche = { ...contact, entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Haute", etape: "Contacté", relance: "" };
  mocks.lister.mockResolvedValue([contact]);
  mocks.lire.mockResolvedValueOnce(fiche).mockRejectedValueOnce(new Error("réseau")).mockResolvedValue(fiche);
  render(<Home />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  window.dispatchEvent(new Event("storage"));
  expect(await screen.findByText(/statistiques indisponibles/i)).toBeTruthy();
  expect(await screen.findByText(/chargement de la fiche impossible/i)).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Répartition des contacts" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  await screen.findByRole("region", { name: "Répartition des contacts" });
  expect(screen.getByText("Haute", { selector: "dd" })).toBeTruthy();
});

it("masque les statistiques si la relecture après annulation échoue", async () => {
  const contact = { id: "1", nom: "Camille fictive" };
  mocks.lister.mockResolvedValue([contact]);
  mocks.lire.mockResolvedValueOnce({ ...contact, entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Haute", etape: "Contacté", relance: "" }).mockRejectedValue(new Error("réseau"));
  render(<Home />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  fireEvent.click(screen.getByRole("button", { name: "Modifier" }));
  fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
  await screen.findByText(/chargement de la fiche impossible/i);
  expect(screen.queryByRole("region", { name: "Répartition des contacts" })).toBeNull();
  expect(screen.getByText(/statistiques indisponibles/i)).toBeTruthy();
});

it("garde l’édition et suspend les statistiques pendant une actualisation", async () => {
  const contact = { id: "1", nom: "Camille fictive" };
  const fiche = { ...contact, entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Haute", etape: "Contacté", relance: "" };
  mocks.lister.mockResolvedValue([contact]);
  mocks.lire.mockResolvedValueOnce(fiche).mockResolvedValue({ ...fiche, priorite: "Basse", version: 1 });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(<Home />);
  fireEvent.click(await screen.findByRole("button", { name: "Modifier" }));
  fireEvent.change(screen.getByLabelText("Entreprise"), { target: { value: "Brouillon à préserver" } });
  window.dispatchEvent(new Event("storage"));
  expect(await screen.findByText(/statistiques indisponibles/i)).toBeTruthy();
  expect(screen.queryByRole("region", { name: "Répartition des contacts" })).toBeNull();
  expect((screen.getByLabelText("Entreprise") as HTMLInputElement).value).toBe("Brouillon à préserver");
  expect(screen.getByText(/fiche a pu changer/i)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
  await waitFor(() => expect(screen.getByText("Basse", { selector: "dd" })).toBeTruthy());
});

it("garde le brouillon si la fiche disparaît au rafraîchissement puis libère l’édition", async () => {
  const contact = { id: "1", nom: "Camille fictive" };
  mocks.lister.mockResolvedValueOnce([contact]).mockResolvedValueOnce([]);
  mocks.lire.mockResolvedValue({ ...contact, entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Haute", etape: "Contacté", relance: "" });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(<Home />);
  fireEvent.click(await screen.findByRole("button", { name: "Modifier" }));
  fireEvent.change(screen.getByLabelText("Entreprise"), { target: { value: "Brouillon à préserver" } });
  window.dispatchEvent(new Event("storage"));
  expect(await screen.findByText(/absente de la liste actualisée/i)).toBeTruthy();
  expect((screen.getByLabelText("Entreprise") as HTMLInputElement).value).toBe("Brouillon à préserver");
  expect((screen.getByRole("button", { name: "Enregistrer" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
  expect(screen.queryByLabelText("Entreprise")).toBeNull();
  const unload = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(false);
});

it("conserve une édition si le rafraîchissement de la liste échoue", async () => {
  mocks.lister.mockResolvedValueOnce([{ id: "1", nom: "Camille fictive" }]).mockRejectedValueOnce(new Error("réseau"));
  mocks.lire.mockResolvedValue({ id: "1", nom: "Camille fictive", entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Haute", etape: "Contacté", relance: "" });
  render(<Home />);
  fireEvent.click(await screen.findByRole("button", { name: "Modifier" }));
  fireEvent.change(screen.getByLabelText("Entreprise"), { target: { value: "Brouillon fiche" } });
  window.dispatchEvent(new Event("storage"));
  expect(await screen.findByText(/Impossible de charger les contacts/)).toBeTruthy();
  expect((screen.getByLabelText("Entreprise") as HTMLInputElement).value).toBe("Brouillon fiche");
});

it("protège une édition en fiche contre le rechargement", async () => {
  mocks.lister.mockResolvedValue([{ id: "1", nom: "Camille fictive" }]);
  mocks.lire.mockResolvedValue({ id: "1", nom: "Camille fictive", entreprise: "", coordonnees: "", notes: "", version: 0, priorite: "Haute", etape: "Contacté", relance: "" });
  render(<Home />);
  fireEvent.click(await screen.findByRole("button", { name: "Modifier" }));
  fireEvent.change(screen.getByLabelText("Entreprise"), { target: { value: "Brouillon fiche" } });
  const unload = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(true);
});

it("affiche le chargement et permet de réessayer depuis le dialogue", async () => {
  mocks.lister.mockRejectedValueOnce(new Error("indisponible")).mockResolvedValueOnce([]);
  render(<Home />);
  fireEvent.click(screen.getByRole("button", { name: "Ajouter un contact" }));
  expect((await screen.findByRole("dialog")).textContent).toContain("Impossible de charger les contacts");
  fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  await waitFor(() => expect(mocks.lister).toHaveBeenCalledTimes(2));
  await waitFor(() => expect((screen.getByRole("button", { name: "Ajouter un contact" }) as HTMLButtonElement).disabled).toBe(false));
});

it("ferme le dialogue avec Échap et rend le focus au bouton", async () => {
  mocks.lister.mockResolvedValue([]);
  render(<Home />);
  const bouton = screen.getByRole("button", { name: "Ajouter un contact" });
  bouton.focus();
  fireEvent.click(bouton);
  expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
  fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(bouton));
});

it("rend le focus au bouton après fermeture du dialogue", async () => {
  mocks.lister.mockResolvedValue([]);
  render(<Home />);
  const bouton = screen.getByRole("button", { name: "Ajouter un contact" });
  bouton.focus();
  fireEvent.click(bouton);
  fireEvent.click(screen.getByRole("button", { name: "Annuler la saisie" }));
  await waitFor(() => expect(document.activeElement).toBe(bouton));
});

it("ouvre le formulaire en dialogue depuis le tableau de bord et protège sa fermeture", async () => {
  mocks.lister.mockResolvedValue([]);
  vi.spyOn(window, "confirm").mockReturnValue(false);
  render(<Espace vue="tableau" />);
  expect(screen.getByRole("heading", { name: /tableau de bord/i })).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Ajouter un contact" }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(screen.getByRole("dialog").classList.contains("pipeline-tableau")).toBe(true);
  fireEvent.change(screen.getByLabelText("Entreprise"), { target: { value: "Brouillon fictif" } });
  fireEvent.click(screen.getByRole("button", { name: "Annuler la saisie" }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect((screen.getByLabelText("Entreprise") as HTMLInputElement).value).toBe("Brouillon fictif");
});

it("conserve l’erreur de reprise après ouverture et fermeture du dialogue", async () => {
  localStorage.setItem("pipeline-lot1-demande-en-attente-v1", JSON.stringify({ id: "11111111-1111-4111-8111-111111111111", nom: "Contact fictif" }));
  mocks.lister.mockResolvedValue([]);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("réseau")));
  render(<Home />);
  const reprendre = await screen.findByRole("button", { name: "Reprendre la demande" });
  await waitFor(() => expect((reprendre as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(reprendre);
  await screen.findByText(/Résultat incertain/);
  await waitFor(() => expect((reprendre as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(screen.getByRole("button", { name: "Ajouter un contact" }));
  fireEvent.click(screen.getByRole("button", { name: "Annuler la saisie" }));
  expect(screen.getByText(/Résultat incertain/)).toBeTruthy();
});

it("distingue l’erreur de reprise de la validation du nom", async () => {
  localStorage.setItem("pipeline-lot1-demande-en-attente-v1", JSON.stringify({ id: "11111111-1111-4111-8111-111111111111", nom: "Contact fictif" }));
  mocks.lister.mockResolvedValue([]);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("réseau")));
  render(<Espace vue="ajouter" />);
  const reprendre = await screen.findByRole("button", { name: "Reprendre la demande" });
  await waitFor(() => expect((reprendre as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(reprendre);
  expect(await screen.findByText(/Résultat incertain/)).toBeTruthy();
  expect(screen.getByLabelText("Nom du contact").getAttribute("aria-invalid")).toBe("false");
  expect(screen.getByLabelText("Nom du contact").getAttribute("aria-describedby")).toBeNull();
});

it.each(["contacts", "suivi"] as const)("affiche l’échec d’une reprise sur %s", async vue => {
  localStorage.setItem("pipeline-lot1-demande-en-attente-v1", JSON.stringify({ id: "11111111-1111-4111-8111-111111111111", nom: "Contact fictif" }));
  mocks.lister.mockResolvedValue([]);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("réseau")));
  render(<Espace vue={vue} />);
  const reprendre = await screen.findByRole("button", { name: "Reprendre la demande" });
  await waitFor(() => expect((reprendre as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(reprendre);
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", expect.stringContaining("Résultat incertain"));
});

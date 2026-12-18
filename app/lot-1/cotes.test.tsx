// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Espace from "./espace";

const mocks = vi.hoisted(() => ({ lister: vi.fn(), lire: vi.fn(), modifier: vi.fn(), supprimer: vi.fn() }));
vi.mock("../../services/contacts-client", () => ({ listerContacts: mocks.lister }));
vi.mock("../../services/fiches-client", () => ({ lireFiche: mocks.lire, modifierFiche: mocks.modifier, supprimerFiche: mocks.supprimer }));
afterEach(async () => {
  cleanup();
  // Radix diffère la restauration du focus lors du démontage du dialogue.
  await new Promise(resolve => setTimeout(resolve, 0));
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

function ouvrir(nom: string) {
  const nav = screen.getByRole("navigation", { name: "Navigation du tableau de bord" });
  const bouton = within(nav).getByRole("button", { name: nom });
  bouton.focus();
  fireEvent.click(bouton);
  return bouton;
}

function installerFiches(nombre = 2) {
  Object.defineProperty(navigator, "locks", { configurable: true, value: { request: vi.fn() } });
  const fiches = Array.from({ length: nombre }, (_, i) => ({
    id: String(i), nom: `Fictif ${i}`, entreprise: `Société ${i}`, coordonnees: "", notes: "",
    version: 0, priorite: i === 0 ? "Haute" : "Normale", etape: i === 0 ? "Contacté" : "À contacter",
    relance: "2099-12-31",
  }));
  mocks.lister.mockImplementation(async () => fiches.map(({ id, nom }) => ({ id, nom })));
  mocks.lire.mockImplementation(async (id: string) => fiches[Number(id)]);
  mocks.modifier.mockImplementation(async (id, champs) => {
    const fiche = { ...fiches[Number(id)], ...champs, version: 1 };
    fiches[Number(id)] = fiche;
    return fiche;
  });
  return fiches;
}

it("ouvre Contacts au-dessus du tableau et rend le focus à la fermeture avec Échap", async () => {
  installerFiches();
  render(<Espace vue="tableau" />);
  const tableau = screen.getByRole("region", { name: "Mes contacts" });
  await within(tableau).findByRole("heading", { name: "Fictif 0" });
  const bouton = ouvrir("Contacts");
  const dialogue = screen.getByRole("dialog", { name: "Contacts" });
  expect(dialogue.contains(document.activeElement)).toBe(true);
  expect(document.body.contains(tableau)).toBe(true);
  expect(dialogue.contains(tableau)).toBe(false);
  fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
  await waitFor(() => expect(document.activeElement).toBe(bouton));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("filtre, conserve un brouillon à la fermeture et partage la sauvegarde avec le tableau et les relances", async () => {
  installerFiches();
  render(<Espace vue="tableau" />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  ouvrir("Contacts");
  let dialogue = within(screen.getByRole("dialog", { name: "Contacts" }));
  fireEvent.change(dialogue.getByLabelText("Filtrer par étape"), { target: { value: "Contacté" } });
  fireEvent.change(dialogue.getByLabelText("Filtrer par priorité"), { target: { value: "Haute" } });
  expect(dialogue.queryByRole("heading", { name: "Fictif 1" })).toBeNull();
  fireEvent.click(dialogue.getByRole("button", { name: /Modifier/ }));
  fireEvent.change(dialogue.getByLabelText("Entreprise"), { target: { value: "Entreprise corrigée" } });
  fireEvent.change(dialogue.getByLabelText("Prochaine relance"), { target: { value: "2099-11-05" } });
  fireEvent.click(dialogue.getByRole("button", { name: "Fermer" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  ouvrir("Relances");
  expect(within(screen.getByRole("dialog", { name: "Relances" })).queryByText("Entreprise corrigée")).toBeNull();
  fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
  ouvrir("Contacts");
  dialogue = within(screen.getByRole("dialog", { name: "Contacts" }));
  expect(dialogue.getByLabelText("Entreprise")).toHaveProperty("value", "Entreprise corrigée");
  expect(dialogue.getByLabelText("Prochaine relance")).toHaveProperty("value", "2099-11-05");
  fireEvent.click(dialogue.getByRole("button", { name: "Enregistrer" }));
  await dialogue.findByText("Entreprise corrigée");
  fireEvent.click(dialogue.getByRole("button", { name: "Fermer" }));
  expect(within(screen.getByRole("region", { name: "Mes contacts" })).getByText("Entreprise corrigée")).toBeTruthy();
  const panneau = screen.getByRole("complementary", { name: "Prochaines relances" });
  expect(within(panneau).getByText("Entreprise corrigée").closest("li")?.querySelector("time")?.dateTime).toBe("2099-11-05");
  ouvrir("Relances");
  const ligne = within(screen.getByRole("dialog", { name: "Relances" })).getByText("Entreprise corrigée").closest("li");
  expect(ligne?.querySelector("time")?.dateTime).toBe("2099-11-05");
});

it("ouvre toutes les prochaines relances depuis le panneau et ignore les dates passées", async () => {
  const fiches = installerFiches(9);
  fiches[8].relance = "2000-01-01";
  render(<Espace vue="tableau" />);
  const panneau = screen.getByRole("complementary", { name: "Prochaines relances" });
  await waitFor(() => expect(within(panneau).getAllByRole("listitem")).toHaveLength(6));
  expect(panneau.textContent).toContain("Société 0");
  expect(panneau.textContent).toContain("2 relances non affichées");
  const bouton = within(panneau).getByRole("button", { name: "Voir toutes les relances" });
  fireEvent.click(bouton);
  const dialogue = within(screen.getByRole("dialog", { name: "Relances" }));
  expect(dialogue.getAllByRole("listitem")).toHaveLength(8);
  expect(dialogue.queryByText("Fictif 8")).toBeNull();
  fireEvent.click(dialogue.getByRole("button", { name: "Fermer" }));
  await waitFor(() => expect(document.activeElement).toBe(bouton));
  expect(within(panneau).getAllByRole("listitem")).toHaveLength(6);
});

it("actualise les relances ouvertes lorsque la fiche change après la lecture de la liste", async () => {
  const fiches = installerFiches(1);
  render(<Espace vue="tableau" />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  ouvrir("Relances");
  const dialogue = within(screen.getByRole("dialog", { name: "Relances" }));
  await dialogue.findByText("Fictif 0");
  expect(mocks.lire).toHaveBeenCalledTimes(1);

  mocks.lister.mockResolvedValueOnce([{ id: "0", nom: "Fictif 0" }]);
  fiches[0] = { ...fiches[0], nom: "Fictif renommé", relance: "2099-11-03" };
  window.dispatchEvent(new Event("storage"));
  const ligne = (await dialogue.findByText("Fictif renommé")).closest("li");
  expect(ligne?.querySelector("time")?.dateTime).toBe("2099-11-03");
  expect(mocks.lire).toHaveBeenCalledTimes(2);
});

it("relit la liste depuis Relances après son échec", async () => {
  installerFiches(1);
  mocks.lister.mockRejectedValueOnce(new Error("Liste indisponible"));
  render(<Espace vue="tableau" />);
  await screen.findByText(/Impossible de charger les contacts/);
  ouvrir("Relances");
  const dialogue = within(screen.getByRole("dialog", { name: "Relances" }));
  fireEvent.click(dialogue.getByRole("button", { name: "Relire les relances" }));
  await dialogue.findByText("Fictif 0");
  expect(mocks.lister).toHaveBeenCalledTimes(2);
  expect(mocks.lire).toHaveBeenCalledTimes(1);
});

it("relit la liste pour découvrir un ajout et une suppression externes", async () => {
  const fiches = installerFiches(2);
  render(<Espace vue="tableau" />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  ouvrir("Relances");
  const relances = within(screen.getByRole("dialog", { name: "Relances" }));
  expect(relances.getByText("Fictif 0")).toBeTruthy();
  fiches.push({ ...fiches[0], id: "2", nom: "Fictif 2" });
  mocks.lister.mockResolvedValue([{ id: "1", nom: "Fictif 1" }, { id: "2", nom: "Fictif 2" }]);
  fireEvent.click(relances.getByRole("button", { name: "Relire les relances" }));
  await relances.findByText("Fictif 2");
  expect(relances.queryByText("Fictif 0")).toBeNull();
  expect(mocks.lister).toHaveBeenCalledTimes(2);
});

it("ne bloque pas sur une fiche disparue après un échec de lecture", async () => {
  installerFiches(1);
  mocks.lire.mockRejectedValue(new Error("Fiche absente"));
  render(<Espace vue="tableau" />);
  await screen.findByText(/Fictif 0 : Chargement de la fiche impossible/);
  ouvrir("Relances");
  const relances = within(screen.getByRole("dialog", { name: "Relances" }));
  mocks.lister.mockResolvedValue([]);
  fireEvent.click(relances.getByRole("button", { name: "Relire les relances" }));
  await relances.findByText("Aucune relance à venir.");
  expect(mocks.lire).toHaveBeenCalledTimes(1);
});

it("signale une fiche supprimée entre lecture de liste et lecture de détail, puis récupère", async () => {
  installerFiches(1);
  render(<Espace vue="tableau" />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  ouvrir("Relances");
  const relances = within(screen.getByRole("dialog", { name: "Relances" }));
  mocks.lire.mockRejectedValue(new Error("Fiche absente"));
  fireEvent.click(relances.getByRole("button", { name: "Relire les relances" }));
  await waitFor(() => expect(mocks.lire).toHaveBeenCalledTimes(2));
  expect(relances.getByRole("status").textContent).toMatch(/indisponibles/);
  mocks.lister.mockResolvedValue([]);
  fireEvent.click(relances.getByRole("button", { name: "Relire les relances" }));
  await relances.findByText("Aucune relance à venir.");
});

it("conserve le brouillon d’une fiche supprimée pendant l’édition", async () => {
  installerFiches(1);
  render(<Espace vue="tableau" />);
  await screen.findByRole("region", { name: "Répartition des contacts" });
  const boutonContacts = ouvrir("Contacts");
  let contacts = within(screen.getByRole("dialog", { name: "Contacts" }));
  fireEvent.click(contacts.getByRole("button", { name: "Modifier" }));
  fireEvent.change(contacts.getByLabelText("Entreprise"), { target: { value: "Brouillon à préserver" } });
  await fermer(contacts, boutonContacts);
  const boutonRelances = ouvrir("Relances");
  const relances = within(screen.getByRole("dialog", { name: "Relances" }));
  mocks.lister.mockResolvedValue([]);
  fireEvent.click(relances.getByRole("button", { name: "Relire les relances" }));
  await waitFor(() => expect(mocks.lister).toHaveBeenCalledTimes(2));
  await fermer(relances, boutonRelances);
  ouvrir("Contacts");
  contacts = within(screen.getByRole("dialog", { name: "Contacts" }));
  expect(contacts.getByLabelText("Entreprise")).toHaveProperty("value", "Brouillon à préserver");
  expect(contacts.getByText(/absente de la liste actualisée/)).toBeTruthy();
  expect(contacts.getByRole("button", { name: "Enregistrer" })).toHaveProperty("disabled", true);
});

it("relit les détails depuis Relances et conserve le brouillon de l’autre fiche", async () => {
  const fiches = installerFiches();
  mocks.lire.mockImplementation(async (id: string) => {
    if (id === "1") throw new Error("Fiche indisponible");
    return fiches[Number(id)];
  });
  render(<Espace vue="tableau" />);
  await screen.findByText(/Fictif 1 : Chargement de la fiche impossible/);
  const ouvrirContacts = ouvrir("Contacts");
  const contacts = within(screen.getByRole("dialog", { name: "Contacts" }));
  fireEvent.click(contacts.getByRole("button", { name: "Modifier" }));
  fireEvent.change(contacts.getByLabelText("Entreprise"), { target: { value: "Brouillon fictif" } });
  await fermer(contacts, ouvrirContacts);

  const ouvrirRelances = ouvrir("Relances");
  const relances = within(screen.getByRole("dialog", { name: "Relances" }));
  expect(relances.getByRole("status").textContent).toMatch(/indisponibles/);
  mocks.lire.mockImplementation(async (id: string) => fiches[Number(id)]);
  const relire = relances.getByRole("button", { name: "Relire les relances" });
  relire.focus();
  fireEvent.click(relire);
  await waitFor(() => expect(mocks.lire.mock.calls.filter(([id]) => id === "1")).toHaveLength(2));
  expect(relances.getByRole("status").textContent).toMatch(/indisponibles/);
  expect(relances.queryByText("Brouillon fictif")).toBeNull();
  expect(document.activeElement).toBe(relire);
  expect(mocks.lister).toHaveBeenCalledTimes(2);
  expect(mocks.lire.mock.calls.map(([id]) => id)).toEqual(["0", "1", "1"]);
  expect(mocks.modifier).not.toHaveBeenCalled();
  await fermer(relances, ouvrirRelances);

  ouvrir("Contacts");
  const contactsRelus = within(screen.getByRole("dialog", { name: "Contacts" }));
  expect(contactsRelus.getByLabelText("Entreprise")).toHaveProperty("value", "Brouillon fictif");
  expect(contactsRelus.getByText(/La fiche a pu changer/)).toBeTruthy();
});

async function fermer(contenu: ReturnType<typeof within>, retour: HTMLElement) {
  fireEvent.click(contenu.getByRole("button", { name: "Fermer" }));
  await waitFor(() => expect(document.activeElement === retour).toBe(true));
}

async function afficherContact(fenetre: boolean) {
  installerFiches(1);
  render(<Espace vue={fenetre ? "tableau" : "contacts"} />);
  const navigation = screen.getByRole("navigation");
  const lien = within(navigation).getAllByRole("link")[0];
  lien.focus();
  await screen.findByRole("heading", { name: "Fictif 0" });
  expect(document.activeElement === lien).toBe(true);
  if (!fenetre) return within(screen.getByRole("region", { name: "Contacts" }));
  ouvrir("Contacts");
  return within(screen.getByRole("dialog", { name: "Contacts" }));
}

function activer(bouton: HTMLElement) {
  bouton.focus();
  fireEvent.click(bouton);
}

it.each([false, true])("rend le focus à Modifier après annulation (fenêtre %s)", async fenetre => {
  const contenu = await afficherContact(fenetre);
  activer(contenu.getByRole("button", { name: "Modifier" }));
  activer(contenu.getByRole("button", { name: "Annuler" }));
  expect(document.activeElement === contenu.getByRole("button", { name: "Modifier" })).toBe(true);
});

it.each([false, true])("rend le focus à Modifier après sauvegarde (fenêtre %s)", async fenetre => {
  const contenu = await afficherContact(fenetre);
  activer(contenu.getByRole("button", { name: "Modifier" }));
  fireEvent.change(contenu.getByLabelText("Entreprise"), { target: { value: "Entreprise sauvegardée" } });
  activer(contenu.getByRole("button", { name: "Enregistrer" }));
  await contenu.findByText("Entreprise sauvegardée");
  expect(document.activeElement === contenu.getByRole("button", { name: "Modifier" })).toBe(true);
});

it.each([false, true])("rend le focus à Supprimer après annulation de la suppression (fenêtre %s)", async fenetre => {
  const contenu = await afficherContact(fenetre);
  activer(contenu.getByRole("button", { name: "Supprimer" }));
  activer(contenu.getByRole("button", { name: "Annuler" }));
  expect(document.activeElement === contenu.getByRole("button", { name: "Supprimer" })).toBe(true);
});

it.each([false, true])("rend le focus au filtre après suppression (fenêtre %s)", async fenetre => {
  const contenu = await afficherContact(fenetre);
  mocks.supprimer.mockResolvedValue(undefined);
  activer(contenu.getByRole("button", { name: "Supprimer" }));
  activer(contenu.getByRole("button", { name: "Confirmer la suppression" }));
  await contenu.findByText("Aucun contact pour le moment.");
  expect(document.activeElement === contenu.getByLabelText("Filtrer par étape")).toBe(true);
});

it("rend le focus au filtre de la fenêtre si la sauvegarde masque la fiche", async () => {
  const contenu = await afficherContact(true);
  const filtre = contenu.getByLabelText("Filtrer par étape");
  fireEvent.change(filtre, { target: { value: "Contacté" } });
  activer(contenu.getByRole("button", { name: "Modifier" }));
  const edition = within(contenu.getByRole("form", { name: "Modifier Fictif 0" }));
  fireEvent.change(edition.getByLabelText("Étape"), { target: { value: "À contacter" } });
  activer(edition.getByRole("button", { name: "Enregistrer" }));
  await contenu.findByText("Aucun contact pour ces filtres.");
  expect(document.activeElement === filtre).toBe(true);
});

it("respecte le focus déplacé pendant une sauvegarde dans Contacts", async () => {
  const contenu = await afficherContact(true);
  let terminer!: () => void;
  const modifier = mocks.modifier.getMockImplementation()!;
  mocks.modifier.mockImplementationOnce(async (id, champs) => {
    await new Promise<void>(resolve => { terminer = resolve; });
    return modifier(id, champs);
  });
  activer(contenu.getByRole("button", { name: "Modifier" }));
  fireEvent.change(contenu.getByLabelText("Entreprise"), { target: { value: "Entreprise sauvegardée" } });
  activer(contenu.getByRole("button", { name: "Enregistrer" }));
  const fermer = contenu.getByRole("button", { name: "Fermer" });
  fermer.focus();
  await act(async () => terminer());
  expect(contenu.getByText("Entreprise sauvegardée")).toBeTruthy();
  expect(document.activeElement === fermer).toBe(true);
});

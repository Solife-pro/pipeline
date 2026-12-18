import { afterEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

const h = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0, effects: [] as Array<() => void | (() => void)>, cleanups: [] as Array<() => void> }));
vi.mock("react", async original => {
  const react = await original<typeof import("react")>();
  function slot<T>(initial: () => T): [T, (value: T | ((old: T) => T)) => void] {
    const index = h.cursor++;
    if (!(index in h.slots)) h.slots[index] = initial();
    return [h.slots[index] as T, value => { h.slots[index] = typeof value === "function" ? (value as (old: T) => T)(h.slots[index] as T) : value; }];
  }
  return { ...react, useLayoutEffect: () => {}, useState: <T,>(v: T) => slot(() => v), useRef: <T,>(v: T) => slot(() => ({ current: v }))[0], useEffect: (fn: () => void | (() => void)) => { const [done, set] = slot(() => false); if (!done) { set(true); h.effects.push(fn); } } };
});
vi.mock("../../components/ui/button", () => ({ Button: "button" }));
vi.mock("../../components/ui/input", () => ({ Input: "input" }));
vi.mock("../../components/ui/select", () => ({ Select: "select" }));
vi.mock("../../components/ui/textarea", () => ({ Textarea: "textarea" }));
import { isValidElement } from "react";
import { CartePersistante } from "./carte-persistante";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { creerDepotLocal } from "../../data/contacts-factory";
import { creerDepotFichesLocal } from "../../data/fiches-sqlite";
import { creerServiceFiches } from "../../services/fiches";
import { creerHandlersFiches } from "../../services/fiches-http";

type Node = ReactElement<Record<string, unknown>>;
const initial = { id: "1", nom: "Camille", entreprise: "Exemple", coordonnees: "contact", notes: "Initial", version: 3, priorite: "Normale", etape: "", relance: "" };
const onDelete = vi.fn(), onChange = vi.fn(), onCharge = vi.fn();
function text(v: unknown): string { if (Array.isArray(v)) return v.map(text).join(""); if (isValidElement(v)) return text((v.props as { children?: unknown }).children); return typeof v === "string" || typeof v === "number" ? String(v) : ""; }
function render() {
  h.cursor = 0;
  const nodes: Node[] = [];
  function visit(v: unknown): void {
    if (Array.isArray(v)) { v.forEach(visit); return; }
    if (!isValidElement(v)) return;
    const e = v as Node;
    if (typeof e.type === "function") visit((e.type as (props: Record<string, unknown>) => unknown)(e.props));
    else { nodes.push(e); visit(e.props.children); }
  }
  visit(CartePersistante({ contact: { id: "1", nom: "Camille" }, onDelete, onChange, onCharge, filtre: "", jour: null }));
  h.effects.splice(0).forEach(fn => { const cleanup = fn(); if (cleanup) h.cleanups.push(cleanup); });
  return nodes;
}
function click(nodes: Node[], label: string) { const button = nodes.find(n => n.type === "button" && text(n) === label); expect(button).toBeDefined(); (button!.props.onClick as () => void)(); }
async function settle() { for (let i = 0; i < 8; i++) await new Promise(resolve => setTimeout(resolve, 0)); }
afterEach(() => { h.cleanups.splice(0).forEach(fn => fn()); h.slots.length = 0; h.effects.length = 0; vi.unstubAllGlobals(); vi.clearAllMocks(); });

it("réutilise la version reçue après modification pour la modification puis la suppression", async () => {
  const misesAJour = [{ ...initial, nom: "Camille 2", version: 4 }, { ...initial, nom: "Camille 3", version: 5 }];
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "PUT") return Response.json(misesAJour.shift());
    if (init?.method === "DELETE") return Response.json({ supprime: true });
    return Response.json(initial);
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("FormData", class { get(key: string) { return ({ nom: "Camille modifiée", entreprise: "Exemple", coordonnees: "contact", notes: "Saisie", priorite: "Normale", etape: "", relance: "" } as Record<string, string>)[key]; } });
  render(); await settle(); let nodes = render();
  for (let i = 0; i < 2; i++) {
    click(nodes, "Modifier"); nodes = render();
    (nodes.find(n => n.type === "form")!.props.onSubmit as (e: unknown) => void)({ preventDefault() {}, currentTarget: {} });
    await settle(); nodes = render();
  }
  click(nodes, "Supprimer"); nodes = render(); click(nodes, "Confirmer la suppression"); await settle();
  const requests = fetchMock.mock.calls.filter(([, init]) => init?.method).map(([, init]) => ({ method: init!.method, body: JSON.parse(String(init!.body)) }));
  expect(requests.map(r => [r.method, r.body.ancien.version])).toEqual([["PUT", 3], ["PUT", 4], ["DELETE", 5]]);
  expect(requests[0].body.champs.notes).toBe("Saisie");
  expect(onChange.mock.calls.map(([fiche]) => fiche.version)).toEqual([4, 5]);
  expect(onDelete).toHaveBeenCalledWith("1");
});

it("garde le formulaire ouvert lors d’un conflit de modification", async () => {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => init?.method === "PUT" ? new Response(null, { status: 409 }) : Response.json(initial));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("FormData", class { get(key: string) { return ({ nom: "Camille", entreprise: "Exemple", coordonnees: "contact", notes: "Saisie à conserver", priorite: "Normale", etape: "", relance: "" } as Record<string, string>)[key]; } });
  render(); await settle(); let nodes = render(); click(nodes, "Modifier"); nodes = render();
  (nodes.find(n => n.type === "form")!.props.onSubmit as (e: unknown) => void)({ preventDefault() {}, currentTarget: {} });
  await settle(); nodes = render();
  expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({ ancien: { version: 3 }, champs: { notes: "Saisie à conserver" } });
  expect(nodes.some(n => n.props.role === "alert" && text(n).includes("changé"))).toBe(true);
  expect(nodes.some(n => n.type === "form")).toBe(true);
  expect(onChange).not.toHaveBeenCalled();
});

it("intègre la carte aux handlers et à SQLite isolé", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pipeline-ui-version-"));
  try {
    const path = join(dir, "test.sqlite");
    await creerDepotLocal(path).ajouter("Camille", "1");
    const depot = creerDepotFichesLocal(path);
    const handlers = creerHandlersFiches(creerServiceFiches(depot));
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
      if (init?.method === "PUT") return handlers.PUT("1", new Request("http://localhost", { method: "PUT", body: init.body }));
      if (init?.method === "DELETE") return handlers.DELETE("1", new Request("http://localhost", { method: "DELETE", body: init.body }));
      return handlers.GET("1");
    });
    vi.stubGlobal("FormData", class { get(key: string) { return ({ nom: "Camille", entreprise: "Exemple", coordonnees: "contact", notes: "Intégration", priorite: "Normale", etape: "", relance: "" } as Record<string, string>)[key]; } });
    render(); await settle(); let nodes = render();
    click(nodes, "Modifier"); nodes = render();
    (nodes.find(n => n.type === "form")!.props.onSubmit as (e: unknown) => void)({ preventDefault() {}, currentTarget: {} });
    await settle(); nodes = render();
    expect(await depot.lire("1")).toMatchObject({ version: 1, notes: "Intégration" });
    click(nodes, "Supprimer"); nodes = render(); click(nodes, "Confirmer la suppression"); await settle();
    expect(await depot.lire("1")).toBeNull();
    expect(onDelete).toHaveBeenCalledWith("1");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

it("signale un conflit de suppression et conserve la fiche et sa confirmation", async () => {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => init?.method === "DELETE" ? new Response(null, { status: 409 }) : Response.json(initial));
  vi.stubGlobal("fetch", fetchMock);
  render(); await settle(); let nodes = render();
  click(nodes, "Supprimer"); nodes = render(); click(nodes, "Confirmer la suppression"); await settle(); nodes = render();
  expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body)).ancien).toEqual(initial);
  expect(nodes.some(n => n.props.role === "alert" && text(n).includes("changé"))).toBe(true);
  expect(nodes.some(n => n.type === "h3" && text(n) === "Camille")).toBe(true);
  expect(nodes.some(n => n.type === "button" && text(n) === "Confirmer la suppression")).toBe(true);
  expect(onDelete).not.toHaveBeenCalled();
});

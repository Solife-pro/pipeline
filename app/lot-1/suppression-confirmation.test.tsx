import { afterEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

// Mini-harnais de hooks : pas de DOM disponible dans les dépendances du projet.
const harness = vi.hoisted(() => ({ slots: new Map<string, unknown[]>(), cursors: new Map<string, number>(), current: "", effects: [] as Array<() => void | (() => void)>, cleanups: [] as Array<() => void> }));
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  function slot<T>(initial: () => T): [T, (value: T | ((old: T) => T)) => void] {
    const key = harness.current;
    const index = harness.cursors.get(key) ?? 0;
    harness.cursors.set(key, index + 1);
    const slots = harness.slots.get(key) ?? [];
    harness.slots.set(key, slots);
    if (!(index in slots)) slots[index] = initial();
    return [slots[index] as T, (value) => { slots[index] = typeof value === "function" ? (value as (old: T) => T)(slots[index] as T) : value; }];
  }
  return { ...react, useLayoutEffect: () => {},
    useState: <T,>(initial: T) => slot(() => initial),
    useRef: <T,>(initial: T) => slot(() => ({ current: initial }))[0],
    useCallback: <T,>(callback: T) => callback,
    useEffect: (effect: () => void | (() => void)) => { const [done, setDone] = slot(() => false); if (!done) { setDone(true); harness.effects.push(effect); } },
  };
});
vi.mock("../../components/ui/button", () => ({ Button: "button" }));
vi.mock("../../components/ui/input", () => ({ Input: "input" }));
vi.mock("../../components/ui/select", () => ({ Select: "select" }));

import { isValidElement } from "react";
import Lot1 from "./page";

type Node = ReactElement<Record<string, unknown>>;
function render() {
  harness.cursors.clear();
  const nodes: Node[] = [];
  function visit(value: unknown, path: string): void {
    if (Array.isArray(value)) { value.forEach((v, i) => visit(v, `${path}.${i}`)); return; }
    if (!isValidElement(value)) return;
    const element = value as Node;
    if (typeof element.type === "function") {
      harness.current = path;
      visit((element.type as (props: Record<string, unknown>) => unknown)(element.props), `${path}.c`);
    } else {
      nodes.push(element);
      visit(element.props.children, `${path}.children`);
    }
  }
  visit(<Lot1 />, "root");
  const effects = harness.effects.splice(0);
  effects.forEach(effect => { const cleanup = effect(); if (cleanup) harness.cleanups.push(cleanup); });
  return nodes;
}
function text(value: unknown): string {
  if (Array.isArray(value)) return value.map(text).join("");
  if (isValidElement(value)) return text((value.props as { children?: unknown }).children);
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
async function settle() { for (let i = 0; i < 10; i++) await new Promise(resolve => setTimeout(resolve, 0)); }
afterEach(() => { harness.cleanups.splice(0).forEach(cleanup => cleanup()); vi.unstubAllGlobals(); harness.slots.clear(); harness.cursors.clear(); harness.effects.length = 0; });

it("efface la confirmation nominative après suppression réussie", async () => {
  const nom = "Camille fictive";
  const id = "12345678-1234-4123-8123-123456789abc";
  let contacts: Array<{ id: string; nom: string }> = [];
  const storage = new Map<string, string>();
  vi.stubGlobal("navigator", { locks: { request: (_name: string, _options: unknown, action: () => unknown) => action() } });
  vi.stubGlobal("window", { localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value), removeItem: (key: string) => storage.delete(key) }, addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal("crypto", { randomUUID: () => id });
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/contacts" && init?.method === "POST") { contacts = [{ id, nom }]; return Response.json(contacts[0]); }
    if (url === "/api/contacts") return Response.json(contacts);
    if (init?.method === "DELETE") { contacts = []; return Response.json({ supprime: true }); }
    return Response.json({ id, nom, entreprise: "", coordonnees: "", notes: "", version: 1, etape: "", relance: "", priorite: "Normale" });
  });
  vi.stubGlobal("fetch", fetchMock);
  render(); await settle();
  let nodes = render();
  const input = nodes.find(n => n.type === "input" && n.props.id === "nom-contact")!;
  (input.props.onChange as (event: unknown) => void)({ target: { value: nom } });
  nodes = render();
  (nodes.find(n => n.type === "form")!.props.onSubmit as (event: unknown) => void)({ preventDefault() {} });
  await settle(); render(); await settle();
  nodes = render();
  expect(nodes.some(n => n.props.role === "status" && text(n).includes(nom))).toBe(true);
  const button = (label: string) => nodes.find(n => n.type === "button" && text(n) === label)!;
  expect(button("Supprimer")).toBeDefined();
  (button("Supprimer").props.onClick as () => void)();
  nodes = render();
  (button("Confirmer la suppression").props.onClick as () => void)();
  await settle();
  nodes = render();
  expect(fetchMock.mock.calls.some(([url, init]) => url.endsWith(id) && init?.method === "DELETE")).toBe(true);
  expect(nodes.some(n => n.props.role === "status" && text(n).includes(nom))).toBe(false);
  expect(nodes.some(n => text(n).includes("Aucun contact pour le moment."))).toBe(true);
  expect(nodes.some(n => text(n).includes(nom))).toBe(false);
});

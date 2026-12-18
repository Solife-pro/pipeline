import { afterEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

const h = vi.hoisted(() => ({ slots: new Map<string, unknown[]>(), cursors: new Map<string, number>(), current: "", effects: [] as Array<() => void> }));
vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  function slot<T>(initial: () => T): [T, (v: T | ((old: T) => T)) => void] {
    const key = h.current, index = h.cursors.get(key) ?? 0;
    h.cursors.set(key, index + 1);
    const slots = h.slots.get(key) ?? []; h.slots.set(key, slots);
    if (!(index in slots)) slots[index] = initial();
    return [slots[index] as T, v => { slots[index] = typeof v === "function" ? (v as (old: T) => T)(slots[index] as T) : v; }];
  }
  return { ...react, useLayoutEffect: () => {}, useState: <T,>(v: T) => slot(() => v), useRef: <T,>(v: T) => slot(() => ({ current: v }))[0], useCallback: <T,>(v: T) => v, useEffect: (fn: () => void) => { const [done, set] = slot(() => false); if (!done) { set(true); h.effects.push(fn); } } };
});
vi.mock("../../components/ui/button", () => ({ Button: "button" }));
vi.mock("../../components/ui/input", () => ({ Input: "input" }));
vi.mock("../../components/ui/select", () => ({ Select: "select" }));
import { isValidElement } from "react";
import Lot1 from "./page";
import { dateLocale } from "../../services/fiches";
type Node = ReactElement<Record<string, unknown>>;
function text(v: unknown): string { if (Array.isArray(v)) return v.map(text).join(""); if (isValidElement(v)) return text((v.props as {children?: unknown}).children); return typeof v === "string" || typeof v === "number" ? String(v) : ""; }
function render() {
  h.cursors.clear(); const nodes: Node[] = [];
  function visit(v: unknown, path: string, hidden = false): void {
    if (Array.isArray(v)) { v.forEach((x, i) => visit(x, `${path}.${i}`, hidden)); return; }
    if (!isValidElement(v)) return;
    const e = v as Node;
    if (typeof e.type === "function") { h.current = path; visit((e.type as (props: Record<string, unknown>) => unknown)(e.props), `${path}.c`, hidden); }
    else { if (!hidden && !e.props.hidden) nodes.push(e); visit(e.props.children, `${path}.children`, hidden || Boolean(e.props.hidden)); }
  }
  visit(<Lot1 />, "root"); h.effects.splice(0).forEach(fn => fn()); return nodes;
}
async function settle() { for (let i = 0; i < 10; i++) await new Promise(resolve => setTimeout(resolve, 0)); }
afterEach(() => { vi.unstubAllGlobals(); h.slots.clear(); h.cursors.clear(); h.effects.length = 0; });
it.each(["étape", "relance"])("échec de fiche en vue %s : résultat inconnu et reprise possible", async vue => {
  vi.stubGlobal("navigator", { locks: { request: () => {} } });
  vi.stubGlobal("window", { localStorage: { getItem: () => null }, addEventListener: () => {}, removeEventListener: () => {} });
  let fail = true;
  const fetchMock = vi.fn(async (url: string) => url === "/api/contacts" ? Response.json([{ id: "1", nom: "Camille fictive" }]) : fail ? new Response(null, {status: 503}) : Response.json({ id: "1", nom: "Camille fictive", entreprise: "", coordonnees: "", notes: "", version: 1, etape: "Contacté", relance: dateLocale(new Date()) }));
  vi.stubGlobal("fetch", fetchMock);
  render(); await settle(); let nodes = render(); await settle(); nodes = render();
  if (vue === "étape") (nodes.find(n => n.type === "select" && n.props.id === "filtre-etape")!.props.onChange as (e: unknown) => void)({target:{value:"Contacté"}});
  else (nodes.find(n => n.type === "button" && text(n) === "À relancer aujourd’hui")!.props.onClick as () => void)();
  nodes = render();
  expect(nodes.some(n => n.type === "article" && text(n).includes("Camille fictive"))).toBe(false);
  expect(nodes.some(n => n.props.role === "alert" && text(n).includes("impossible"))).toBe(true);
  expect(nodes.some(n => text(n).includes("Chargement de la fiche…"))).toBe(false);
  expect(nodes.some(n => text(n).includes("Aucun contact à"))).toBe(false);
  fail = false;
  const retry = nodes.find(n => n.type === "button" && text(n).includes("Réessayer"));
  expect(retry).toBeDefined(); (retry!.props.onClick as () => void)();
  await settle(); nodes = render();
  expect(nodes.some(n => n.type === "article" && text(n).includes("Camille fictive"))).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("ignore une réponse de liste ancienne arrivée après un rafraîchissement", async () => {
  vi.stubGlobal("navigator", { locks: { request: () => {} } });
  let storage: (() => void) | undefined;
  vi.stubGlobal("window", { localStorage: { getItem: () => null }, addEventListener: (_name: string, fn: () => void) => { storage = fn; }, removeEventListener: () => {} });
  let finirAncienne!: (response: Response) => void;
  const ancienne = new Promise<Response>(resolve => { finirAncienne = resolve; });
  let lectures = 0;
  vi.stubGlobal("fetch", vi.fn((url: string) => {
    if (url === "/api/contacts") return ++lectures === 1 ? ancienne : Promise.resolve(Response.json([{ id: "2", nom: "Nouveau" }]));
    return Promise.resolve(Response.json({ id: "2", nom: "Nouveau", entreprise: "", coordonnees: "", notes: "", version: 1 }));
  }));
  render();
  expect(storage).toBeDefined();
  storage!();
  await settle(); render(); await settle();
  finirAncienne(Response.json([{ id: "1", nom: "Ancien" }]));
  await settle(); const nodes = render();
  expect(nodes.some(n => n.type === "article" && text(n).includes("Nouveau"))).toBe(true);
  expect(nodes.some(n => text(n).includes("Ancien"))).toBe(false);
});
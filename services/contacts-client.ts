import type { Contact } from "./contacts";

export async function listerContacts(signal?: AbortSignal): Promise<Contact[]> {
  const response = await fetch("/api/contacts", signal ? { cache: "no-store", signal } : { cache: "no-store" });
  if (!response.ok) throw new Error("chargement impossible");
  return response.json() as Promise<Contact[]>;
}

import { creerDepotLocal } from "../data/contacts-factory";
import { creerServiceContacts } from "./contacts";

export function serviceContactsLocal() {
  const path = process.env.PIPELINE_SQLITE_PATH ?? ".local/pipeline-lot1.sqlite";
  return creerServiceContacts(creerDepotLocal(path));
}

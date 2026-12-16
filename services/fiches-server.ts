import { creerDepotFichesLocal } from "../data/fiches-sqlite";
import { creerServiceFiches } from "./fiches";
export function serviceFichesLocal() { return creerServiceFiches(creerDepotFichesLocal(process.env.PIPELINE_SQLITE_PATH ?? ".local/pipeline-lot1.sqlite")); }

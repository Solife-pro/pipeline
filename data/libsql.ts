import { randomUUID } from "node:crypto";
import { createClient, type Client, type Transaction, type Row } from "@libsql/client";
import { ConflitIdentifiant, CreationModifiee, CreationSupprimee, type ContactsRepository } from "../services/contacts";
import { ConflitFiche, type DepotFiches, type Fiche } from "../services/fiches";

// Toutes les migrations et écritures partagent un verrou de transaction d'écriture.
async function migrer(tx: Transaction) {
  await tx.execute("CREATE TABLE IF NOT EXISTS contacts_lot1 (id TEXT PRIMARY KEY, nom TEXT NOT NULL)");
  const journal = await tx.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='contacts_creations'");
  if (!journal.rows.length) {
    await tx.execute("CREATE TABLE contacts_creations (id TEXT PRIMARY KEY, statut TEXT NOT NULL CHECK(statut IN ('actif', 'modifie', 'supprime')))");
    await tx.execute("INSERT INTO contacts_creations (id, statut) SELECT id, 'actif' FROM contacts_lot1");
  } else if ((await tx.execute("PRAGMA table_info(contacts_creations)")).rows.some(c => c.name === "nom_initial")) {
    await tx.execute("ALTER TABLE contacts_creations RENAME TO contacts_creations_ancienne");
    await tx.execute("CREATE TABLE contacts_creations (id TEXT PRIMARY KEY, statut TEXT NOT NULL CHECK(statut IN ('actif', 'modifie', 'supprime')))");
    await tx.execute("INSERT INTO contacts_creations SELECT c.id, CASE WHEN f.id IS NULL THEN 'supprime' WHEN f.nom <> c.nom_initial THEN 'modifie' ELSE 'actif' END FROM contacts_creations_ancienne c LEFT JOIN contacts_lot1 f ON f.id = c.id");
    await tx.execute("DROP TABLE contacts_creations_ancienne");
  }
  await tx.execute("CREATE TRIGGER IF NOT EXISTS contacts_creation_nom_modifie AFTER UPDATE OF nom ON contacts_lot1 WHEN OLD.nom <> NEW.nom BEGIN UPDATE contacts_creations SET statut = 'modifie' WHERE id = NEW.id AND statut = 'actif'; END");
  await tx.execute("CREATE TRIGGER IF NOT EXISTS contacts_creation_supprime AFTER DELETE ON contacts_lot1 BEGIN UPDATE contacts_creations SET statut = 'supprime' WHERE id = OLD.id; END");
  if (!(await tx.execute("PRAGMA table_info(contacts_lot1)")).rows.some(c => c.name === "version")) await tx.execute("ALTER TABLE contacts_lot1 ADD COLUMN version INTEGER NOT NULL DEFAULT 0");
  await tx.execute("CREATE TABLE IF NOT EXISTS contacts_details (id TEXT PRIMARY KEY, entreprise TEXT NOT NULL DEFAULT '', coordonnees TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '')");
  const colonnes = (await tx.execute("PRAGMA table_info(contacts_details)")).rows;
  if (!colonnes.some(c => c.name === "priorite")) await tx.execute("ALTER TABLE contacts_details ADD COLUMN priorite TEXT NOT NULL DEFAULT 'Normale'");
  if (!colonnes.some(c => c.name === "etape")) await tx.execute("ALTER TABLE contacts_details ADD COLUMN etape TEXT NOT NULL DEFAULT ''");
  if (!colonnes.some(c => c.name === "relance")) await tx.execute("ALTER TABLE contacts_details ADD COLUMN relance TEXT NOT NULL DEFAULT ''");
  await tx.execute("CREATE TABLE IF NOT EXISTS contacts_creations_completes (id TEXT PRIMARY KEY)");
}

async function commencer(client: Client): Promise<Transaction> {
  // Hrana diffère BEGIN jusqu'à execute : le déclencher avec une lecture sans effet.
  // Ne jamais retenter après le début du travail métier, ni sur erreur réseau.
  for (let tentative = 0; ; tentative++) {
    let tx: Transaction | undefined;
    try {
      tx = await client.transaction("write");
      await tx.execute("SELECT 1");
      return tx;
    } catch (error) {
      if (tx) {
        try { await tx.rollback(); } catch { /* transaction déjà fermée ou résultat inconnu */ }
        tx.close();
      }
      if (!(error && typeof error === "object" && "code" in error && error.code === "SQLITE_BUSY") || tentative >= 20) throw error;
      await new Promise(resolve => setTimeout(resolve, 25));
    }
  }
}
async function transaction<T>(client: Client, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  const tx = await commencer(client);
  try { const result = await fn(tx); await tx.commit(); return result; }
  catch (error) { try { await tx.rollback(); } catch { /* transaction déjà fermée */ } throw error; }
  finally { tx.close(); }
}
const initialisations = new WeakMap<Client, Promise<void>>();
function initialiser(client: Client): Promise<void> {
  let initialisation = initialisations.get(client);
  if (!initialisation) {
    initialisation = transaction(client, migrer).catch(error => { initialisations.delete(client); throw error; });
    initialisations.set(client, initialisation);
  }
  return initialisation;
}
const selectFiche = "SELECT c.id, c.nom, c.version, COALESCE(d.entreprise, '') entreprise, COALESCE(d.coordonnees, '') coordonnees, COALESCE(d.notes, '') notes, COALESCE(d.priorite, 'Normale') priorite, COALESCE(d.etape, '') etape, COALESCE(d.relance, '') relance FROM contacts_lot1 c LEFT JOIN contacts_details d ON c.id = d.id WHERE c.id = ?";
function fiche(row: Row | undefined): Fiche | null {
  if (!row) return null;
  const { id, nom, version, entreprise, coordonnees, notes, priorite, etape, relance } = row;
  if (typeof id !== "string" || typeof nom !== "string" || typeof version !== "number" || !Number.isSafeInteger(version) || version < 0 || typeof entreprise !== "string" || typeof coordonnees !== "string" || typeof notes !== "string" || typeof priorite !== "string" || typeof etape !== "string" || typeof relance !== "string") throw new Error("Fiche invalide");
  return { id, nom, version, entreprise, coordonnees, notes, priorite, etape, relance };
}
async function lire(tx: Client | Transaction, id: string) { return fiche((await tx.execute({ sql: selectFiche, args: [id] })).rows[0]); }
function verifier(id: string, courant: Fiche | null, ancien: Fiche): asserts courant is Fiche {
  if (!courant || ancien.id !== id || courant.version !== ancien.version || courant.relance !== (ancien.relance ?? "") || courant.etape !== (ancien.etape ?? "") || courant.priorite !== (ancien.priorite ?? "Normale") || (["nom", "entreprise", "coordonnees", "notes"] as const).some(cle => courant[cle] !== ancien[cle])) throw new ConflitFiche("Fiche modifiée entre-temps");
}
export function creerDepotsLibsql(client: Client): { contacts: ContactsRepository; fiches: DepotFiches } {
  return {
    contacts: {
      async ajouter(nom, id = randomUUID(), details) { await initialiser(client); return transaction(client, async tx => {
        const creation = (await tx.execute({ sql: "SELECT statut FROM contacts_creations WHERE id = ?", args: [id] })).rows[0];
        if (creation) {
          if (creation.statut === "supprime") throw new CreationSupprimee();
          if (creation.statut === "modifie") throw new CreationModifiee();
          if (creation.statut !== "actif") throw new Error("État de création invalide");
          const actuel = await lire(tx, id);
          if (!actuel) throw new CreationSupprimee();
          if (actuel.nom !== nom) throw new ConflitIdentifiant();
          const complete = (await tx.execute({ sql: "SELECT id FROM contacts_creations_completes WHERE id = ?", args: [id] })).rows.length > 0;
          if (complete !== Boolean(details)) throw new ConflitIdentifiant();
          if (details) {
            if (actuel.version !== 0) throw new CreationModifiee();
            if (Object.entries(details).some(([cle, valeur]) => actuel[cle as keyof Fiche] !== valeur)) throw new ConflitIdentifiant();
          }
        } else {
          await tx.execute({ sql: "INSERT INTO contacts_creations (id, statut) VALUES (?, 'actif')", args: [id] });
          await tx.execute({ sql: "INSERT INTO contacts_lot1 (id, nom) VALUES (?, ?)", args: [id, nom] });
          if (details) {
            await tx.execute({ sql: "INSERT INTO contacts_details (id, entreprise, coordonnees, notes, priorite, etape, relance) VALUES (?, ?, ?, ?, ?, ?, ?)", args: [id, details.entreprise, details.coordonnees, details.notes, details.priorite, details.etape, details.relance] });
            await tx.execute({ sql: "INSERT INTO contacts_creations_completes (id) VALUES (?)", args: [id] });
          }
        }
        return { id, nom };
      }); },
      async lister() { await initialiser(client); return (await client.execute("SELECT id, nom FROM contacts_lot1 ORDER BY rowid")).rows.map(row => {
        if (typeof row.id !== "string" || typeof row.nom !== "string") throw new Error("Données de contact invalides");
        return { id: row.id, nom: row.nom };
      }); },
    },
    fiches: {
      lire: async id => { await initialiser(client); return lire(client, id); },
      supprimer: async (id, ancien) => { await initialiser(client); return transaction(client, async tx => {
        const courant = await lire(tx, id); verifier(id, courant, ancien);
        await tx.execute({ sql: "DELETE FROM contacts_details WHERE id = ?", args: [id] });
        await tx.execute({ sql: "DELETE FROM contacts_lot1 WHERE id = ?", args: [id] });
      }); },
      modifier: async (id, champs, ancien) => { await initialiser(client); return transaction(client, async tx => {
        const courant = await lire(tx, id); verifier(id, courant, ancien);
        if (courant.version === Number.MAX_SAFE_INTEGER) throw new Error("Version maximale atteinte");
        const change = await tx.execute({ sql: "UPDATE contacts_lot1 SET nom = ?, version = version + 1 WHERE id = ? AND version = ?", args: [champs.nom, id, courant.version] });
        if (change.rowsAffected !== 1) throw new Error("Contact introuvable");
        await tx.execute({ sql: "INSERT INTO contacts_details (id, entreprise, coordonnees, notes, priorite, etape, relance) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET entreprise=excluded.entreprise, coordonnees=excluded.coordonnees, notes=excluded.notes, priorite=excluded.priorite, etape=excluded.etape, relance=excluded.relance", args: [id, champs.entreprise, champs.coordonnees, champs.notes, champs.priorite ?? courant.priorite ?? "Normale", champs.etape ?? courant.etape ?? "", champs.relance ?? courant.relance ?? ""] });
        const resultat = await lire(tx, id); if (!resultat) throw new Error("Contact introuvable"); return resultat;
      }); },
    },
  };
}

let cache: { url: string; token: string; client: Client } | undefined;
export function depotsDistants(): ReturnType<typeof creerDepotsLibsql> | null {
  const url = process.env.TURSO_DATABASE_URL;
  const token = process.env.TURSO_AUTH_TOKEN;
  if (!url && !token) return null;
  let valide = false;
  if (url && token) {
    try {
      const parsed = new URL(url);
      valide = parsed.protocol === "libsql:" && url.startsWith("libsql://") && Boolean(parsed.hostname) && !parsed.username && !parsed.password && !parsed.hash && (parsed.search === "" || parsed.search === "?tls=1");
    } catch { /* configuration invalide */ }
  }
  if (!valide || !url || !token) throw Object.assign(new Error("Configuration Turso invalide : URL libsql TLS et TURSO_AUTH_TOKEN requis"), { code: "CONFIGURATION_TURSO_INVALIDE" });
  if (!cache || cache.url !== url || cache.token !== token) {
    const client = createClient({ url, authToken: token });
    const ancien = cache;
    cache = { url, token, client };
    ancien?.client.close();
  }
  return creerDepotsLibsql(cache.client);
}

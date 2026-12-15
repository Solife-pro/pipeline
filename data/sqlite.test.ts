import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "./sqlite";

const temporaryDirs: string[] = [];
afterEach(() => {
  for (const dir of temporaryDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("accès SQLite", () => {
  it("conserve des données après fermeture et réouverture", () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-sqlite-"));
    temporaryDirs.push(dir);
    const path = join(dir, "test.sqlite");
    const db = openDatabase(path);
    db.exec("CREATE TABLE verification (valeur TEXT NOT NULL)");
    db.prepare("INSERT INTO verification (valeur) VALUES (?)").run("test");
    db.close();
    const reopened = openDatabase(path);
    try {
      expect(reopened.prepare("SELECT valeur FROM verification").get()).toEqual({ valeur: "test" });
    } finally {
      reopened.close();
    }
  });
});

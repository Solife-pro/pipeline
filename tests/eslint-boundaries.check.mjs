import assert from "node:assert/strict";
import { ESLint } from "eslint";

const eslint = new ESLint();
const cases = [
  ["app/page.tsx", 'import { db } from "@/data/sqlite";', true],
  ["app/nested/page.tsx", 'export { db } from "../../data/sqlite";', true],
  ["components/card.tsx", 'const db = require("../data/sqlite");', true],
  ["components/card.tsx", 'const db = import("@/data/sqlite");', true],
  ["app/page.tsx", 'import { DatabaseSync } from "node:sqlite";', true],
  ["services/example.ts", 'import { DatabaseSync } from "node:sqlite";', true],
  ["services/example.ts", 'const db = require("node:sqlite");', true],
  ["data/sqlite.ts", 'import { DatabaseSync } from "node:sqlite";', false],
  ["services/example.ts", 'import { db } from "@/data/sqlite";', false],
  ["app/page.tsx", 'import { example } from "@/services/exemple";', false],
  ["app/page.tsx", 'import type { Contact } from "@/data/types";', false],
  ["app/page.tsx", 'export type { Contact } from "@/data/types";', false],
  ["app/page.test.tsx", 'import { db } from "@/data/sqlite";', false],
  ["components/data-view.tsx", 'import { x } from "./data-helper";', false],
  ["app/lot-1/carte-persistante.tsx", 'fetch("/api/contacts/1");', true],
  ["app/lot-1/page.tsx", 'fetch("/api/contacts");', true],
  ["app/lot-1/page.tsx", 'window.fetch("/api/contacts");', true],
  ["app/lot-1/page.tsx", 'import { listerContacts } from "@/services/contacts-client";', false],
  ["app/lot-1/carte-persistante.tsx", 'globalThis.fetch("/api/contacts/1");', true],
  ["app/lot-1/carte-persistante.tsx", 'import { lireFiche } from "@/services/fiches-client";', false],
  ["services/fiches-client.ts", 'fetch("/api/contacts/1");', false],
];
for (const [filePath, code, blocked] of cases) {
  const [result] = await eslint.lintText(code, { filePath });
  const messages = result.messages.filter((message) => message.ruleId === "boundaries/layer-imports");
  assert.equal(messages.length > 0, blocked, `${filePath}: ${code}\n${JSON.stringify(result.messages)}`);
}
console.log(`Boundary checks passed: ${cases.length}`);

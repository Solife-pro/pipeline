import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));

// Check literal imports rather than matching words such as "data" in filenames.
const layerImports = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      data: "La présentation doit accéder aux données par un service, pas directement.",
      sqlite: "Seule la couche data peut importer le client SQLite.",
      httpCarte: "La page et la carte doivent déléguer les appels HTTP à un service client.",
    },
  },
  create(context) {
    const filename = context.filename;
    const isPresentation = ["app", "components"].some((dir) =>
      filename.startsWith(`${path.join(root, dir)}${path.sep}`),
    );
    function check(node, source) {
      if (typeof source !== "string") return;
      if (source === "node:sqlite") {
        context.report({ node, messageId: "sqlite" });
        return;
      }
      if (!isPresentation) return;
      const target = source.startsWith("@/")
        ? path.resolve(root, source.slice(2))
        : source.startsWith(".")
          ? path.resolve(path.dirname(filename), source)
          : null;
      const data = path.join(root, "data");
      if (target === data || target?.startsWith(`${data}${path.sep}`)) {
        context.report({ node, messageId: "data" });
      }
    }
    return {
      ImportDeclaration(node) {
        if (node.importKind === "type" || (node.specifiers.length > 0 && node.specifiers.every((s) => s.importKind === "type"))) return;
        check(node, node.source.value);
      },
      ExportNamedDeclaration(node) {
        if (!node.source || node.exportKind === "type" || (node.specifiers.length > 0 && node.specifiers.every((s) => s.exportKind === "type"))) return;
        check(node, node.source.value);
      },
      ExportAllDeclaration(node) {
        if (node.exportKind !== "type") check(node, node.source.value);
      },
      ImportExpression(node) {
        check(node, node.source.value);
      },
      CallExpression(node) {
        if (["app/lot-1/carte-persistante.tsx", "app/lot-1/page.tsx", "app/lot-1/espace.tsx"].some(file => filename === path.join(root, file)) && ((node.callee.type === "Identifier" && node.callee.name === "fetch") || (node.callee.type === "MemberExpression" && !node.callee.computed && node.callee.object.type === "Identifier" && ["window", "globalThis"].includes(node.callee.object.name) && node.callee.property.name === "fetch"))) {
          context.report({ node, messageId: "httpCarte" });
        }
        if (node.callee.type === "Identifier" && node.callee.name === "require" && node.arguments.length === 1) {
          check(node, node.arguments[0].value);
        }
      },
    };
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["{app,components,services}/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    ignores: ["**/*.{test,spec}.{js,jsx,mjs,cjs,ts,tsx,mts,cts}", "**/{__tests__,__fixtures__,fixtures}/**"],
    plugins: { boundaries: { rules: { "layer-imports": layerImports } } },
    rules: { "boundaries/layer-imports": "error" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;

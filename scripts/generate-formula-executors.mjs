import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { listFormulaCatalog } from "@thezelijah/quanti-fi/catalog";

const OUTPUT = resolve("src/adapters/quanti-fi/generated-executors.ts");
const COVERAGE_OUTPUT = resolve("docs/FORMULA_EXECUTION_COVERAGE.md");
const SAFE_IMPORT_PATH = /^@thezelijah\/quanti-fi(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/;
const SAFE_IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const COMPATIBLE_OPERATIONS = new Set(["direct", "adapter-required"]);
const SUPPORTED_WIRE_TYPES = new Set(["string", "number", "boolean", "null", "object", "array", "union"]);
const DECIMAL_TYPE_NAMES = new Set(["DecimalInput", "Decimal", "QuantiFiDecimal", "QuantiFiDecimalInstance"]);

/**
 * The SDK's DecimalInput aliases Decimal.Value
 * (string | number | bigint | Decimal). The SDK catalogue tags bigint and
 * Decimal as strings, so the four branches contain multiple string wire types.
 * At the MCP boundary we deliberately accept only decimal strings: QuantiFi's
 * adapter hydrates the value and rejects lossy JSON numbers and unsupported bigint inputs.
 */
function isDecimalWireType(type) {
  if (type === null || typeof type !== "object") return false;
  if (
    type.wireType === "string" &&
    (type.format === "decimal-string" || DECIMAL_TYPE_NAMES.has(type.typeName))
  ) return true;
  if (type.wireType !== "union" || !Array.isArray(type.alternatives)) return false;
  if (type.alternatives.length !== 4) return false;

  const alternatives = type.alternatives;
  const exact = (predicate) => alternatives.filter(predicate).length === 1;
  return exact((item) => (
    item.wireType === "string" &&
    item.format === undefined &&
    item.mcpSerializable === true
  )) &&
  exact((item) => (
    item.wireType === "number" &&
    item.mcpSerializable === true
  )) &&
  exact((item) => (
    item.wireType === "string" &&
    item.format === "bigint-string" &&
    item.mcpSerializable === true
  )) &&
  (
    exact((item) => (
      item.typeName === "Decimal" &&
      item.wireType === "string" &&
      item.format === "decimal-string" &&
      item.mcpSerializable === true
    )) ||
    exact((item) => (
      item.typeName === "Decimal" &&
      item.wireType === "object" &&
      item.mcpSerializable === false
    ))
  );
}

function supportsWireType(type, depth = 0) {
  if (isDecimalWireType(type)) return true;
  if (depth > 32 || type === null || typeof type !== "object") return false;
  if (!SUPPORTED_WIRE_TYPES.has(type.wireType) || type.typeName === "tuple-item") return false;
  if (type.format !== undefined && !new Set([
    "decimal-string", "money", "bigint-string", "iso-date", "iso-datetime",
    "string-enum", "number-enum",
  ]).has(type.format)) return false;

  switch (type.wireType) {
    case "string":
    case "number":
    case "boolean":
    case "null":
      return type.mcpSerializable === true;
    case "array":
      if (/^\s*(?:readonly\s+)?\[/.test(type.typeName)) return false;
      return type.items !== undefined && supportsWireType(type.items, depth + 1);
    case "union": {
      if (!Array.isArray(type.alternatives) || type.alternatives.length === 0) return false;
      const alternativeWireTypes = type.alternatives.map((item) => item.wireType);
      if (new Set(alternativeWireTypes).size !== alternativeWireTypes.length) return false;
      return type.alternatives.every((item) => supportsWireType(item, depth + 1));
    }
    case "object": {
      if (type.items !== undefined && !supportsWireType(type.items, depth + 1)) return false;
      const properties = type.properties ?? [];
      if (properties.length === 0 && type.items === undefined) return type.mcpSerializable === true;
      return properties.every((property) =>
        typeof property.name === "string" &&
        property.name.length > 0 &&
        property.name.length <= 256 &&
        !["__proto__", "prototype", "constructor"].includes(property.name) &&
        supportsWireType(property.type, depth + 1)
      );
    }
    default:
      return false;
  }
}

function isEligible(operation) {
  return COMPATIBLE_OPERATIONS.has(operation.mcpCompatibility) &&
    operation.mapping !== "unresolved" &&
    (operation.publicApi.memberKind === "function" || operation.publicApi.memberKind === "static-method") &&
    SAFE_IMPORT_PATH.test(operation.publicApi.importPath) &&
    SAFE_IDENTIFIER.test(operation.publicApi.exportName) &&
    SAFE_IDENTIFIER.test(operation.publicApi.memberName) &&
    operation.parameters.every((parameter) =>
      SAFE_IDENTIFIER.test(parameter.name) && parameter.name !== "this" && supportsWireType(parameter.type)
    ) &&
    operation.returns.typeName !== "void" &&
    supportsWireType(operation.returns);
}

function emitOperation(operation, index) {
  const alias = "__quantiFiApi" + index;
  const api = operation.publicApi;
  const parameters = JSON.stringify(operation.parameters);
  const publicApi = JSON.stringify({
    importPath: api.importPath,
    exportName: api.exportName,
    memberName: api.memberName,
    memberKind: api.memberKind,
  });
  const call = api.memberKind === "function"
    ? alias + "(...(arguments_ as unknown as Parameters<typeof " + alias + ">))"
    : alias + "." + api.memberName + "(...(arguments_ as unknown as Parameters<typeof " + alias + "." + api.memberName + ">))";
  const importLine = api.memberKind === "function"
    ? "import { " + api.exportName + " as " + alias + " } from " + JSON.stringify(api.importPath) + ";"
    : "import { " + api.exportName + " as " + alias + " } from " + JSON.stringify(api.importPath) + ";";
  const entry = [
    "  createCatalogOperationExecutor({",
    "    formulaId: " + JSON.stringify(operation.formulaId) + ",",
    "    operationId: " + JSON.stringify(operation.operationId) + ",",
    "    operationName: " + JSON.stringify(operation.name) + ",",
    "    publicApi: " + publicApi + ",",
    "    parameters: " + parameters + " as const,",
    "    validationStatus: " + JSON.stringify(operation.validationStatus) + ",",
    "    invoke: (arguments_) => " + call + ",",
    "  })",
  ].join("\n");
  return { importLine, entry };
}

function coverageMarkdown(formulas, eligible, skipped) {
  const totalImplemented = formulas.reduce((count, formula) => count + formula.operations.length, 0);
  const byReason = new Map();
  for (const item of skipped) byReason.set(item.reason, (byReason.get(item.reason) ?? 0) + 1);
  const rows = [...byReason.entries()].sort(([left], [right]) => left.localeCompare(right))
    .map(([reason, count]) => "| " + reason + " | " + count + " |").join("\n");
  const domains = [...new Set(formulas.map((formula) => formula.domainId))].sort();
  const domainRows = domains.map((domainId) => {
    const domainFormulas = formulas.filter((formula) => formula.domainId === domainId);
    const operations = domainFormulas.flatMap((formula) => formula.operations);
    const executable = operations.filter(isEligible).length;
    return "| " + domainId + " | " + domainFormulas.length + " | " + executable + " | " + (operations.length - executable) + " |";
  }).join("\n");

  return [
    "# Generated QuantiFi MCP execution coverage",
    "",
    "This report is generated from the installed QuantiFi SDK formula catalogue by the generate:executors npm script. Do not edit it manually.",
    "",
    "- Implemented formula descriptors inspected: **" + formulas.length + "**",
    "- SDK operation descriptors inspected: **" + totalImplemented + "**",
    "- Statically generated executable operations: **" + eligible.length + "**",
    "- Excluded operations: **" + skipped.length + "**",
    "",
    "Only operations with a public function/static method, a resolvable formula mapping, an allowed public package import path, and losslessly serializable input and return types are generated. Every generated call uses a compile-time static import and direct function/method invocation. Catalogue strings are never used for runtime property lookup, dynamic imports, or evaluation.",
    "",
    "## Coverage by domain",
    "",
    "| Domain | Implemented formula IDs | Executable operations | Excluded operations |",
    "|---|---:|---:|---:|",
    domainRows,
    "",
    "## Exclusion reasons",
    "",
    "| Reason | Operations |",
    "|---|---:|",
    rows || "| None | 0 |",
    "",
    "Excluded or planned/deferred operations remain discoverable through the catalogue when implemented, but are not exposed as callable calculations until they have a safe explicit binding and complete lossless wire adapters. A generated operation is not a claim of independent financial, accounting, or scientific validation; pending validation is disclosed in each calculation result.",
    "",
  ].join("\n");
}

async function main() {
  const formulas = listFormulaCatalog({ implementationStatus: "implemented" });
  const eligible = [];
  const skipped = [];

  for (const formula of formulas) {
    for (const operation of formula.operations) {
      if (isEligible(operation)) {
        eligible.push({ ...operation, formulaId: formula.id, validationStatus: formula.validationStatus });
      } else {
        const api = operation.publicApi;
        let reason = "unsupported operation contract";
        if (!COMPATIBLE_OPERATIONS.has(operation.mcpCompatibility)) reason = "catalogue compatibility is not executable";
        else if (operation.mapping === "unresolved") reason = "formula-to-operation mapping is unresolved";
        else if (api.memberKind !== "function" && api.memberKind !== "static-method") reason = "operation is not a public function or static method";
        else if (!SAFE_IMPORT_PATH.test(api.importPath)) reason = "public import path is not an allowed QuantiFi package subpath";
        else if (!SAFE_IDENTIFIER.test(api.exportName) || !SAFE_IDENTIFIER.test(api.memberName)) reason = "public API member is not a supported identifier";
        else if (!operation.parameters.every((parameter) => SAFE_IDENTIFIER.test(parameter.name) && parameter.name !== "this")) reason = "one or more input names cannot be represented safely";
        else if (!operation.parameters.every((parameter) => supportsWireType(parameter.type))) reason = "one or more input parameters lack an accepted lossless wire contract";
        else if (operation.returns.typeName === "void") reason = "void-returning SDK operations are not calculation results";
        else if (!supportsWireType(operation.returns)) reason = "return type lacks an accepted lossless wire contract";
        skipped.push({ operation, reason });
      }
    }
  }

  const generated = eligible.map(emitOperation);
  const imports = [...new Set(generated.map((item) => item.importLine))].sort();
  const source = [
    "/* eslint-disable */",
    "/**",
    " * GENERATED FILE. Run npm run generate:executors.",
    " * This is a compile-time static allowlist, not runtime catalogue dispatch.",
    " */",
    'import { createCatalogOperationExecutor } from "../../application/execution/catalog-operation-executor.js";',
    'import type { RegisteredFormulaExecutor } from "../../registry/executor-registry.js";',
    imports.join("\n"),
    "",
    "export const GENERATED_FORMULA_EXECUTORS: readonly RegisteredFormulaExecutor[] = Object.freeze([",
    generated.map((item) => item.entry).join(",\n"),
    "]);",
    "",
  ].join("\n");

  await mkdir(dirname(OUTPUT), { recursive: true });
  await mkdir(dirname(COVERAGE_OUTPUT), { recursive: true });
  await writeFile(OUTPUT, source, "utf8");
  await writeFile(COVERAGE_OUTPUT, coverageMarkdown(formulas, eligible, skipped), "utf8");
  process.stdout.write("Generated " + eligible.length + " QuantiFi SDK operations from " + formulas.length + " implemented formulas; excluded " + skipped.length + " operations.\n");
}

main().catch((error) => {
  process.stderr.write("Could not generate the QuantiFi MCP static executor registry.\n");
  if (process.env.NODE_ENV !== "production") {
    process.stderr.write(error instanceof Error ? error.message + "\n" : String(error) + "\n");
  }
  process.exitCode = 1;
});

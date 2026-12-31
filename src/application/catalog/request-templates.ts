import type {
  CatalogFormulaDescriptor,
  CatalogOperationDescriptor,
  CatalogTypeDescriptor,
} from "./catalog-port.js";

/** One copyable request shape for a catalogue-described SDK operation. */
export interface FormulaRequestTemplate {
  readonly operationId: string;
  readonly operationName: string;
  readonly requestTemplate: {
    readonly formulaId: string;
    readonly operationId: string;
    readonly inputs: Readonly<Record<string, unknown>>;
  };
}

/**
 * Builds parameter-name-preserving request templates from the upstream descriptor.
 * Values are illustrative and must be replaced with caller-supplied inputs.
 */
export function createFormulaRequestTemplates(
  formula: CatalogFormulaDescriptor,
): readonly FormulaRequestTemplate[] {
  const executableCandidates = formula.operations.filter((operation) => (
    (operation.mcpCompatibility === "direct" || operation.mcpCompatibility === "adapter-required") &&
    operation.mapping !== "unresolved" &&
    (operation.publicApi.memberKind === "function" || operation.publicApi.memberKind === "static-method")
  ));
  return Object.freeze(executableCandidates.map((operation) => (
    createOperationRequestTemplate(formula.id, operation)
  )));
}

function createOperationRequestTemplate(
  formulaId: string,
  operation: CatalogOperationDescriptor,
): FormulaRequestTemplate {
  const inputs: Record<string, unknown> = {};

  for (const parameter of operation.parameters) {
    if (parameter.optional && !parameter.rest) continue;
    inputs[parameter.name] = parameter.rest
      ? []
      : createValueTemplate(parameter.type, parameter.name);
  }

  return Object.freeze({
    operationId: operation.operationId,
    operationName: operation.name,
    requestTemplate: Object.freeze({
      formulaId,
      operationId: operation.operationId,
      inputs: Object.freeze(inputs),
    }),
  });
}

function createValueTemplate(
  descriptor: CatalogTypeDescriptor,
  fieldName: string,
): unknown {
  if (descriptor.format === "money" || descriptor.typeName === "MajikMoney") {
    return Object.freeze({
      __type: "MajikMoney",
      amount: "10000",
      currency: "PHP",
    });
  }

  if (descriptor.format === "decimal-string") {
    return /margin|ratio|rate|percentage|share/i.test(fieldName) ? "0.8" : "1";
  }
  if (descriptor.format === "bigint-string") return "1";
  if (descriptor.format === "iso-date") return "2026-01-01";
  if (descriptor.format === "iso-datetime") return "2026-01-01T00:00:00.000Z";
  if (descriptor.format === "string-enum") return descriptor.enumValues?.find(
    (value): value is string => typeof value === "string",
  ) ?? "<string-enum>";
  if (descriptor.format === "number-enum") return descriptor.enumValues?.find(
    (value): value is number => typeof value === "number",
  ) ?? 1;

  switch (descriptor.wireType) {
    case "string":
      return "<string>";
    case "number":
      return 1;
    case "boolean":
      return false;
    case "null":
      return null;
    case "array":
      return [];
    case "object": {
      const values: Record<string, unknown> = {};
      for (const property of descriptor.properties ?? []) {
        if (!property.optional) {
          values[property.name] = createValueTemplate(property.type, property.name);
        }
      }
      return Object.freeze(values);
    }
    case "union": {
      const alternative = descriptor.alternatives?.find((item) => item.mcpSerializable);
      return alternative === undefined
        ? "<replace-with-supported-value>"
        : createValueTemplate(alternative, fieldName);
    }
    default:
      return "<replace-with-supported-value>";
  }
}

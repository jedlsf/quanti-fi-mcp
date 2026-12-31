import {
  deserializeBigInt,
} from "../../adapters/serialization/index.js";
import { deserializeMajikMoney } from "../../adapters/money/index.js";
import {
  deserializeDateOnly,
  deserializeIsoDateTime,
  deserializeQuantity,
  deserializeQuantiFiDecimal,
  deserializeUnitDefinition,
} from "../../adapters/quanti-fi/values.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import type {
  CatalogParameterDescriptor,
  CatalogTypeDescriptor,
  CatalogValidationStatus,
} from "../catalog/catalog-port.js";
import {
  createRegisteredFormulaExecutor,
  type FormulaExecutorPublicApi,
  type RegisteredFormulaExecutor,
} from "../../registry/executor-registry.js";

const PENDING_VALIDATION_RATIONALE =
  "The SDK marks this formula implemented and exposes an exact public operation. MCP verifies the static binding, parameter contract, lossless wire adapters, bounded worker execution, and discloses that independent formula validation remains pending; this is not an independent validation claim.";

const INPUT_LIMITS = Object.freeze({
  maximumDepth: 32,
  maximumNodes: 10_000,
  maximumCollectionLength: 1_000,
  maximumStringLength: 65_536,
});

const DECIMAL_TYPE_NAMES = new Set(["DecimalInput", "Decimal", "QuantiFiDecimal", "QuantiFiDecimalInstance"]);

/**
 * Identifies the Decimal.js / QuantiFi Decimal contracts emitted by the SDK catalogue.
 * Decimal.Value is string | number | bigint | Decimal. The catalogue may represent
 * the Decimal branch as a tagged decimal string or as an opaque class descriptor;
 * bigint is a tagged string as well. The MCP boundary accepts decimal strings only.
 */
export function isDecimalWireType(descriptor: CatalogTypeDescriptor): boolean {
  if (
    descriptor.wireType === "string" &&
    (descriptor.format === "decimal-string" || DECIMAL_TYPE_NAMES.has(descriptor.typeName))
  ) return true;
  if (
    descriptor.wireType !== "union" ||
    descriptor.alternatives === undefined ||
    descriptor.alternatives.length !== 4
  ) return false;

  const alternatives = descriptor.alternatives;
  const exact = (predicate: (alternative: CatalogTypeDescriptor) => boolean): boolean => (
    alternatives.filter(predicate).length === 1
  );
  return exact((alternative) => (
    alternative.wireType === "string" &&
    alternative.format === undefined &&
    alternative.mcpSerializable
  )) &&
  exact((alternative) => (
    alternative.wireType === "number" &&
    alternative.mcpSerializable
  )) &&
  exact((alternative) => (
    alternative.wireType === "string" &&
    alternative.format === "bigint-string" &&
    alternative.mcpSerializable
  )) &&
  (
    exact((alternative) => (
      alternative.typeName === "Decimal" &&
      alternative.wireType === "string" &&
      alternative.format === "decimal-string" &&
      alternative.mcpSerializable
    )) ||
    exact((alternative) => (
      alternative.typeName === "Decimal" &&
      alternative.wireType === "object" &&
      !alternative.mcpSerializable
    ))
  );
}

/**
 * Checks whether an SDK wire descriptor is supported by the lossless MCP adapters.
 * Decimal.Value is accepted through its decimal-string adapter even though the
 * compiler catalogue retains its original four-way union metadata.
 * @param descriptor Catalogue type descriptor to inspect.
 * @param depth Current recursive depth, used to bound metadata traversal.
 * @returns True when every branch has a reviewed wire representation.
 */
export function isSupportedCatalogWireType(
  descriptor: CatalogTypeDescriptor,
  depth = 0,
): boolean {
  if (isDecimalWireType(descriptor)) return true;
  if (depth > 32) return false;

  switch (descriptor.wireType) {
    case "string":
    case "number":
    case "boolean":
    case "null":
      return descriptor.mcpSerializable;
    case "array":
      return descriptor.items !== undefined &&
        isSupportedCatalogWireType(descriptor.items, depth + 1);
    case "object": {
      if (descriptor.items !== undefined &&
          !isSupportedCatalogWireType(descriptor.items, depth + 1)) return false;
      const properties = descriptor.properties ?? [];
      if (properties.length === 0 && descriptor.items === undefined) {
        return descriptor.mcpSerializable;
      }
      return properties.every((property) =>
        isSupportedCatalogWireType(property.type, depth + 1)
      );
    }
    case "union":
      return descriptor.alternatives !== undefined &&
        descriptor.alternatives.length > 0 &&
        new Set(descriptor.alternatives.map((item) => item.wireType)).size === descriptor.alternatives.length &&
        descriptor.alternatives.every((alternative) =>
          isSupportedCatalogWireType(alternative, depth + 1)
        );
    default:
      return false;
  }
}

interface InputTraversalState {
  nodes: number;
}

/** Inputs for one statically generated SDK operation binding. */
export interface CatalogOperationExecutorOptions {
  /** Stable formula ID from the upstream formula catalogue. */
  readonly formulaId: string;
  /** Stable operation ID selected from the upstream formula descriptor. */
  readonly operationId: string;
  /** Display name copied from the upstream operation descriptor. */
  readonly operationName: string;
  /** Static import identity emitted by the build-time generator. */
  readonly publicApi: FormulaExecutorPublicApi;
  /** Ordered input parameter contracts copied from the upstream catalogue. */
  readonly parameters: readonly CatalogParameterDescriptor[];
  /** Validation state inherited from the owning formula descriptor. */
  readonly validationStatus: CatalogValidationStatus;
  /** Statically written SDK call. No caller-controlled property or module lookup is performed. */
  readonly invoke: (arguments_: readonly unknown[]) => unknown | Promise<unknown>;
}

/**
 * Builds a typed-at-generation-time executor around one statically imported SDK operation.
 * The catalogue supplies only the input wire contract; invoke is emitted as a direct
 * source-level function or static-method call by the generator.
 * @param options Generated SDK operation identity, parameter contract, and direct invocation.
 * @returns Registered operation with a strict lossless input adapter.
 * @throws QuantiFiMcpError When wire input does not match the generated contract.
 */
export function createCatalogOperationExecutor(
  options: CatalogOperationExecutorOptions,
): RegisteredFormulaExecutor {
  const parameterNames = options.parameters.map((parameter) => parameter.name);
  return createRegisteredFormulaExecutor<readonly unknown[], unknown>({
    formulaId: options.formulaId,
    operationId: options.operationId,
    operationName: options.operationName,
    publicApi: options.publicApi,
    inputParameterNames: parameterNames,
    validationPolicy: options.validationStatus === "pending" ? "allow-pending" : "validated-only",
    ...(options.validationStatus === "pending"
      ? { pendingValidationRationale: PENDING_VALIDATION_RATIONALE }
      : {}),
    parseInput: (value) => deserializeCatalogArguments(options.parameters, value),
    execute: (arguments_) => options.invoke(arguments_),
  });
}

/**
 * Converts a JSON object keyed by SDK parameter names into ordered SDK arguments.
 * @param parameters Ordered compiler-derived parameter contracts from the SDK catalogue.
 * @param value Untrusted JSON object received from the MCP client.
 * @returns Frozen positional argument array hydrated into supported SDK runtime values.
 * @throws QuantiFiMcpError When the input is malformed, lossy, or outside configured bounds.
 */
export function deserializeCatalogArguments(
  parameters: readonly CatalogParameterDescriptor[],
  value: unknown,
): readonly unknown[] {
  const source = readPlainRecord(value, "Calculation inputs must be a plain JSON object.");
  const expectedNames = new Set(parameters.map((parameter) => parameter.name));

  for (const key of Object.keys(source)) {
    if (!expectedNames.has(key)) {
      throw invalidArgument("Calculation inputs contain an unknown parameter.");
    }
  }

  const state: InputTraversalState = { nodes: 0 };
  const arguments_: unknown[] = [];

  for (let index = 0; index < parameters.length; index += 1) {
    const parameter = parameters[index];
    if (parameter === undefined) throw invalidArgument("The operation parameter contract is invalid.");

    if (!Object.hasOwn(source, parameter.name)) {
      if (parameter.rest) continue;
      if (!parameter.optional) {
        throw invalidArgument("A required calculation parameter is missing.");
      }
      arguments_.push(undefined);
      continue;
    }

    const wireValue = readDataProperty(source, parameter.name);
    const parsed = hydrateValue(wireValue, parameter.type, state, 0);

    if (parameter.rest) {
      if (!Array.isArray(parsed)) {
        throw invalidArgument("A variadic calculation parameter must be supplied as an array.");
      }
      arguments_.push(...parsed);
    } else {
      arguments_.push(parsed);
    }
  }

  return Object.freeze(arguments_);
}

function hydrateValue(
  value: unknown,
  descriptor: CatalogTypeDescriptor,
  state: InputTraversalState,
  depth: number,
): unknown {
  countNode(state, depth);
  if (isDecimalWireType(descriptor)) return deserializeQuantiFiDecimal(value);
  if (!isSupportedCatalogWireType(descriptor)) {
    throw invalidArgument("A calculation input uses a type without a supported lossless wire representation.");
  }

  if (descriptor.typeName === "DateOnly") return deserializeDateOnly(value);
  if (descriptor.typeName === "Quantity") return deserializeQuantity(value);
  if (descriptor.typeName === "UnitDefinition") return deserializeUnitDefinition(value);

  switch (descriptor.format) {
    case "decimal-string":
      return deserializeQuantiFiDecimal(value);
    case "money":
      return deserializeMajikMoney(value);
    case "bigint-string":
      return deserializeBigInt(value);
    case "iso-date":
      return deserializeDateOnly(value);
    case "iso-datetime":
      return deserializeIsoDateTime(value);
    case "string-enum":
      return validateEnum(value, descriptor, "string");
    case "number-enum":
      return validateEnum(value, descriptor, "number");
    default:
      break;
  }

  switch (descriptor.wireType) {
    case "string":
      if (typeof value !== "string" || value.length > INPUT_LIMITS.maximumStringLength) {
        throw invalidArgument("A calculation input must be a bounded string.");
      }
      return value;
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value) || Object.is(value, -0)) {
        throw invalidArgument("A calculation input must be a finite JSON number.");
      }
      return value;
    case "boolean":
      if (typeof value !== "boolean") throw invalidArgument("A calculation input must be a boolean.");
      return value;
    case "null":
      if (value !== null) throw invalidArgument("A calculation input must be null.");
      return null;
    case "array": {
      if (descriptor.items === undefined) {
        throw invalidArgument("A calculation input must declare its array item type.");
      }
      const items = readArrayItems(value);
      return Object.freeze(items.map((item) => hydrateValue(item, descriptor.items as CatalogTypeDescriptor, state, depth + 1)));
    }
    case "object":
      return hydrateObject(value, descriptor, state, depth + 1);
    case "union":
      return hydrateUnion(value, descriptor, state, depth + 1);
    default:
      throw invalidArgument("The calculation input contains an unsupported wire type.");
  }
}

function hydrateObject(
  value: unknown,
  descriptor: CatalogTypeDescriptor,
  state: InputTraversalState,
  depth: number,
): unknown {
  const source = readPlainRecord(value, "A structured calculation input must be a plain object.");
  if (Object.keys(source).length > INPUT_LIMITS.maximumCollectionLength) {
    throw invalidArgument("A structured calculation input exceeds the property limit.");
  }

  const properties = descriptor.properties ?? [];
  if (properties.length === 0 && descriptor.items === undefined) {
    return cloneJsonValue(source, state, depth);
  }
  const propertyMap = new Map(properties.map((property) => [property.name, property]));
  const result: Record<string, unknown> = {};

  for (const key of Object.keys(source)) {
    assertSafePropertyName(key);
    const property = propertyMap.get(key);
    const type = property?.type ?? descriptor.items;
    if (type === undefined) {
      throw invalidArgument("A structured calculation input contains an unknown property.");
    }

    Object.defineProperty(result, key, {
      value: hydrateValue(readDataProperty(source, key), type, state, depth + 1),
      enumerable: true,
      configurable: false,
      writable: false,
    });
  }

  for (const property of properties) {
    assertSafePropertyName(property.name);
    if (!Object.hasOwn(source, property.name) && !property.optional) {
      throw invalidArgument("A required structured calculation property is missing.");
    }
  }

  return Object.freeze(result);
}

function hydrateUnion(
  value: unknown,
  descriptor: CatalogTypeDescriptor,
  state: InputTraversalState,
  depth: number,
): unknown {
  if (descriptor.alternatives === undefined || descriptor.alternatives.length === 0) {
    throw invalidArgument("The calculation input contains an unsupported union type.");
  }

  for (const alternative of descriptor.alternatives) {
    const attemptState = { nodes: state.nodes };
    try {
      const result = hydrateValue(value, alternative, attemptState, depth + 1);
      state.nodes = attemptState.nodes;
      return result;
    } catch {
      // Try the next compiler-derived union alternative. No input is evaluated as code.
    }
  }
  throw invalidArgument("A calculation input does not match any supported union alternative.");
}

function cloneJsonValue(
  value: unknown,
  state: InputTraversalState,
  depth: number,
): unknown {
  countNode(state, depth);
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string") {
    if (value.length > INPUT_LIMITS.maximumStringLength) throw invalidArgument("A calculation string exceeds the length limit.");
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value) || Object.is(value, -0)) throw invalidArgument("A calculation number must be finite.");
    return value;
  }
  if (Array.isArray(value)) {
    const items = readArrayItems(value);
    return Object.freeze(items.map((item) => cloneJsonValue(item, state, depth + 1)));
  }
  const source = readPlainRecord(value, "A calculation value must contain JSON-compatible data only.");
  if (Object.keys(source).length > INPUT_LIMITS.maximumCollectionLength) throw invalidArgument("A calculation object exceeds the property limit.");
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    assertSafePropertyName(key);
    Object.defineProperty(result, key, {
      value: cloneJsonValue(readDataProperty(source, key), state, depth + 1),
      enumerable: true,
      configurable: false,
      writable: false,
    });
  }
  return Object.freeze(result);
}

function validateEnum(
  value: unknown,
  descriptor: CatalogTypeDescriptor,
  expectedType: "string" | "number",
): unknown {
  if (typeof value !== expectedType || descriptor.enumValues === undefined || !descriptor.enumValues.includes(value as string | number | boolean)) {
    throw invalidArgument("A calculation input is not one of the declared enum values.");
  }
  return value;
}

function readArrayItems(value: unknown): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) {
    throw invalidArgument("A calculation array must be a standard array.");
  }
  if (value.length > INPUT_LIMITS.maximumCollectionLength) {
    throw invalidArgument("A calculation array exceeds the collection limit.");
  }

  const keys = Object.keys(value);
  const ownKeys = Reflect.ownKeys(value);
  if (
    keys.length !== value.length ||
    ownKeys.length !== value.length + 1 ||
    Object.getOwnPropertySymbols(value).length > 0
  ) {
    throw invalidArgument("Sparse arrays and arrays with custom properties are not supported.");
  }

  const items: unknown[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (descriptor === undefined || !("value" in descriptor)) {
      throw invalidArgument("Calculation array entries must be own data properties.");
    }
    items.push(descriptor.value);
  }
  return items;
}

function readPlainRecord(value: unknown, message: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw invalidArgument(message);
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw invalidArgument(message);
  if (Object.getOwnPropertySymbols(value).length > 0 || Reflect.ownKeys(value).length !== Object.keys(value).length) {
    throw invalidArgument(message);
  }
  return value as Record<string, unknown>;
}

function readDataProperty(value: Record<string, unknown>, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (descriptor === undefined || !("value" in descriptor)) {
    throw invalidArgument("Calculation inputs must contain data properties only.");
  }
  return descriptor.value;
}

function countNode(state: InputTraversalState, depth: number): void {
  state.nodes += 1;
  if (state.nodes > INPUT_LIMITS.maximumNodes || depth > INPUT_LIMITS.maximumDepth) {
    throw invalidArgument("Calculation inputs exceed the supported structure limits.");
  }
}

function assertSafePropertyName(value: string): void {
  if (
    value.length === 0 ||
    value.length > 256 ||
    value === "__proto__" ||
    value === "prototype" ||
    value === "constructor"
  ) {
    throw invalidArgument("A calculation input contains an unsupported property name.");
  }
}

function invalidArgument(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "INVALID_ARGUMENT", message });
}

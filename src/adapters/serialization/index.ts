import type { JsonObject, JsonValue } from "../../core/types/json.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import {
  isMajikMoney,
  serializeMajikMoney,
} from "../money/index.js";
import {
  isQuantity,
  isUnitDefinition,
  isQuantiFiDecimal,
  serializeIsoDateTime,
  serializeQuantiFiDecimal,
  serializeQuantity,
  serializeUnitDefinition,
} from "../quanti-fi/values.js";

/** Hard limits applied to all recursive MCP result serialization. */
export const SERIALIZATION_LIMITS = Object.freeze({
  maxDepth: 32,
  maxNodes: 10_000,
  maxCollectionLength: 1_000,
  maxStringLength: 65_536,
  maxIntegerStringLength: 1_024,
});

/** Maximum size for any serialized or rehydrated BigInt decimal string. */
export const MAX_BIGINT_STRING_LENGTH = SERIALIZATION_LIMITS.maxIntegerStringLength;

/**
 * Encodes a BigInt as its canonical base-10 JSON string representation.
 * @param value BigInt value to serialize.
 * @returns Canonical signed integer text.
 * @throws QuantiFiMcpError When the representation exceeds the configured bound.
 */
export function serializeBigInt(value: bigint): string {
  if (typeof value !== "bigint") {
    throw invalidArgument("BigInt value must be a bigint.");
  }

  const serialized = value.toString(10);
  assertBigIntString(serialized);
  return serialized;
}

/**
 * Reconstructs a BigInt from a canonical, bounded base-10 string.
 * @param value Untrusted wire value.
 * @returns Exact BigInt value.
 * @throws QuantiFiMcpError When the value is not a canonical integer string.
 */
export function deserializeBigInt(value: unknown): bigint {
  if (typeof value !== "string") {
    throw invalidArgument("BigInt wire value must be a string.");
  }
  assertBigIntString(value);

  try {
    return BigInt(value);
  } catch (cause) {
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: "BigInt wire value is invalid.",
      cause,
    });
  }
}

/**
 * Converts supported runtime values into strict JSON-compatible MCP content.
 *
 * Supported values are JSON primitives, dense arrays, plain records, QuantiFi Decimal,
 * UnitDefinition, Quantity, MajikMoney, BigInt, and Date. Unknown class instances and implicit
 * JSON coercions fail closed.
 * @param value Runtime value to serialize.
 * @returns Bounded JSON value suitable for MCP structured content.
 * @throws QuantiFiMcpError When the value is unsupported, lossy, cyclic, or outside limits.
 */
export function serializeMcpResult(value: unknown): JsonValue {
  const active = new WeakSet<object>();
  let nodeCount = 0;

  const encode = (current: unknown, depth: number): JsonValue => {
    nodeCount += 1;
    if (nodeCount > SERIALIZATION_LIMITS.maxNodes) {
      throw resourceLimit("Serialized result exceeds the node limit.");
    }
    if (depth > SERIALIZATION_LIMITS.maxDepth) {
      throw resourceLimit("Serialized result exceeds the nesting-depth limit.");
    }

    if (current === null) return null;
    if (typeof current === "boolean") return current;

    if (typeof current === "string") {
      assertStringLength(current);
      return current;
    }

    if (typeof current === "number") {
      if (!Number.isFinite(current) || Object.is(current, -0)) {
        throw invalidArgument("JSON numbers must be finite and cannot be negative zero.");
      }
      return current;
    }

    if (typeof current === "bigint") return serializeBigInt(current);

    if (typeof current !== "object" || current === null) {
      throw invalidArgument("Value contains a type that cannot be represented in JSON.");
    }

    if (active.has(current)) {
      throw invalidArgument("Cyclic values cannot be serialized.");
    }

    active.add(current);
    try {
      if (isMajikMoney(current)) {
        const money = serializeMajikMoney(current);
        return {
          __type: money.__type,
          amount: money.amount,
          currency: money.currency,
        };
      }

      if (isQuantiFiDecimal(current)) {
        return serializeQuantiFiDecimal(current);
      }

      if (isQuantity(current)) {
        return encode(serializeQuantity(current), depth);
      }

      if (isUnitDefinition(current)) {
        return encode(serializeUnitDefinition(current), depth);
      }

      if (current instanceof Date) {
        if (Reflect.ownKeys(current).length > 0) {
          throw invalidArgument("Date values with additional own properties cannot be serialized.");
        }
        return serializeIsoDateTime(current);
      }

      if (Array.isArray(current)) {
        return encodeArray(current, depth, encode);
      }

      if (isPlainRecord(current)) {
        return encodeRecord(current, depth, encode);
      }

      throw invalidArgument("Unsupported class instances cannot be serialized.");
    } finally {
      active.delete(current);
    }
  };

  try {
    return encode(value, 0);
  } catch (cause) {
    if (cause instanceof QuantiFiMcpError) throw cause;
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: "Value could not be serialized safely.",
      cause,
    });
  }
}

function encodeArray(
  value: readonly unknown[],
  depth: number,
  encode: (current: unknown, depth: number) => JsonValue,
): readonly JsonValue[] {
  if (Object.getPrototypeOf(value) !== Array.prototype) {
    throw invalidArgument("Array subclasses cannot be serialized.");
  }
  if (value.length > SERIALIZATION_LIMITS.maxCollectionLength) {
    throw resourceLimit("Array exceeds the supported collection length.");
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

  const result: JsonValue[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (descriptor === undefined || !("value" in descriptor)) {
      throw invalidArgument("Array entries must be own data properties.");
    }
    result.push(encode(descriptor.value, depth + 1));
  }
  return result;
}

function encodeRecord(
  value: Record<string, unknown>,
  depth: number,
  encode: (current: unknown, depth: number) => JsonValue,
): JsonObject {
  if (Object.getOwnPropertySymbols(value).length > 0) {
    throw invalidArgument("Symbol-keyed properties cannot be serialized.");
  }

  const keys = Object.keys(value);
  if (Reflect.ownKeys(value).length !== keys.length) {
    throw invalidArgument("Non-enumerable object properties cannot be serialized.");
  }
  if (keys.length > SERIALIZATION_LIMITS.maxCollectionLength) {
    throw resourceLimit("Object exceeds the supported property count.");
  }

  const result: Record<string, JsonValue> = {};
  for (const key of keys) {
    assertStringLength(key);
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === undefined || !("value" in descriptor)) {
      throw invalidArgument("Accessor properties cannot be serialized.");
    }

    Object.defineProperty(result, key, {
      value: encode(descriptor.value, depth + 1),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return result;
}

function assertBigIntString(value: string): void {
  if (value.length === 0 || value.length > MAX_BIGINT_STRING_LENGTH) {
    throw resourceLimit("BigInt wire value exceeds the supported text length.");
  }
  if (!/^(?:0|-[1-9]\d*|[1-9]\d*)$/.test(value)) {
    throw invalidArgument("BigInt wire value must be a canonical base-10 integer string.");
  }
}

function assertStringLength(value: string): void {
  if (value.length > SERIALIZATION_LIMITS.maxStringLength) {
    throw resourceLimit("String exceeds the supported serialization length.");
  }
}

function isPlainRecord(value: object): value is Record<string, unknown> {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function invalidArgument(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "INVALID_ARGUMENT", message });
}

function resourceLimit(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "RESOURCE_LIMIT_EXCEEDED", message });
}

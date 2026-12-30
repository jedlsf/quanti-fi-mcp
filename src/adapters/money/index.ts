import {
  CURRENCIES,
  MajikMoney,
  type MajikMoneyJSON,
} from "@thezelijah/majik-money";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";

/** Maximum number of digits accepted for one serialized money amount. */
export const MAX_MONEY_AMOUNT_LENGTH = 1_024;

/** Lossless JSON representation of MajikMoney, with amount expressed in minor units. */
export interface MajikMoneyWireValue {
  /** Fixed discriminator that identifies this wire object as a MajikMoney value. */
  readonly __type: "MajikMoney";
  /** Canonical integer string containing the amount in minor currency units. */
  readonly amount: string;
  /** Supported ISO 4217 currency code. */
  readonly currency: string;
}

/**
 * Checks whether a value is an instance of the installed MajikMoney class.
 * @param value Unknown value received from an application or wire boundary.
 * @returns True only for a runtime MajikMoney instance from this package installation.
 */
export function isMajikMoney(value: unknown): value is MajikMoney {
  return value instanceof MajikMoney;
}

/**
 * Serializes MajikMoney without converting through JavaScript number or major units.
 * @param value Currency-aware amount to serialize.
 * @returns Canonical minor-unit amount and currency code.
 * @throws QuantiFiMcpError When the instance contains an unsupported wire amount.
 */
export function serializeMajikMoney(value: MajikMoney): MajikMoneyWireValue {
  if (!isMajikMoney(value)) {
    throw invalidArgument("Value must be a MajikMoney instance.");
  }

  const amount = value.toMinorString();
  const currency = value.currency.code;
  assertMinorAmount(amount);

  if (!isSupportedCurrency(currency)) {
    throw invalidArgument("MajikMoney contains an unsupported currency code.");
  }

  return Object.freeze({
    __type: "MajikMoney",
    amount,
    currency,
  });
}

/**
 * Rehydrates MajikMoney from its strict MCP wire shape.
 * @param value Untrusted JSON value to validate and parse.
 * @returns A MajikMoney instance constructed by the public package API.
 * @throws QuantiFiMcpError When the wire shape, amount, or currency is invalid.
 */
export function deserializeMajikMoney(value: unknown): MajikMoney {
  if (!isPlainRecord(value)) {
    throw invalidArgument("Money wire value must be a plain object.");
  }

  const keys = Object.keys(value);
  if (
    keys.length !== 3 ||
    Reflect.ownKeys(value).length !== 3 ||
    Object.getOwnPropertySymbols(value).length > 0 ||
    !Object.hasOwn(value, "__type") ||
    !Object.hasOwn(value, "amount") ||
    !Object.hasOwn(value, "currency")
  ) {
    throw invalidArgument("Money wire value has an invalid shape.");
  }

  const typeMarker = readDataProperty(value, "__type");
  const amount = readDataProperty(value, "amount");
  const currency = readDataProperty(value, "currency");

  if (typeMarker !== "MajikMoney") {
    throw invalidArgument("Money wire value has an unsupported type marker.");
  }

  if (typeof amount !== "string") {
    throw invalidArgument("Money amount must be a minor-unit string.");
  }
  assertMinorAmount(amount);

  if (typeof currency !== "string" || !isSupportedCurrency(currency)) {
    throw invalidArgument("Money currency must be a supported ISO 4217 code.");
  }

  const wireValue: MajikMoneyJSON = {
    __type: "MajikMoney",
    amount,
    currency,
  };

  try {
    return MajikMoney.parseFromJSON(wireValue);
  } catch (cause) {
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: "Money wire value could not be reconstructed.",
      cause,
    });
  }
}

function assertMinorAmount(value: string): void {
  if (value.length === 0 || value.length > MAX_MONEY_AMOUNT_LENGTH) {
    throw new QuantiFiMcpError({
      code: "RESOURCE_LIMIT_EXCEEDED",
      message: "Money amount exceeds the supported text length.",
    });
  }

  if (!/^(?:0|-[1-9]\d*|[1-9]\d*)$/.test(value)) {
    throw invalidArgument("Money amount must be a canonical integer minor-unit string.");
  }
}

function isSupportedCurrency(value: string): boolean {
  return /^[A-Z]{3}$/.test(value) && Object.hasOwn(CURRENCIES, value);
}

function readDataProperty(value: Record<string, unknown>, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (descriptor === undefined || !("value" in descriptor)) {
    throw invalidArgument("Money wire value must contain only data properties.");
  }
  return descriptor.value;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function invalidArgument(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "INVALID_ARGUMENT", message });
}

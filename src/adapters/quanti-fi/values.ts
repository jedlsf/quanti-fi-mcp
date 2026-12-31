import {
  MAX_DECIMAL_INPUT_LENGTH,
  QuantiFiDecimal,
  toDecimal,
  type QuantiFiDecimalInstance,
} from "@thezelijah/quanti-fi/numeric";
import { parseDateOnly } from "@thezelijah/quanti-fi/dates";
import {
  createQuantity,
  createUnit,
  type Quantity,
  type SIBaseDimension,
  type UnitDefinition,
  type UnitDimension,
} from "@thezelijah/quanti-fi/units";
import type { DateOnly } from "@thezelijah/quanti-fi";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";

/** Wire-safe unit definition; all coefficients remain decimal strings. */
export interface UnitDefinitionWireValue {
  /** Stable unit identifier used by the upstream unit system. */
  readonly id: string;
  /** Human-readable unit symbol. */
  readonly symbol: string;
  /** SI base-dimension exponents that define the unit's physical dimension. */
  readonly dimension: UnitDimension;
  /** Decimal-string multiplier that converts the unit into its base unit. */
  readonly scaleToBase: string;
  /** Decimal-string offset used for affine unit conversion. */
  readonly offsetToBase: string;
  /** Whether the unit includes a non-zero offset. */
  readonly isAffine: boolean;
}

/** Wire-safe quantity with an explicit unit definition. */
export interface QuantityWireValue {
  /** Decimal-string quantity value in the supplied unit. */
  readonly value: string;
  /** Complete unit definition associated with the quantity. */
  readonly unit: UnitDefinitionWireValue;
}

const SI_DIMENSIONS: readonly SIBaseDimension[] = [
  "length",
  "mass",
  "time",
  "electricCurrent",
  "thermodynamicTemperature",
  "amountOfSubstance",
  "luminousIntensity",
];

/**
 * Checks whether a value is a Decimal instance created by QuantiFi's public numeric API.
 * @param value Unknown value received from an application or wire boundary.
 * @returns True only for an instance recognized by the installed QuantiFi Decimal constructor.
 */
export function isQuantiFiDecimal(value: unknown): value is QuantiFiDecimalInstance {
  return value instanceof QuantiFiDecimal;
}

/**
 * Serializes a QuantiFi Decimal as a finite decimal string.
 * @param value Decimal instance to serialize.
 * @returns Canonical numeric text.
 * @throws QuantiFiMcpError When the value is not a supported finite Decimal.
 */
export function serializeQuantiFiDecimal(value: QuantiFiDecimalInstance): string {
  if (!isQuantiFiDecimal(value) || !value.isFinite()) {
    throw invalidArgument("Value must be a finite QuantiFi Decimal.");
  }

  let normalized: QuantiFiDecimalInstance;
  try {
    normalized = toDecimal(value.toString());
  } catch (cause) {
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: "Decimal output exceeds the supported QuantiFi bounds.",
      cause,
    });
  }

  const serialized = normalized.toString();
  assertDecimalTextLength(serialized);
  return serialized;
}

/**
 * Reconstructs a QuantiFi Decimal from a decimal string only.
 * @param value Untrusted wire value.
 * @returns Decimal in QuantiFi's isolated precision context.
 * @throws QuantiFiMcpError When the string is invalid, non-finite, or outside SDK limits.
 */
export function deserializeQuantiFiDecimal(value: unknown): QuantiFiDecimalInstance {
  if (typeof value !== "string") {
    throw invalidArgument("Decimal wire value must be a string.");
  }
  assertDecimalTextLength(value);

  try {
    return toDecimal(value);
  } catch (cause) {
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: "Decimal wire value is invalid.",
      cause,
    });
  }
}

/**
 * Validates and serializes a QuantiFi DateOnly value without timezone conversion.
 * @param value Date-only string or branded DateOnly value.
 * @returns Validated calendar date in YYYY-MM-DD format.
 * @throws QuantiFiMcpError When the input is not a valid calendar date.
 */
export function serializeDateOnly(value: string | DateOnly): string {
  try {
    return parseDateOnly(value);
  } catch (cause) {
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: "DateOnly value is invalid.",
      cause,
    });
  }
}

/**
 * Parses a date-only wire value without timezone or local-time interpretation.
 * @param value Untrusted wire value.
 * @returns Validated YYYY-MM-DD calendar date.
 * @throws QuantiFiMcpError When the value is not a valid calendar date.
 */
export function deserializeDateOnly(value: unknown): DateOnly {
  if (typeof value !== "string") {
    throw invalidArgument("DateOnly wire value must be a string.");
  }

  try {
    return parseDateOnly(value);
  } catch (cause) {
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: "DateOnly wire value is invalid.",
      cause,
    });
  }
}

/**
 * Serializes a JavaScript Date to canonical UTC ISO 8601 text.
 * @param value Valid Date instance with a supported four-digit UTC year.
 * @returns ISO timestamp with millisecond precision and a Z suffix.
 * @throws QuantiFiMcpError When the date is invalid or outside the supported year range.
 */
export function serializeIsoDateTime(value: Date): string {
  if (!(value instanceof Date) || Object.getPrototypeOf(value) !== Date.prototype) {
    throw invalidArgument("Date-time value must be a standard Date instance.");
  }

  const timestamp = Date.prototype.getTime.call(value);
  if (!Number.isFinite(timestamp)) {
    throw invalidArgument("Date-time value must be a valid Date instance.");
  }

  const year = Date.prototype.getUTCFullYear.call(value);
  if (year < 1 || year > 9999) {
    throw invalidArgument("Date-time year must be between 0001 and 9999.");
  }

  return Date.prototype.toISOString.call(value);
}

/**
 * Parses a timezone-qualified ISO 8601 date-time without truncating sub-millisecond precision.
 * @param value Untrusted wire value.
 * @returns Parsed instant as a JavaScript Date.
 * @throws QuantiFiMcpError When the timestamp is invalid or cannot be represented losslessly.
 */
export function deserializeIsoDateTime(value: unknown): Date {
  if (typeof value !== "string") {
    throw invalidArgument("Date-time wire value must be a string.");
  }

  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (match === null) {
    throw invalidArgument("Date-time wire value must be a timezone-qualified ISO 8601 timestamp.");
  }

  const dateText = match[1];
  const hourText = match[2];
  const minuteText = match[3];
  const secondText = match[4];
  const timezone = match[6];
  const offsetHourText = match[8];
  const offsetMinuteText = match[9];

  if (
    dateText === undefined ||
    hourText === undefined ||
    minuteText === undefined ||
    secondText === undefined ||
    timezone === undefined
  ) {
    throw invalidArgument("Date-time wire value is incomplete.");
  }

  deserializeDateOnly(dateText);

  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  if (hour > 23 || minute > 59 || second > 59) {
    throw invalidArgument("Date-time wire value contains an invalid time.");
  }

  if (timezone !== "Z") {
    if (offsetHourText === undefined || offsetMinuteText === undefined) {
      throw invalidArgument("Date-time wire value contains an invalid UTC offset.");
    }
    const offsetHour = Number(offsetHourText);
    const offsetMinute = Number(offsetMinuteText);
    if (offsetHour > 23 || offsetMinute > 59) {
      throw invalidArgument("Date-time wire value contains an invalid UTC offset.");
    }
  }

  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    throw invalidArgument("Date-time wire value is not a valid instant.");
  }

  const result = new Date(timestamp);
  if (result.getUTCFullYear() < 1 || result.getUTCFullYear() > 9999) {
    throw invalidArgument("Date-time wire value is outside the supported year range.");
  }
  return result;
}

/**
 * Serializes a QuantiFi unit and its complete dimensional definition.
 * @param value Unit definition to serialize.
 * @returns Explicit dimension and decimal-string conversion coefficients.
 * @throws QuantiFiMcpError When the unit is malformed or inconsistent.
 */
/**
 * Checks whether a runtime value has the trusted QuantiFi UnitDefinition shape.
 * The check reads own data properties only and never invokes getters.
 * @param value Candidate runtime value.
 * @returns True when the candidate contains the required Decimal/unit fields.
 */
export function isUnitDefinition(value: unknown): value is UnitDefinition {
  if (!isPlainRecord(value) || !hasExactKeys(value, ["id", "symbol", "dimension", "scaleToBase", "offsetToBase", "isAffine"])) return false;
  const id = readOwnDataProperty(value, "id");
  const symbol = readOwnDataProperty(value, "symbol");
  const dimension = readOwnDataProperty(value, "dimension");
  const scaleToBase = readOwnDataProperty(value, "scaleToBase");
  const offsetToBase = readOwnDataProperty(value, "offsetToBase");
  const isAffine = readOwnDataProperty(value, "isAffine");

  if (
    typeof id !== "string" ||
    typeof symbol !== "string" ||
    !isQuantiFiDecimal(scaleToBase) ||
    !isQuantiFiDecimal(offsetToBase) ||
    typeof isAffine !== "boolean"
  ) {
    return false;
  }

  try {
    parseDimension(dimension);
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks whether a runtime value has the trusted QuantiFi Quantity shape.
 * @param value Candidate runtime value.
 * @returns True when the candidate contains a QuantiFi Decimal and UnitDefinition.
 */
export function isQuantity(value: unknown): value is Quantity {
  if (!isPlainRecord(value) || !hasExactKeys(value, ["value", "unit"])) return false;
  return isQuantiFiDecimal(readOwnDataProperty(value, "value")) &&
    isUnitDefinition(readOwnDataProperty(value, "unit"));
}

function readOwnDataProperty(value: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor !== undefined && "value" in descriptor ? descriptor.value : undefined;
}

export function serializeUnitDefinition(value: UnitDefinition): UnitDefinitionWireValue {
  if (typeof value !== "object" || value === null) {
    throw invalidArgument("Unit definition must be an object.");
  }

  const dimension = parseDimension(value.dimension);
  const scaleToBase = serializeQuantiFiDecimal(value.scaleToBase);
  const offsetToBase = serializeQuantiFiDecimal(value.offsetToBase);
  const derivedAffine = !value.offsetToBase.isZero();

  if (
    typeof value.id !== "string" ||
    value.id.trim().length === 0 ||
    typeof value.symbol !== "string" ||
    value.symbol.trim().length === 0 ||
    !value.scaleToBase.gt(0) ||
    typeof value.isAffine !== "boolean" ||
    value.isAffine !== derivedAffine
  ) {
    throw invalidArgument("Unit definition contains inconsistent metadata.");
  }

  return Object.freeze({
    id: value.id,
    symbol: value.symbol,
    dimension,
    scaleToBase,
    offsetToBase,
    isAffine: derivedAffine,
  });
}

/**
 * Reconstructs a QuantiFi unit through the public createUnit constructor.
 * @param value Untrusted unit wire value.
 * @returns Validated immutable QuantiFi UnitDefinition.
 * @throws QuantiFiMcpError When fields or dimensional metadata are invalid.
 */
export function deserializeUnitDefinition(value: unknown): UnitDefinition {
  if (!isPlainRecord(value)) {
    throw invalidArgument("Unit wire value must be a plain object.");
  }

  if (!hasExactKeys(value, ["id", "symbol", "dimension", "scaleToBase", "offsetToBase", "isAffine"])) {
    throw invalidArgument("Unit wire value has an invalid shape.");
  }

  const id = readDataProperty(value, "id");
  const symbol = readDataProperty(value, "symbol");
  const dimensionValue = readDataProperty(value, "dimension");
  const scaleValue = readDataProperty(value, "scaleToBase");
  const offsetValue = readDataProperty(value, "offsetToBase");
  const affineValue = readDataProperty(value, "isAffine");

  if (
    typeof id !== "string" ||
    typeof symbol !== "string" ||
    typeof scaleValue !== "string" ||
    typeof offsetValue !== "string" ||
    typeof affineValue !== "boolean"
  ) {
    throw invalidArgument("Unit wire value has an invalid shape.");
  }

  const dimension = parseDimension(dimensionValue);
  const scaleToBase = deserializeQuantiFiDecimal(scaleValue);
  const offsetToBase = deserializeQuantiFiDecimal(offsetValue);

  try {
    const unit = createUnit({
      id,
      symbol,
      dimension,
      scaleToBase: scaleToBase.toString(),
      offsetToBase: offsetToBase.toString(),
    });

    if (unit.isAffine !== affineValue) {
      throw invalidArgument("Unit affine metadata does not match its offset.");
    }
    return unit;
  } catch (cause) {
    if (cause instanceof QuantiFiMcpError) throw cause;
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: "Unit wire value could not be reconstructed.",
      cause,
    });
  }
}

/**
 * Serializes a QuantiFi quantity, including its explicit unit definition.
 * @param value Quantity whose numeric value and unit should be preserved.
 * @returns Immutable wire representation with decimal-string value and unit metadata.
 * @throws QuantiFiMcpError When the quantity or one of its unit values is invalid.
 */
export function serializeQuantity(value: Quantity): QuantityWireValue {
  if (typeof value !== "object" || value === null) {
    throw invalidArgument("Quantity must be an object.");
  }

  return Object.freeze({
    value: serializeQuantiFiDecimal(value.value),
    unit: serializeUnitDefinition(value.unit),
  });
}

/**
 * Reconstructs a QuantiFi quantity through the public createQuantity constructor.
 * @param value Untrusted quantity wire value.
 * @returns Immutable quantity with lossless Decimal and unit values.
 * @throws QuantiFiMcpError When the quantity shape or unit is invalid.
 */
export function deserializeQuantity(value: unknown): Quantity {
  if (!isPlainRecord(value) || !hasExactKeys(value, ["value", "unit"])) {
    throw invalidArgument("Quantity wire value has an invalid shape.");
  }

  const quantityValue = readDataProperty(value, "value");
  const unitValue = readDataProperty(value, "unit");
  if (typeof quantityValue !== "string") {
    throw invalidArgument("Quantity value must be a decimal string.");
  }
  const decimal = deserializeQuantiFiDecimal(quantityValue);
  const unit = deserializeUnitDefinition(unitValue);

  try {
    return createQuantity({ value: decimal.toString(), unit });
  } catch (cause) {
    if (cause instanceof QuantiFiMcpError) throw cause;
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: "Quantity wire value could not be reconstructed.",
      cause,
    });
  }
}

function parseDimension(value: unknown): UnitDimension {
  if (!isPlainRecord(value)) {
    throw invalidArgument("Unit dimension must be a plain object.");
  }

  if (
    Object.getOwnPropertySymbols(value).length > 0 ||
    Reflect.ownKeys(value).length !== Object.keys(value).length
  ) {
    throw invalidArgument("Unit dimension cannot contain hidden or symbol-keyed properties.");
  }

  const dimension: Partial<Record<SIBaseDimension, number>> = {};
  for (const key of Object.keys(value)) {
    const exponent = readDataProperty(value, key);
    if (!SI_DIMENSIONS.includes(key as SIBaseDimension) || typeof exponent !== "number" || !Number.isSafeInteger(exponent)) {
      throw invalidArgument("Unit dimension contains an unsupported key or exponent.");
    }
    if (exponent !== 0) dimension[key as SIBaseDimension] = exponent;
  }
  return Object.freeze(dimension);
}

function assertDecimalTextLength(value: string): void {
  if (value.length === 0 || value.length > MAX_DECIMAL_INPUT_LENGTH) {
    throw new QuantiFiMcpError({
      code: "RESOURCE_LIMIT_EXCEEDED",
      message: "Decimal wire value exceeds the supported text length.",
    });
  }
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value);
  return (
    Object.getOwnPropertySymbols(value).length === 0 &&
    Reflect.ownKeys(value).length === keys.length &&
    actual.length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

function readDataProperty(value: Record<string, unknown>, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (descriptor === undefined || !("value" in descriptor)) {
    throw invalidArgument("Wire objects must contain data properties only.");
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

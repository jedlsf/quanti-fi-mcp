import { describe, expect, it } from "vitest";
import { QuantiFiDecimal, toDecimal } from "@thezelijah/quanti-fi/numeric";
import { parseDateOnly } from "@thezelijah/quanti-fi/dates";
import { createQuantity, SI_UNITS } from "@thezelijah/quanti-fi/units";
import {
  deserializeDateOnly,
  deserializeIsoDateTime,
  deserializeQuantity,
  deserializeQuantiFiDecimal,
  deserializeUnitDefinition,
  isQuantiFiDecimal,
  serializeDateOnly,
  serializeIsoDateTime,
  serializeQuantity,
  serializeQuantiFiDecimal,
  serializeUnitDefinition,
} from "../../../src/adapters/quanti-fi/values.js";

describe("QuantiFi value adapters", () => {
  it("round-trips high precision Decimal values as strings", () => {
    const original = toDecimal("900719925474099312345.1234567890123456789012345");
    const wire = serializeQuantiFiDecimal(original);
    const restored = deserializeQuantiFiDecimal(wire);

    expect(isQuantiFiDecimal(original)).toBe(true);
    expect(wire).toBe(original.toString());
    expect(restored.eq(original)).toBe(true);
  });

  it("rejects numeric and non-finite Decimal wire values", () => {
    expect(() => deserializeQuantiFiDecimal(1.25)).toThrow();
    expect(() => deserializeQuantiFiDecimal("NaN")).toThrow();
    expect(() => deserializeQuantiFiDecimal("1".repeat(1025))).toThrow();
    expect(() => serializeQuantiFiDecimal(new QuantiFiDecimal("1e10001"))).toThrow();
  });

  it("validates date-only values using QuantiFi calendar rules", () => {
    expect(serializeDateOnly(parseDateOnly("2024-02-29"))).toBe("2024-02-29");
    expect(deserializeDateOnly("2024-02-29")).toBe("2024-02-29");
    expect(() => deserializeDateOnly("2023-02-29")).toThrow();
    expect(() => deserializeDateOnly("2024-2-9")).toThrow();
  });

  it("round-trips timezone-qualified ISO date-times", () => {
    const instant = new Date("2024-02-29T04:30:45.123Z");
    const wire = serializeIsoDateTime(instant);

    expect(wire).toBe("2024-02-29T04:30:45.123Z");
    expect(deserializeIsoDateTime("2024-02-29T12:30:45.123+08:00").toISOString()).toBe(wire);
    expect(() => deserializeIsoDateTime("2024-02-29T12:30:45")).toThrow();
    expect(() => deserializeIsoDateTime("2024-02-29T12:30:45.1234Z")).toThrow();
    expect(() => deserializeIsoDateTime("2023-02-29T12:30:45Z")).toThrow();
  });

  it("round-trips affine unit definitions with decimal coefficients", () => {
    const original = SI_UNITS.celsius;
    const wire = serializeUnitDefinition(original);
    const restored = deserializeUnitDefinition(wire);

    expect(restored.id).toBe(original.id);
    expect(restored.symbol).toBe(original.symbol);
    expect(restored.scaleToBase.eq(original.scaleToBase)).toBe(true);
    expect(restored.offsetToBase.eq(original.offsetToBase)).toBe(true);
    expect(restored.isAffine).toBe(true);
  });

  it("round-trips quantities without losing their unit definition", () => {
    const original = createQuantity({
      value: "-12.34567890123456789",
      unit: SI_UNITS.celsius,
    });
    const restored = deserializeQuantity(serializeQuantity(original));

    expect(restored.value.eq(original.value)).toBe(true);
    expect(restored.unit.id).toBe("celsius");
    expect(restored.unit.isAffine).toBe(true);
  });

  it("rejects a unit with inconsistent affine metadata", () => {
    const wire = serializeUnitDefinition(SI_UNITS.celsius);
    expect(() => deserializeUnitDefinition({ ...wire, isAffine: false })).toThrow();
  });

  it("rejects hidden dimension properties", () => {
    const wire = serializeUnitDefinition(SI_UNITS.celsius);
    const dimension = { ...wire.dimension };
    Object.defineProperty(dimension, "length", { value: 1 });
    expect(() => deserializeUnitDefinition({ ...wire, dimension })).toThrow();
  });

  it("uses the QuantiFi Decimal constructor for rehydrated values", () => {
    const restored = deserializeQuantiFiDecimal("1.25");
    expect(QuantiFiDecimal.isDecimal(restored)).toBe(true);
  });
});

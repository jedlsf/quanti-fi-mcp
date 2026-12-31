import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { toDecimal } from "@thezelijah/quanti-fi/numeric";
import { createQuantity, SI_UNITS } from "@thezelijah/quanti-fi/units";
import { serializeQuantity, serializeUnitDefinition } from "../../../src/adapters/quanti-fi/values.js";
import {
  deserializeBigInt,
  serializeBigInt,
  serializeMcpResult,
} from "../../../src/adapters/serialization/index.js";

describe("MCP result serialization", () => {
  it("serializes nested financial and numeric values losslessly", () => {
    const result = serializeMcpResult({
      decimal: toDecimal("900719925474099312345.123456789"),
      money: MajikMoney.fromMinor("900719925474099312345", "PHP"),
      bigint: 900719925474099312345n,
      date: new Date("2026-12-30T12:00:00.000Z"),
      nested: [{ value: "kept" }],
    });

    expect(result).toEqual({
      decimal: "900719925474099312345.123456789",
      money: {
        __type: "MajikMoney",
        amount: "900719925474099312345",
        currency: "PHP",
      },
      bigint: "900719925474099312345",
      date: "2026-12-30T12:00:00.000Z",
      nested: [{ value: "kept" }],
    });
  });

  it("serializes QuantiFi unit definitions and quantities through the generic result adapter", () => {
    const unit = SI_UNITS.celsius;
    const quantity = createQuantity({ value: "-12.34567890123456789", unit });
    expect(serializeMcpResult({ unit, quantity })).toEqual({
      unit: serializeUnitDefinition(unit),
      quantity: serializeQuantity(quantity),
    });
  });

  it("round-trips canonical signed BigInt strings", () => {
    for (const value of [0n, 1n, -1n, 900719925474099312345n]) {
      expect(deserializeBigInt(serializeBigInt(value))).toBe(value);
    }
  });

  it("rejects malformed and oversized BigInt values", () => {
    for (const value of ["", "+1", "01", "-0", "1.0", 1, "1".repeat(1025)]) {
      expect(() => deserializeBigInt(value)).toThrow();
    }
  });

  it("rejects non-finite and negative-zero JavaScript numbers", () => {
    expect(() => serializeMcpResult(Number.NaN)).toThrow();
    expect(() => serializeMcpResult(Number.POSITIVE_INFINITY)).toThrow();
    expect(() => serializeMcpResult(-0)).toThrow();
  });

  it("rejects undefined values and unsupported class instances", () => {
    class UnsupportedValue {
      public readonly value = "not serializable";
    }

    expect(() => serializeMcpResult(undefined)).toThrow();
    expect(() => serializeMcpResult(new UnsupportedValue())).toThrow();
    expect(() => serializeMcpResult(new Map())).toThrow();
  });

  it("rejects cyclic and accessor-backed objects", () => {
    const cyclic: { self?: unknown } = {};
    cyclic.self = cyclic;
    expect(() => serializeMcpResult(cyclic)).toThrow();

    const accessor = Object.defineProperty({}, "value", {
      enumerable: true,
      get: () => "must not be invoked",
    });
    expect(() => serializeMcpResult(accessor)).toThrow();
  });

  it("enforces depth, node, collection, and string limits", () => {
    let nested: unknown = "leaf";
    for (let index = 0; index < 34; index += 1) nested = [nested];
    expect(() => serializeMcpResult(nested)).toThrow();
    expect(() => serializeMcpResult(Array.from({ length: 1001 }, (_, index) => index))).toThrow();
    expect(() => serializeMcpResult("x".repeat(65_537))).toThrow();

    const manyNodes = Array.from({ length: 10 }, () =>
      Array.from({ length: 1000 }, (_, index) => ({ index })),
    );
    expect(() => serializeMcpResult(manyNodes)).toThrow();
  });

  it("rejects sparse arrays and hidden array properties", () => {
    const sparse = new Array(2);
    sparse[1] = "present";
    expect(() => serializeMcpResult(sparse)).toThrow();

    const hidden = [1];
    Object.defineProperty(hidden, "extra", { value: "hidden" });
    expect(() => serializeMcpResult(hidden)).toThrow();
  });

  it("rejects non-enumerable object properties instead of silently dropping them", () => {
    const value = { visible: "kept" };
    Object.defineProperty(value, "hidden", { value: "not dropped" });
    expect(() => serializeMcpResult(value)).toThrow();
  });

  it("rejects Date instances with additional own properties", () => {
    const value = new Date("2024-01-01T00:00:00.000Z");
    Object.defineProperty(value, "hidden", { value: "not dropped" });
    expect(() => serializeMcpResult(value)).toThrow();
  });
});

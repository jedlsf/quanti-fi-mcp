import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { deserializeMajikMoney, isMajikMoney, serializeMajikMoney } from "../../../src/adapters/money/index.js";

describe("MajikMoney wire adapter", () => {
  it("round-trips large minor-unit amounts without a number conversion", () => {
    const money = MajikMoney.fromMinor("90071992547409931234567890", "PHP");
    const wire = serializeMajikMoney(money);

    expect(wire).toEqual({
      __type: "MajikMoney",
      amount: "90071992547409931234567890",
      currency: "PHP",
    });
    expect(deserializeMajikMoney(wire).toMinorString()).toBe("90071992547409931234567890");
  });

  it("identifies MajikMoney instances", () => {
    expect(isMajikMoney(MajikMoney.zero("USD"))).toBe(true);
    expect(isMajikMoney({ amount: "100", currency: "USD" })).toBe(false);
  });

  it("rejects numeric amounts rather than accepting lossy JSON numbers", () => {
    expect(() => deserializeMajikMoney({
      __type: "MajikMoney",
      amount: 100,
      currency: "USD",
    })).toThrow();
  });

  it("rejects unsupported and inherited currency properties", () => {
    expect(() => deserializeMajikMoney({
      __type: "MajikMoney",
      amount: "100",
      currency: "ZZZ",
    })).toThrow();
    expect(() => deserializeMajikMoney({
      __type: "MajikMoney",
      amount: "100",
      currency: "constructor",
    })).toThrow();
  });

  it("rejects non-canonical minor-unit strings", () => {
    for (const amount of ["01", "+1", "1.0", "1e2", "-0", ""]) {
      expect(() => deserializeMajikMoney({
        __type: "MajikMoney",
        amount,
        currency: "USD",
      })).toThrow();
    }
  });

  it("rejects accessor-backed and non-enumerable wire fields", () => {
    const accessor = {
      __type: "MajikMoney",
      currency: "USD",
    };
    Object.defineProperty(accessor, "amount", {
      enumerable: true,
      get: () => "100",
    });
    expect(() => deserializeMajikMoney(accessor)).toThrow();

    const hidden = {
      __type: "MajikMoney",
      amount: "100",
      currency: "USD",
    };
    Object.defineProperty(hidden, "extra", { value: "hidden" });
    expect(() => deserializeMajikMoney(hidden)).toThrow();
  });
});

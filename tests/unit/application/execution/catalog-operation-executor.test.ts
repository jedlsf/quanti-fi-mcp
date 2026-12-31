import { describe, expect, it } from "vitest";
import {
  deserializeCatalogArguments,
  isDecimalWireType,
  isSupportedCatalogWireType,
} from "../../../../src/application/execution/catalog-operation-executor.js";
import type {
  CatalogParameterDescriptor,
  CatalogTypeDescriptor,
} from "../../../../src/application/catalog/catalog-port.js";
import { createQuantity, SI_UNITS } from "@thezelijah/quanti-fi/units";
import {
  isQuantiFiDecimal,
  deserializeQuantity,
  deserializeUnitDefinition,
  serializeQuantity,
  serializeUnitDefinition,
} from "../../../../src/adapters/quanti-fi/values.js";

const decimalString: CatalogTypeDescriptor = {
  wireType: "string",
  format: "decimal-string",
  typeName: "QuantiFiDecimal",
  mcpSerializable: true,
};

const publicParameters = (type: CatalogTypeDescriptor): readonly CatalogParameterDescriptor[] => ([
  {
    name: "amount",
    optional: false,
    rest: false,
    type,
  },
]);

describe("catalogue-derived operation input adapters", () => {
  it("hydrates decimal strings into the QuantiFi Decimal runtime type", () => {
    const result = deserializeCatalogArguments(publicParameters(decimalString), {
      amount: "1234567890.123456789",
    });

    expect(isQuantiFiDecimal(result[0])).toBe(true);
    if (isQuantiFiDecimal(result[0])) {
      expect(result[0].toString()).toBe("1234567890.123456789");
    }
  });

  it("rejects JSON numbers for decimal-string parameters", () => {
    expect(() => deserializeCatalogArguments(publicParameters(decimalString), {
      amount: 1.25,
    })).toThrow();
  });

  it("recognizes the full four-branch Decimal.Value catalogue descriptor", () => {
    const decimalValueAlias: CatalogTypeDescriptor = {
      wireType: "union",
      typeName: "Value",
      mcpSerializable: true,
      alternatives: [
        { wireType: "string", typeName: "string", mcpSerializable: true },
        { wireType: "number", typeName: "number", mcpSerializable: true },
        {
          wireType: "string",
          typeName: "bigint",
          format: "bigint-string",
          mcpSerializable: true,
        },
        {
          wireType: "string",
          typeName: "Decimal",
          format: "decimal-string",
          mcpSerializable: true,
        },
      ],
    };

    expect(isDecimalWireType(decimalValueAlias)).toBe(true);
    expect(isSupportedCatalogWireType(decimalValueAlias)).toBe(true);
    const result = deserializeCatalogArguments(publicParameters(decimalValueAlias), {
      amount: "1234567890.123456789",
    });

    expect(isQuantiFiDecimal(result[0])).toBe(true);
    expect(() => deserializeCatalogArguments(publicParameters(decimalValueAlias), {
      amount: 1.25,
    })).toThrow();
  });

  it("does not treat arbitrary unions containing opaque classes as Decimal.Value", () => {
    const unsupported: CatalogTypeDescriptor = {
      wireType: "union",
      typeName: "Value",
      mcpSerializable: false,
      alternatives: [
        { wireType: "string", typeName: "string", mcpSerializable: true },
        { wireType: "number", typeName: "number", mcpSerializable: true },
        {
          wireType: "string",
          typeName: "bigint",
          format: "bigint-string",
          mcpSerializable: true,
        },
        {
          wireType: "object",
          typeName: "CustomValue",
          mcpSerializable: false,
          limitation: "Opaque class instance requires a specialized adapter.",
        },
      ],
    };

    expect(isDecimalWireType(unsupported)).toBe(false);
    expect(isSupportedCatalogWireType(unsupported)).toBe(false);
  });

  it("does not treat the old three-branch Decimal union as Decimal.Value", () => {
    const incomplete: CatalogTypeDescriptor = {
      wireType: "union",
      typeName: "Value",
      mcpSerializable: false,
      alternatives: [
        { wireType: "string", typeName: "string", mcpSerializable: true },
        { wireType: "number", typeName: "number", mcpSerializable: true },
        {
          wireType: "string",
          typeName: "Decimal",
          format: "decimal-string",
          mcpSerializable: true,
        },
      ],
    };

    expect(isDecimalWireType(incomplete)).toBe(false);
    expect(isSupportedCatalogWireType(incomplete)).toBe(false);
  });

  it("supports Decimal.Value nested in structured SDK inputs", () => {
    const decimalValueAlias: CatalogTypeDescriptor = {
      wireType: "union",
      typeName: "Value",
      mcpSerializable: false,
      alternatives: [
        { wireType: "string", typeName: "string", mcpSerializable: true },
        { wireType: "number", typeName: "number", mcpSerializable: true },
        {
          wireType: "string",
          typeName: "bigint",
          format: "bigint-string",
          mcpSerializable: true,
        },
        {
          wireType: "object",
          typeName: "Decimal",
          mcpSerializable: false,
          limitation: "Opaque class instance requires a specialized adapter.",
        },
      ],
    };
    const structured: CatalogTypeDescriptor = {
      wireType: "object",
      typeName: "BasicFinanceInput",
      mcpSerializable: false,
      properties: [
        { name: "amount", optional: false, type: decimalValueAlias },
        { name: "label", optional: true, type: { wireType: "string", typeName: "string", mcpSerializable: true } },
      ],
    };

    expect(isSupportedCatalogWireType(structured)).toBe(true);
    const result = deserializeCatalogArguments(publicParameters(structured), {
      amount: { amount: "9876543210.123456789" },
    });
    const value = result[0] as { readonly amount: unknown };
    expect(isQuantiFiDecimal(value.amount)).toBe(true);
  });

  it("validates branded DateOnly values using QuantiFi calendar rules", () => {
    const dateOnly: CatalogTypeDescriptor = {
      wireType: "string",
      typeName: "DateOnly",
      mcpSerializable: true,
    };
    expect(deserializeCatalogArguments(publicParameters(dateOnly), {
      amount: "2024-02-29",
    })).toEqual(["2024-02-29"]);
    expect(() => deserializeCatalogArguments(publicParameters(dateOnly), {
      amount: "2023-02-29",
    })).toThrow();
  });

  it("rejects unknown operation input properties", () => {
    expect(() => deserializeCatalogArguments(publicParameters(decimalString), {
      amount: "10",
      callerControlled: true,
    })).toThrow();
  });

  it("rejects sparse arrays and accessor-backed array items", () => {
    const arrayParameters = publicParameters({
      wireType: "array",
      typeName: "string[]",
      items: { wireType: "string", typeName: "string", mcpSerializable: true },
      mcpSerializable: true,
    });
    const sparse = new Array(2);
    sparse[1] = "value";

    expect(() => deserializeCatalogArguments(arrayParameters, { amount: sparse })).toThrow();

    let getterCalled = false;
    const accessor = ["value"];
    Object.defineProperty(accessor, "0", {
      enumerable: true,
      get: () => {
        getterCalled = true;
        return "value";
      },
    });
    expect(() => deserializeCatalogArguments(arrayParameters, { amount: accessor })).toThrow();
    expect(getterCalled).toBe(false);
  });

  it("preserves optional parameters and accepts omitted rest parameters", () => {
    const parameters: readonly CatalogParameterDescriptor[] = [
      {
        name: "precision",
        optional: true,
        rest: false,
        type: { wireType: "number", typeName: "number", mcpSerializable: true },
      },
      {
        name: "values",
        optional: false,
        rest: true,
        type: {
          wireType: "array",
          typeName: "string[]",
          items: { wireType: "string", typeName: "string", mcpSerializable: true },
          mcpSerializable: true,
        },
      },
    ];

    expect(deserializeCatalogArguments(parameters, {})).toEqual([undefined]);
    expect(deserializeCatalogArguments(parameters, {
      precision: 4,
      values: ["a", "b"],
    })).toEqual([4, "a", "b"]);
  });

  it("hydrates nested structured objects using the declared property contracts", () => {
    const structured: CatalogTypeDescriptor = {
      wireType: "object",
      typeName: "ValueInput",
      mcpSerializable: true,
      properties: [
        { name: "amount", optional: false, type: decimalString },
        {
          name: "label",
          optional: true,
          type: { wireType: "string", typeName: "string", mcpSerializable: true },
        },
      ],
    };
    const result = deserializeCatalogArguments(publicParameters(structured), {
      amount: { amount: "25.75" },
    });

    expect(result).toHaveLength(1);
    const value = result[0] as { readonly amount: unknown };
    expect(isQuantiFiDecimal(value.amount)).toBe(true);
    expect(Object.isFrozen(value)).toBe(true);
  });

  it("reconstructs unit and quantity SDK values using their dedicated adapters", () => {
    const unitDescriptor: CatalogTypeDescriptor = {
      wireType: "object",
      typeName: "UnitDefinition",
      mcpSerializable: true,
    };
    const quantityDescriptor: CatalogTypeDescriptor = {
      wireType: "object",
      typeName: "Quantity",
      mcpSerializable: true,
    };
    const quantity = createQuantity({
      value: "12.34567890123456789",
      unit: SI_UNITS.celsius,
    });

    const [unitResult] = deserializeCatalogArguments(publicParameters(unitDescriptor), {
      amount: serializeUnitDefinition(SI_UNITS.celsius),
    });
    const [quantityResult] = deserializeCatalogArguments(publicParameters(quantityDescriptor), {
      amount: serializeQuantity(quantity),
    });

    expect(deserializeUnitDefinition(serializeUnitDefinition(SI_UNITS.celsius)).id).toBe("celsius");
    expect(deserializeQuantity(serializeQuantity(quantity)).value.eq(quantity.value)).toBe(true);
    expect(unitResult).toMatchObject({ id: "celsius", symbol: "°C" });
    expect(quantityResult).toMatchObject({ unit: { id: "celsius" } });
  });

  it("rejects a descriptor that requires an unsupported opaque wire type", () => {
    const opaque: CatalogTypeDescriptor = {
      wireType: "unknown",
      typeName: "OpaqueClass",
      mcpSerializable: false,
    };
    expect(() => deserializeCatalogArguments(publicParameters(opaque), {
      amount: {},
    })).toThrow();
  });
});

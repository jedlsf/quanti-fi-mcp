import { describe, expect, it } from "vitest";
import { createFormulaRequestTemplates } from "../../../../src/application/catalog/request-templates.js";
import { sampleFormula } from "../../../fixtures/catalog.js";

describe("createFormulaRequestTemplates", () => {
  it("preserves nested SDK parameter names and the MajikMoney wire shape", () => {
    const formula = {
      ...sampleFormula,
      id: "PRICING.TARGET_GROSS_MARGIN",
      name: "Target Gross Margin Price",
      operations: [{
        ...sampleFormula.operations[0]!,
        formulaId: "PRICING.TARGET_GROSS_MARGIN",
        operationId: "PRICING.TARGET_GROSS_MARGIN.targetGrossMarginPrice",
        name: "Target Gross Margin Price",
        parameters: [{
          name: "input",
          optional: false,
          rest: false,
          type: {
            wireType: "object" as const,
            typeName: "TargetGrossMarginPriceInput",
            mcpSerializable: true,
            properties: [
              {
                name: "unitCost",
                optional: false,
                type: {
                  wireType: "object" as const,
                  format: "money" as const,
                  typeName: "MajikMoney",
                  mcpSerializable: true,
                  properties: [],
                },
              },
              {
                name: "targetGrossMargin",
                optional: false,
                type: {
                  wireType: "string" as const,
                  format: "decimal-string" as const,
                  typeName: "DecimalInput",
                  mcpSerializable: true,
                },
              },
            ],
          },
        }],
      }],
    };

    const [template] = createFormulaRequestTemplates(formula);

    expect(template?.requestTemplate).toEqual({
      formulaId: "PRICING.TARGET_GROSS_MARGIN",
      operationId: "PRICING.TARGET_GROSS_MARGIN.targetGrossMarginPrice",
      inputs: {
        input: {
          unitCost: {
            __type: "MajikMoney",
            amount: "10000",
            currency: "PHP",
          },
          targetGrossMargin: "0.8",
        },
      },
    });
  });

  it("omits optional parameters from the request shape", () => {
    const formula = {
      ...sampleFormula,
      operations: [{
        ...sampleFormula.operations[0]!,
        parameters: [
          sampleFormula.operations[0]!.parameters[0]!,
          {
            name: "precision",
            optional: true,
            rest: false,
            type: {
              wireType: "number" as const,
              typeName: "number",
              mcpSerializable: true,
            },
          },
        ],
      }],
    };

    const [template] = createFormulaRequestTemplates(formula);
    expect(template?.requestTemplate.inputs).not.toHaveProperty("precision");
  });
});

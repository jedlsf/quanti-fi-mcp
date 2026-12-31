import type {
  CatalogDomainSummary,
  CatalogFormulaDescriptor,
  CatalogStats,
  FormulaCatalogPort,
} from "../../src/application/catalog/catalog-port.js";

export const sampleFormula: CatalogFormulaDescriptor = {
  id: "BF.CAGR",
  domainId: "basic-finance",
  domainName: "Basic Finance",
  domainCategory: "financial",
  name: "Compound Annual Growth Rate",
  description: "Calculates annualized compound growth over a stated number of periods.",
  sourceIds: ["S01"],
  implementationStatus: "implemented",
  validationStatus: "pending",
  mcpCompatibility: "direct",
  operations: [{
    formulaId: "BF.CAGR",
    operationId: "basic-finance.cagr",
    name: "cagr",
    publicApi: {
      importPath: "@thezelijah/quanti-fi/basic-finance",
      exportName: "BasicFinance",
      memberName: "cagr",
      memberKind: "static-method",
    },
    parameters: [{
      name: "beginningValue",
      optional: false,
      rest: false,
      type: {
        wireType: "string",
        format: "decimal-string",
        typeName: "DecimalInput",
        mcpSerializable: true,
      },
    }],
    returns: {
      wireType: "string",
      format: "decimal-string",
      typeName: "Decimal",
      mcpSerializable: true,
    },
    mcpCompatibility: "direct",
    mapping: "exact",
    limitations: [],
  }],
  source: {
    path: "docs/FORMULA_CATALOG.md",
    line: 10,
  },
};

export const plannedFormula: CatalogFormulaDescriptor = {
  ...sampleFormula,
  id: "BF.PLANNED",
  name: "Planned Growth Formula",
  implementationStatus: "planned",
};

export const sampleDomains: readonly CatalogDomainSummary[] = [
  {
    id: "basic-finance",
    name: "Basic Finance",
    category: "financial",
    summary: "Foundational financial calculations.",
    importPath: "@thezelijah/quanti-fi/basic-finance",
    formulaCount: 2,
    implementedFormulaCount: 1,
    validatedFormulaCount: 0,
  },
  {
    id: "statistics",
    name: "Statistics",
    category: "mathematical",
    summary: "Descriptive and inferential statistics.",
    formulaCount: 0,
    implementedFormulaCount: 0,
    validatedFormulaCount: 0,
  },
  {
    id: "tax",
    name: "Tax",
    category: "cross-cutting",
    summary: "Caller-defined tax rules and contexts.",
    formulaCount: 0,
    implementedFormulaCount: 0,
    validatedFormulaCount: 0,
  },
];

export const sampleStats: CatalogStats = {
  schemaVersion: "1.0.0",
  formulaCount: 2,
  implementedFormulaCount: 1,
  validatedFormulaCount: 0,
  plannedFormulaCount: 1,
  deferredFormulaCount: 0,
  operationCount: 2,
  directOperationCount: 2,
  adapterRequiredOperationCount: 0,
};

function matchesFilters(
  formula: CatalogFormulaDescriptor,
  options: Parameters<FormulaCatalogPort["listFormulaCatalog"]>[0] = {},
): boolean {
  return (
    (options.domainId === undefined || formula.domainId === options.domainId) &&
    (options.implementationStatus === undefined || formula.implementationStatus === options.implementationStatus) &&
    (options.validationStatus === undefined || formula.validationStatus === options.validationStatus) &&
    (options.mcpCompatibility === undefined || formula.mcpCompatibility === options.mcpCompatibility)
  );
}

export function createFakeCatalog(schemaVersion = "1.0.0"): FormulaCatalogPort {
  const formulas = [sampleFormula, plannedFormula];
  return {
    schemaVersion,
    getStats: () => sampleStats,
    listDomains: () => sampleDomains,
    listFormulaCatalog: (options = {}) => formulas.filter((formula) => matchesFilters(formula, options)),
    getFormulaDescriptor: (formulaId) => formulas.find((formula) => formula.id === formulaId),
    searchFormulaCatalog: (query, options = {}) => {
      const normalized = query.toLocaleLowerCase("en");
      return formulas.filter((formula) => matchesFilters(formula, options)).filter((formula) => {
        const fields = [
          formula.id,
          formula.name,
          formula.description,
          formula.domainId,
          formula.domainName,
          ...formula.operations.map((operation) => operation.publicApi.memberName),
          ...formula.sourceIds,
        ];
        return fields.some((field) => field.toLocaleLowerCase("en").includes(normalized));
      });
    },
  };
}

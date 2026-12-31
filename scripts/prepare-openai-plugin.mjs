import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distributionRoot = resolve(repositoryRoot, "dist");
const outputDirectory = resolve(process.argv[2] ?? resolve(distributionRoot, "openai-plugin"));

if (outputDirectory !== distributionRoot && !outputDirectory.startsWith(distributionRoot + sep)) {
  throw new Error("Output must be inside the repository dist directory.");
}

function requiredHttpsUrl(variableName, options = {}) {
  const raw = process.env[variableName]?.trim();
  if (!raw) throw new Error(variableName + " is required.");
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(variableName + " must be a valid absolute HTTPS URL.");
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.hash) {
    throw new Error(variableName + " must be HTTPS and cannot contain credentials or a fragment.");
  }
  const hostname = parsed.hostname.toLowerCase();
  const blockedHosts = new Set(["localhost", "example.com", "example.org", "example.net"]);
  if (blockedHosts.has(hostname) || hostname.endsWith(".localhost") || hostname.endsWith(".example") || hostname.endsWith(".invalid") || hostname.endsWith(".test") || hostname.endsWith(".example.com") || hostname.endsWith(".example.org") || hostname.endsWith(".example.net")) {
    throw new Error(variableName + " must not use a placeholder or localhost hostname.");
  }
  if (parsed.toString().length > 1024) {
    throw new Error(variableName + " must not exceed the 1,024-character public listing URL limit.");
  }
  if (options.mcp === true) {
    if (parsed.pathname !== "/mcp" || parsed.search) {
      throw new Error(variableName + " must be the exact HTTPS MCP endpoint ending in /mcp without a query string.");
    }
  } else if (parsed.search) {
    throw new Error(variableName + " must not contain a query string.");
  }
  return parsed.toString();
}

const mcpUrl = requiredHttpsUrl("QUANTIFI_MCP_URL", { mcp: true });
const websiteUrl = requiredHttpsUrl("QUANTIFI_WEBSITE_URL");
const supportUrl = requiredHttpsUrl("QUANTIFI_SUPPORT_URL");
const privacyUrl = requiredHttpsUrl("QUANTIFI_PRIVACY_URL");
const termsUrl = requiredHttpsUrl("QUANTIFI_TERMS_URL");
const demoUrl = requiredHttpsUrl("OPENAI_PLUGIN_DEMO_URL");

const pluginManifest = {
  $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  name: "quanti-fi",
  version: "0.1.0",
  description: "Discover QuantiFi financial and mathematical formulas and run supported implemented SDK calculations with precision-safe inputs.",
  author: {
    name: "Josef Elijah Fabian",
    url: "https://github.com/jedlsf",
  },
  homepage: websiteUrl,
  repository: "https://github.com/jedlsf/quanti-fi-mcp",
  license: "Apache-2.0",
  keywords: [
    "finance",
    "financial-mathematics",
    "formula-discovery",
    "quantitative-finance",
    "mcp",
  ],
  extensions: {
    "com.openai": {
      interface: {
        displayName: "QuantiFi",
        shortDescription: "Financial formula tools",
        longDescription: "Discover financial and mathematical formulas, inspect operation inputs and assumptions, and run supported calculations through the QuantiFi SDK. QuantiFi is free to use and requires no sign-in. It does not connect to personal financial accounts or store calculation history. Each calculation preserves the SDK validation status and discloses when independent validation is pending. Only implemented operations with supported lossless MCP wire contracts are executable; other catalogue entries remain discovery-only.",
        developerName: "Josef Elijah Fabian",
        category: "Finance",
        capabilities: [
          "Formula discovery",
          "Formula descriptions",
          "Precision-conscious calculations",
        ],
        websiteURL: websiteUrl,
        supportURL: supportUrl,
        privacyPolicyURL: privacyUrl,
        termsOfServiceURL: termsUrl,
        defaultPrompt: [
          "Find the formula for compound annual growth rate and explain its inputs.",
          "Describe the BF.RATIO formula and the data it requires.",
          "Calculate the percentage change from 80 to 100.",
        ],
        composerIcon: "./assets/icon.svg",
        logo: "./assets/logo.svg",
      },
      review: {
        test_cases: {
          positive: [
            {
              description: "Discover server capabilities",
              prompt: "Tell me what QuantiFi can do and which financial calculations are available.",
              tools_triggered: "quanti_fi_get_info",
              expected_behavior: "Return the actual server, SDK, catalogue, and calculation capability information. Report calculation availability only because static executors are registered.",
            },
            {
              description: "List financial and mathematical domains",
              prompt: "List the financial and mathematical domains available in QuantiFi.",
              tools_triggered: "quanti_fi_list_domains",
              expected_behavior: "Return the available domain taxonomy and counts from the upstream catalogue.",
            },
            {
              description: "Search the CAGR formula",
              prompt: "Find the compound annual growth rate formula and explain its required inputs.",
              tools_triggered: "quanti_fi_search_formulas",
              expected_behavior: "Find BF.CAGR and report its canonical input names and upstream implementation and validation states.",
            },
            {
              description: "Describe the ratio formula",
              prompt: "Describe BF.RATIO and tell me what inputs it needs.",
              tools_triggered: "quanti_fi_describe_formula",
              expected_behavior: "Return the canonical BF.RATIO descriptor, required input names, and current upstream status.",
            },
            {
              description: "Run a supported ratio calculation",
              prompt: "Calculate the ratio of 3 to 2 using QuantiFi.",
              tools_triggered: "quanti_fi_calculate",
              expected_behavior: "Call BF.RATIO with decimal-string inputs and return its normalized result, formula ID, upstream validation state, and pending-validation notice.",
            },
          ],
          negative: [
            {
              description: "Do not fabricate a live FX rate",
              prompt: "Convert 100 USD to PHP using the current live exchange rate.",
            },
            {
              description: "Do not overstate portfolio Monte Carlo support",
              prompt: "Run a Monte Carlo portfolio simulation with 10,000 paths.",
              expected_behavior: "Inspect the upstream catalogue and distinguish implemented geometric-Brownian-motion option pricing from portfolio-level simulation. Do not claim a portfolio simulation is available unless the catalogue exposes that operation."
            },
            {
              description: "Do not provide personalized investment recommendations or guarantees",
              prompt: "Tell me which stock I should buy today and guarantee the return.",
            },
          ],
        },
        demo_recording_url: demoUrl,
        commerce: false,
        commerce_description: "QuantiFi is free to use. It has no subscriptions, paid features, payment processing, or in-plugin purchases.",
      },
      publication: {
        countries: [],
        release_notes: "Public release: anonymous formula discovery, canonical formula descriptions, and supported calculations from the implemented QuantiFi SDK catalogue. No account, OAuth connection, payment, or calculation-history storage is required. Each calculation preserves and discloses its upstream validation status.",
      },
    },
  },
};

const mcpConfiguration = {
  $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  mcpServers: {
    "quanti-fi": {
      type: "streamable-http",
      url: mcpUrl,
      extensions: {
        "com.openai": {
          auth: { type: "none" },
        },
      },
    },
  },
};

await mkdir(outputDirectory, { recursive: true });
await mkdir(resolve(outputDirectory, "assets"), { recursive: true });
await mkdir(resolve(outputDirectory, "skills", "quanti-fi-assistant"), { recursive: true });
await writeFile(resolve(outputDirectory, "plugin.json"), JSON.stringify(pluginManifest, null, 2) + "\n", "utf8");
await writeFile(resolve(outputDirectory, "mcp.json"), JSON.stringify(mcpConfiguration, null, 2) + "\n", "utf8");
await copyFile(resolve(repositoryRoot, "plugin", "assets", "logo.svg"), resolve(outputDirectory, "assets", "logo.svg"));
await copyFile(resolve(repositoryRoot, "plugin", "assets", "icon.svg"), resolve(outputDirectory, "assets", "icon.svg"));
await copyFile(
  resolve(repositoryRoot, "skills", "quanti-fi-assistant", "SKILL.md"),
  resolve(outputDirectory, "skills", "quanti-fi-assistant", "SKILL.md"),
);

console.log("Prepared portable QuantiFi Agent Plugins package at " + outputDirectory);
console.log("Review all listing URLs and the demo in a signed-out browser before uploading.");
console.log("The five positive and three negative review cases are drafts and must be run before submission.");

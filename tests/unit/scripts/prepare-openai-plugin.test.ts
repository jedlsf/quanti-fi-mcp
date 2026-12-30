import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const repositoryRoot = process.cwd();
const outputDirectory = resolve(repositoryRoot, "dist", "openai-plugin-generator-test");
const scriptPath = resolve(repositoryRoot, "scripts", "prepare-openai-plugin.mjs");

const validEnvironment: NodeJS.ProcessEnv = {
  ...process.env,
  QUANTIFI_MCP_URL: "https://majikah.solutions/mcp",
  QUANTIFI_WEBSITE_URL: "https://majikah.solutions/",
  QUANTIFI_SUPPORT_URL: "https://github.com/jedlsf/quanti-fi-mcp/issues",
  QUANTIFI_PRIVACY_URL: "https://majikah.solutions/",
  QUANTIFI_TERMS_URL: "https://majikah.solutions/",
  OPENAI_PLUGIN_DEMO_URL: "https://github.com/jedlsf/quanti-fi-mcp",
};

afterEach(async () => {
  await rm(outputDirectory, { recursive: true, force: true });
});

describe("public plugin package generator", () => {
  it("builds the portable anonymous listing package and includes the review checklist", async () => {
    execFileSync(process.execPath, [scriptPath, outputDirectory], {
      cwd: repositoryRoot,
      env: validEnvironment,
      encoding: "utf8",
    });

    const manifest = JSON.parse(await readFile(resolve(outputDirectory, "plugin.json"), "utf8")) as {
      name: string;
      extensions: {
        "com.openai": {
          interface: {
            displayName: string;
            shortDescription: string;
            category: string;
            defaultPrompt: string[];
          };
          review: {
            test_cases: {
              positive: unknown[];
              negative: unknown[];
            };
            commerce: boolean;
          };
          publication: { countries: string[] };
        };
      };
    };
    const mcp = JSON.parse(await readFile(resolve(outputDirectory, "mcp.json"), "utf8")) as {
      mcpServers: {
        "quanti-fi": {
          type: string;
          url: string;
          extensions: { "com.openai": { auth: { type: string } } };
        };
      };
    };

    const openai = manifest.extensions["com.openai"];
    expect(manifest.name).toBe("quanti-fi");
    expect(openai.interface.displayName).toBe("QuantiFi");
    expect(openai.interface.shortDescription.length).toBeLessThanOrEqual(30);
    expect(openai.interface.category).toBe("Finance");
    expect(openai.interface.defaultPrompt).toHaveLength(3);
    expect(openai.review.test_cases.positive).toHaveLength(5);
    expect(openai.review.test_cases.negative).toHaveLength(3);
    expect(openai.review.commerce).toBe(false);
    expect(openai.publication.countries).toEqual([]);

    const server = mcp.mcpServers["quanti-fi"];
    expect(server.type).toBe("streamable-http");
    expect(server.url).toBe("https://majikah.solutions/mcp");
    expect(server.extensions["com.openai"].auth.type).toBe("none");

    expect(existsSync(resolve(outputDirectory, "assets", "logo.svg"))).toBe(true);
    expect(existsSync(resolve(outputDirectory, "assets", "icon.svg"))).toBe(true);
    expect(existsSync(resolve(outputDirectory, "skills", "quanti-fi-assistant", "SKILL.md"))).toBe(true);
  });

  it("rejects an empty MCP endpoint instead of generating a placeholder package", () => {
    expect(() => execFileSync(process.execPath, [scriptPath, outputDirectory], {
      cwd: repositoryRoot,
      env: { ...validEnvironment, QUANTIFI_MCP_URL: "" },
      encoding: "utf8",
      stdio: "pipe",
    })).toThrow();
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  QUANTIFI_SDK_VERSION,
  SERVER_VERSION,
} from "../../src/config/version.js";

interface PackageManifest {
  readonly version: string;
  readonly dependencies: Readonly<Record<string, string>>;
}

const manifest = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
) as PackageManifest;

describe("package integration versions", () => {
  it("keeps the server version constant aligned with package metadata", () => {
    expect(SERVER_VERSION).toBe(manifest.version);
  });

  it("pins the exact QuantiFi version reported by the MCP server", () => {
    expect(manifest.dependencies["@thezelijah/quanti-fi"]).toBe(QUANTIFI_SDK_VERSION);
    expect(QUANTIFI_SDK_VERSION).toBe("0.2.0");
  });
});

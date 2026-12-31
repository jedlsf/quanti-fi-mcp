import { describe, expect, it } from "vitest";
import { parseEnvFile } from "../../../scripts/tunnel.mjs";

describe("parseEnvFile", () => {
  it("parses comments, export prefixes, blank values, and unquoted values", () => {
    expect(
      parseEnvFile([
        "# comment",
        "",
        "export CONTROL_PLANE_TUNNEL_ID=tunnel_example",
        "CONTROL_PLANE_API_KEY=sk-example",
        "EMPTY=",
      ].join("\n")),
    ).toEqual({
      CONTROL_PLANE_TUNNEL_ID: "tunnel_example",
      CONTROL_PLANE_API_KEY: "sk-example",
      EMPTY: "",
    });
  });

  it("preserves spaces, equals signs, and hash characters in quoted values", () => {
    expect(
      parseEnvFile([
        'TUNNEL_CLIENT_PATH="C:/Tools/My Tunnel/tunnel-client.exe"',
        'CONTROL_PLANE_API_KEY="sk-example=with#characters" # trailing comment',
        "QUANTIFI_MCP_COMMAND='node dist/main.js'",
      ].join("\n")),
    ).toEqual({
      TUNNEL_CLIENT_PATH: "C:/Tools/My Tunnel/tunnel-client.exe",
      CONTROL_PLANE_API_KEY: "sk-example=with#characters",
      QUANTIFI_MCP_COMMAND: "node dist/main.js",
    });
  });

  it("unescapes quotes while preserving Windows path separators", () => {
    expect(parseEnvFile('VALUE="say \\"hello\\" and C:\\Tools\\tunnel-client.exe"')).toEqual({
      VALUE: 'say "hello" and C:\\Tools\\tunnel-client.exe',
    });
  });
  it("rejects malformed lines with a source line number", () => {
    expect(() => parseEnvFile("GOOD=value\nnot-a-setting", "test.env"))
      .toThrow("test.env:2: expected KEY=value.");
  });

  it("rejects duplicate keys rather than silently choosing one", () => {
    expect(() => parseEnvFile("VALUE=one\nVALUE=two"))
      .toThrow('duplicate key "VALUE"');
  });

  it("rejects unterminated quoted values", () => {
    expect(() => parseEnvFile('VALUE="unterminated'))
      .toThrow("unterminated quoted value");
  });
});

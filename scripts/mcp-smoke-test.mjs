import assert from "node:assert/strict";

const baseUrl = process.env.MCP_SMOKE_URL;
if (baseUrl === undefined || baseUrl.trim().length === 0) {
  throw new Error("Set MCP_SMOKE_URL to the base URL of the deployed QuantiFi MCP service.");
}

const serviceUrl = new URL(baseUrl);
const token = process.env.MCP_SMOKE_TOKEN;
const authorization = token === undefined || token.length === 0
  ? {}
  : { authorization: `Bearer ${token}` };

async function getProbe(path) {
  const response = await fetch(new URL(path, serviceUrl), { headers: authorization });
  assert.equal(response.status, 200, `${path} returned HTTP ${response.status}`);
  const payload = await response.json();
  assert.equal(payload.service, "quanti-fi");
  return payload;
}

async function sendRpc(message, protocolVersion) {
  const response = await fetch(new URL("/mcp", serviceUrl), {
    method: "POST",
    headers: {
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      ...authorization,
      ...(protocolVersion === undefined ? {} : { "mcp-protocol-version": protocolVersion }),
    },
    body: JSON.stringify(message),
  });

  const body = await response.text();
  assert.equal(response.status, 200, `MCP ${message.method} returned HTTP ${response.status}: ${body}`);

  let payload;
  if (response.headers.get("content-type")?.includes("text/event-stream") === true) {
    const events = body.split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice("data:".length).trim())
      .filter(Boolean);
    assert.ok(events.length > 0, "MCP SSE response did not contain a data event.");
    payload = JSON.parse(events.at(-1));
  } else {
    payload = JSON.parse(body);
  }

  assert.equal(payload.error, undefined, `MCP ${message.method} returned a JSON-RPC error.`);
  return payload;
}

await getProbe("/healthz");
await getProbe("/readyz");

const initialized = await sendRpc({
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "quanti-fi-mcp-smoke-test", version: "1.0.0" },
  },
});
const protocolVersion = initialized.result?.protocolVersion;
assert.equal(protocolVersion, "2025-06-18", "Server negotiated an unexpected MCP protocol version.");

const toolList = await sendRpc({
  jsonrpc: "2.0",
  id: 2,
  method: "tools/list",
  params: {},
}, protocolVersion);
const toolNames = toolList.result?.tools?.map((tool) => tool.name) ?? [];
assert.deepEqual([...toolNames].sort(), [
  "quanti_fi_calculate",
  "quanti_fi_describe_formula",
  "quanti_fi_get_info",
  "quanti_fi_list_domains",
  "quanti_fi_search_formulas",
]);

const info = await sendRpc({
  jsonrpc: "2.0",
  id: 3,
  method: "tools/call",
  params: { name: "quanti_fi_get_info", arguments: {} },
}, protocolVersion);
assert.equal(info.result?.isError, undefined);
assert.equal(info.result?.structuredContent?.name, "quanti-fi");
assert.equal(info.result?.structuredContent?.calculationExecutionAvailable, true);

const calculation = await sendRpc({
  jsonrpc: "2.0",
  id: 4,
  method: "tools/call",
  params: {
    name: "quanti_fi_calculate",
    arguments: {
      formulaId: "BF.RATIO",
      inputs: { numerator: "3", denominator: "2" },
    },
  },
}, protocolVersion);
assert.equal(calculation.result?.isError, undefined);
assert.equal(calculation.result?.structuredContent?.formulaId, "BF.RATIO");

process.stdout.write("QuantiFi MCP staging smoke test passed: probes, initialize, tools/list, discovery, calculation.\n");

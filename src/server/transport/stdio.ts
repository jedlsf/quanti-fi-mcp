import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import type { McpServer } from "@modelcontextprotocol/server";
import { createMcpServer } from "../create-server.js";

/**
 * Connect an MCP server to the local stdio transport.
 *
 * Protocol messages remain on stdout; this module intentionally writes no logs.
 * The server and transport are closed after SIGINT or SIGTERM.
 *
 * @param server Configured MCP server; defaults to a server with the standard QuantiFi tools.
 * @returns A promise that resolves after the transport has connected.
 * @throws Error When the transport cannot connect to the server.
 */
export async function startStdioServer(server: McpServer = createMcpServer()): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);

  let closing = false;
  const shutdown = async (): Promise<void> => {
    if (closing) return;
    closing = true;
    await transport.close();
    await server.close();
  };

  process.once("SIGINT", () => {
    void shutdown().catch(() => {
      process.exitCode = 1;
    });
  });
  process.once("SIGTERM", () => {
    void shutdown().catch(() => {
      process.exitCode = 1;
    });
  });
}

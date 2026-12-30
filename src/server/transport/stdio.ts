import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import type { McpServer } from "@modelcontextprotocol/server";
import { createMcpServer } from "../create-server.js";

/**
 * Connect a QuantiFi discovery server to the local stdio transport.
 * Protocol messages remain on stdout; this module intentionally writes no logs.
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

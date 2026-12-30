import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { parseConfig } from "./config/env.js";
import { listenHttpServer } from "./server/transport/http.js";
import { startStdioServer } from "./server/transport/stdio.js";

/** Start the configured QuantiFi MCP transport. */
export async function main(): Promise<void> {
  const config = parseConfig();

  if (config.transport === "stdio") {
    await startStdioServer();
    return;
  }

  const server = await listenHttpServer(config);
  const shutdown = (): void => {
    server.close((error) => {
      if (error !== undefined) process.exitCode = 1;
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

/** Run when this module is invoked as the package entrypoint. */
const entrypoint = process.argv[1];
if (entrypoint !== undefined && resolve(entrypoint) === fileURLToPath(import.meta.url)) {
  main().catch(() => {
    process.stderr.write("QuantiFi MCP could not start. Check the validated configuration and dependency installation.\n");
    process.exitCode = 1;
  });
}
